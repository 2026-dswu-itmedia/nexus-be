#!/usr/bin/env bash
set -euo pipefail

sha="${GITHUB_SHA:?GITHUB_SHA required}"
bucket="${ARTIFACT_BUCKET:?ARTIFACT_BUCKET required}"
instance="${INSTANCE_ID:?INSTANCE_ID required}"
region="${AWS_REGION:?AWS_REGION required}"
[[ "$sha" =~ ^[0-9a-f]{40}$ ]] || { echo 'Invalid commit SHA' >&2; exit 2; }
[[ "$bucket" =~ ^[a-z0-9.-]+$ ]] || { echo 'Invalid bucket' >&2; exit 2; }
[[ "$instance" =~ ^i-[0-9a-f]+$ ]] || { echo 'Invalid instance ID' >&2; exit 2; }

current_main="$(git ls-remote origin refs/heads/main | cut -f1)"
if [[ "$current_main" != "$sha" ]]; then
  echo "Skipping superseded commit $sha; current main is $current_main"
  exit 0
fi

image="nexus-api:$sha"
docker build --tag "$image" .
docker save "$image" | gzip -1 > image.tar.gz
prefix="releases/$sha"
aws s3 cp image.tar.gz "s3://$bucket/$prefix/image.tar.gz" --sse AES256 --only-show-errors
aws s3 cp scripts/deploy.sh "s3://$bucket/$prefix/deploy.sh" --sse AES256 --only-show-errors
aws s3 cp compose.prod.yml "s3://$bucket/$prefix/compose.prod.yml" --sse AES256 --only-show-errors
rm -f image.tar.gz

current_main="$(git ls-remote origin refs/heads/main | cut -f1)"
if [[ "$current_main" != "$sha" ]]; then
  echo "Skipping superseded commit $sha; current main is $current_main"
  exit 0
fi

remote_script="$(cat <<'SCRIPT'
set -euo pipefail
release_dir="/opt/nexus/releases/$RELEASE_SHA"
mkdir -p "$release_dir"
python3 - <<'PY'
import boto3, os
bucket = os.environ['ARTIFACT_BUCKET']
sha = os.environ['RELEASE_SHA']
directory = '/opt/nexus/releases/' + sha
s3 = boto3.client('s3', region_name='ap-northeast-2')
for filename in ('image.tar.gz', 'deploy.sh', 'compose.prod.yml'):
    s3.download_file(bucket, 'releases/' + sha + '/' + filename, directory + '/' + filename)
PY
bash "$release_dir/deploy.sh" "$RELEASE_SHA" "$release_dir/image.tar.gz" "$release_dir/compose.prod.yml"
SCRIPT
)"
remote_script="export RELEASE_SHA='$sha' ARTIFACT_BUCKET='$bucket'"$'\n'"$remote_script"
remote_script="$(printf "bash -s <<'NEXUS_SSM_BASH'\n%s\nNEXUS_SSM_BASH\n" "$remote_script")"
jq -n --arg command "$remote_script" --arg instance "$instance" \
  '{DocumentName:"AWS-RunShellScript",InstanceIds:[$instance],Comment:"Deploy verified Nexus API image",TimeoutSeconds:1200,Parameters:{commands:[$command],executionTimeout:["1200"]}}' > ssm-request.json
command_id="$(aws ssm send-command --cli-input-json file://ssm-request.json --region "$region" --query 'Command.CommandId' --output text)"
rm -f ssm-request.json
echo "SSM command: $command_id"

for attempt in {1..90}; do
  status="$(aws ssm get-command-invocation --command-id "$command_id" --instance-id "$instance" --region "$region" --query Status --output text 2>/dev/null || echo Pending)"
  case "$status" in
    Success)
      aws ssm get-command-invocation --command-id "$command_id" --instance-id "$instance" --region "$region" --query StandardOutputContent --output text
      exit 0
      ;;
    Failed|TimedOut|Cancelled|Cancelling)
      aws ssm get-command-invocation --command-id "$command_id" --instance-id "$instance" --region "$region" --query '{Status:Status,Output:StandardOutputContent,Error:StandardErrorContent}' --output json
      exit 1
      ;;
  esac
  sleep 10
done
echo 'SSM deployment did not finish in 15 minutes' >&2
exit 1
