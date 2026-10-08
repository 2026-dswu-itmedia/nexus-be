#!/usr/bin/env bash
# Run as root through SSM. Argument: private artifact bucket in this account.
set -euo pipefail
bucket="${1:?Artifact bucket required}"
image_archive="${2:-}"
export DEBIAN_FRONTEND=noninteractive
cloud-init status --wait

# Keep a source build within the memory available on t3.micro.
if ! swapon --show | grep -q /swapfile; then
  if [[ ! -f /swapfile ]]; then
    fallocate -l 2G /swapfile
    chmod 600 /swapfile
    mkswap /swapfile
  fi
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
apt-get update -qq
apt-get install -y -qq docker.io docker-compose-v2 nginx python3-boto3 mysql-client
systemctl enable --now docker nginx
snap list certbot >/dev/null 2>&1 || snap install certbot --classic
if [[ "$bucket" == '--prepare-only' ]]; then
  exit 0
fi
install -d -m 700 /opt/nexus /opt/nexus/source
install -d -m 755 /opt/nexus/certs
export NEXUS_ARTIFACT_BUCKET="$bucket"
export NEXUS_IMAGE_ARCHIVE="$image_archive"
python3 - <<'PY'
import boto3, os
s3 = boto3.client('s3', region_name='ap-northeast-2')
names = ['source.tgz', 'runtime.json']
if os.environ['NEXUS_IMAGE_ARCHIVE'] == '--image-archive':
    names.append('image.tar')
for name in names:
    path = '/opt/nexus/' + name
    s3.download_file(os.environ['NEXUS_ARTIFACT_BUCKET'], name, path)
    os.chmod(path, 0o600)
PY
tar -xzf /opt/nexus/source.tgz -C /opt/nexus/source
curl --fail --silent --show-error https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem \
  -o /opt/nexus/certs/global-bundle.pem
chmod 644 /opt/nexus/certs/global-bundle.pem
python3 - <<'PY'
import json, os, subprocess
with open('/opt/nexus/runtime.json') as f:
    config = json.load(f)
env = config['environment']
client_env = {**os.environ, 'MYSQL_PWD': config['databaseAdminPassword']}
password = env['DB_PASSWORD']
assert len(password) == 64 and all(c in '0123456789abcdef' for c in password)
sql = ("CREATE USER IF NOT EXISTS 'nexus'@'%' IDENTIFIED BY '" + password + "';"
       "ALTER USER 'nexus'@'%' IDENTIFIED BY '" + password + "';"
       "GRANT ALL PRIVILEGES ON nexus.* TO 'nexus'@'%';")
subprocess.run(['mysql', '--host=' + env['DB_HOST'], '--user=nexus_admin',
                '--ssl-mode=VERIFY_IDENTITY',
                '--ssl-ca=/opt/nexus/certs/global-bundle.pem'],
               input=sql, text=True, env=client_env, check=True)
with open('/opt/nexus/.env.production', 'w') as f:
    for key, value in env.items():
        assert '\n' not in str(value) and '\r' not in str(value)
        f.write(key + '=' + json.dumps(str(value), ensure_ascii=False) + '\n')
os.chmod('/opt/nexus/.env.production', 0o600)
# This provisioning secret is no longer needed by the app.
os.remove('/opt/nexus/runtime.json')
PY
cp /opt/nexus/source/compose.prod.yml /opt/nexus/compose.prod.yml
cd /opt/nexus
if [[ "$image_archive" == '--image-archive' ]]; then
  docker load -i /opt/nexus/image.tar </dev/null
  rm /opt/nexus/image.tar
else
  docker build -t nexus-api:initial ./source </dev/null
fi
export API_IMAGE=nexus-api:initial
printf 'API_IMAGE=nexus-api:initial\n' > .env
docker compose -f compose.prod.yml run --rm --no-deps -T api yarn migration:run:prod </dev/null
docker compose -f compose.prod.yml up -d --wait --wait-timeout 180 api </dev/null
ip=$(python3 - <<'PY'
import urllib.request
token_request = urllib.request.Request('http://169.254.169.254/latest/api/token', method='PUT',
    headers={'X-aws-ec2-metadata-token-ttl-seconds': '60'})
token = urllib.request.urlopen(token_request).read().decode()
request = urllib.request.Request('http://169.254.169.254/latest/meta-data/public-ipv4',
    headers={'X-aws-ec2-metadata-token': token})
print(urllib.request.urlopen(request).read().decode())
PY
)
bash /opt/nexus/source/scripts/configure-ip-https.sh "$ip"
curl --fail --silent --show-error "https://$ip/api/artworks/health-check/reviews"
