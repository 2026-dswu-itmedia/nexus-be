# Initial deployment only. Run from the repository root after stack creation.
param([switch]$BuildOnServer)
$ErrorActionPreference = 'Stop'
$region = 'ap-northeast-2'
function Invoke-NexusAws {
    $apiRegion = if ($args[0] -eq 'freetier') { 'us-east-1' } else { $region }
    $result = & aws @args --profile nexus --region $apiRegion
    if ($LASTEXITCODE -ne 0) { throw 'AWS command failed' }
    return $result
}
function Write-Utf8($path, $text) {
    [IO.File]::WriteAllText((Join-Path (Get-Location) $path), $text, (New-Object Text.UTF8Encoding $false))
}
function New-HexSecret {
    $bytes = New-Object byte[] 32
    $generator = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $generator.GetBytes($bytes) } finally { $generator.Dispose() }
    return [BitConverter]::ToString($bytes).Replace('-', '').ToLower()
}
$identity = Invoke-NexusAws sts get-caller-identity --output json | ConvertFrom-Json
if ($identity.Account -ne '146092012216') { throw 'Wrong AWS account' }
$plan = Invoke-NexusAws freetier get-account-plan-state --output json | ConvertFrom-Json
if ($plan.accountPlanType -ne 'FREE' -or $plan.accountPlanStatus -ne 'ACTIVE') {
    throw 'An active FREE account plan is required for this initial deployment'
}
$stack = (Invoke-NexusAws cloudformation describe-stacks --stack-name nexus-production --output json | ConvertFrom-Json).Stacks[0]
if ($stack.StackStatus -ne 'CREATE_COMPLETE') { throw "Stack is $($stack.StackStatus)" }
$outputs = @{}
foreach ($item in $stack.Outputs) { $outputs[$item.OutputKey] = $item.OutputValue }
Write-Utf8 '.tmp/deployment-outputs.json' ($outputs | ConvertTo-Json)
$runtimePath = '.tmp/runtime.json'
if (!(Test-Path $runtimePath)) {
    $parameters = Get-Content -Raw '.tmp/stack-parameters.json' | ConvertFrom-Json
    $runtime = @{
        databaseAdminPassword = $parameters[0].ParameterValue
        environment = [ordered]@{
            NODE_ENV = 'production'
            PORT = '4000'
            CORS_ORIGINS = "http://localhost:3000,http://localhost:5173,https://$($outputs.PublicIp)"
            TRUST_PROXY_HOPS = '1'
            SWAGGER_ENABLED = 'true'
            DB_HOST = $outputs.DatabaseHost
            DB_PORT = '3306'
            DB_USERNAME = 'nexus'
            DB_PASSWORD = New-HexSecret
            DB_DATABASE = 'nexus'
            DB_SSL = 'true'
            DB_SSL_CA_PATH = '/app/certs/global-bundle.pem'
            SESSION_SECRET = New-HexSecret
            SESSION_TTL_SECONDS = '7776000'
            COOKIE_SECURE = 'true'
            COOKIE_SAME_SITE = 'none'
            COUPON_NAME = '졸업전시 방문 기념 쿠폰'
            COUPON_BENEFIT_DESCRIPTION = '제휴 매장 할인 쿠폰'
            COUPON_ISSUANCE_ENDS_AT = '2026-11-20T14:59:00.000Z'
            COUPON_EXPIRES_AT = '2026-11-20T14:59:00.000Z'
        }
    }
    Write-Utf8 $runtimePath ($runtime | ConvertTo-Json -Depth 5)
}
& tar -czf .tmp/source.tgz Dockerfile .dockerignore package.json yarn.lock tsconfig.json tsconfig.build.json nest-cli.json src compose.prod.yml scripts/configure-ip-https.sh
if ($LASTEXITCODE -ne 0) { throw 'Source packaging failed' }
Invoke-NexusAws s3 cp .tmp/source.tgz "s3://$($outputs.ArtifactBucket)/source.tgz" --sse AES256 --only-show-errors
Invoke-NexusAws s3 cp $runtimePath "s3://$($outputs.ArtifactBucket)/runtime.json" --sse AES256 --only-show-errors
$imageOption = ''
if (!$BuildOnServer) {
    & docker build --platform linux/amd64 -t nexus-api:initial .
    if ($LASTEXITCODE -ne 0) { throw 'Local Docker build failed' }
    & docker save --output .tmp/image.tar nexus-api:initial
    if ($LASTEXITCODE -ne 0) { throw 'Image export failed' }
    Invoke-NexusAws s3 cp .tmp/image.tar "s3://$($outputs.ArtifactBucket)/image.tar" --sse AES256 --only-show-errors
    $imageOption = '--image-archive'
}
$bootstrap = Get-Content -Raw -Encoding UTF8 deploy/bootstrap.sh
$command = "bash -s -- '$($outputs.ArtifactBucket)' $imageOption <<'NEXUS_BOOTSTRAP'`n$bootstrap`nNEXUS_BOOTSTRAP"
$request = @{
    DocumentName = 'AWS-RunShellScript'
    InstanceIds = @($outputs.InstanceId)
    Comment = 'Initialize Nexus Docker, RDS migrations and IP HTTPS'
    TimeoutSeconds = 3600
    Parameters = @{ commands = @($command); executionTimeout = @('3600') }
}
Write-Utf8 '.tmp/bootstrap-command.json' ($request | ConvertTo-Json -Depth 5)
$result = Invoke-NexusAws ssm send-command --cli-input-json file://.tmp/bootstrap-command.json --output json | ConvertFrom-Json
Write-Utf8 '.tmp/bootstrap-command-id.txt' $result.Command.CommandId
Write-Output "CommandId: $($result.Command.CommandId)"
Write-Output "InstanceId: $($outputs.InstanceId)"
Write-Output "HTTPS: https://$($outputs.PublicIp)/api-docs"
