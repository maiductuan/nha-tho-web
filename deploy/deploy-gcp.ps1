param(
  [string]$ProjectId = "postify-ai-460816",
  [string]$InstanceName = "instance-20261101-052940",
  [string]$Zone = "asia-southeast1-c",
  [string]$PublicIp = "34.177.86.100",
  [string]$Domain = "",
  [switch]$IncludeMusic
)

$ErrorActionPreference = "Stop"
$StartTime = Get-Date
$RootDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$ImageTag = "127.0.0.1:5000/nha-tho-web:latest"

foreach ($pair in @(
  @{ Name = "ProjectId"; Val = $ProjectId },
  @{ Name = "InstanceName"; Val = $InstanceName },
  @{ Name = "Zone"; Val = $Zone }
)) {
  if ([string]::IsNullOrWhiteSpace($pair.Val) -or $pair.Val -notmatch '^[a-zA-Z0-9._-]+$') {
    throw "Tham so $($pair.Name) khong hop le: '$($pair.Val)'."
  }
}

if (-not [string]::IsNullOrWhiteSpace($Domain)) {
  $Domain = $Domain.Trim().ToLowerInvariant()
  if ($Domain.Length -gt 253 -or $Domain -notmatch '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$') {
    throw "Ten mien khong hop le: '$Domain'. Chi chap nhan ten mien chuan RFC (a-z, 0-9, dau gach ngang va dau cham)."
  }
} else {
  $Domain = ""
}

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  NHA THO ONLINE 3D - LOCAL DOCKER BUILD -> CLOUD DEPLOY" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  Project  : $ProjectId"
Write-Host "  VM       : $InstanceName ($Zone) - IP: $PublicIp"
Write-Host "  Pipeline : Local Docker Build (linux/amd64) -> Layer Push -> VM Zero-Build"
Write-Host "  Music    : $(if ($IncludeMusic) { 'FULL (All MP3s)' } else { 'FAST (Bells & Noel MP3s only)' })"
if ($Domain) {
  Write-Host "  Domain   : https://$Domain (Auto-HTTPS via Caddy)" -ForegroundColor Yellow
}
Write-Host "------------------------------------------------------------"

if (-not (Get-Command gcloud -ErrorAction SilentlyContinue)) {
  throw "Khong tim thay gcloud CLI tren may. Vui long cai Google Cloud SDK va dang nhap truoc."
}
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  throw "Khong tim thay Docker CLI tren may. Vui long bat Docker Desktop truoc khi deploy."
}

$TempRoot = Join-Path ([System.IO.Path]::GetTempPath()) ("nha_tho_deploy_" + [Guid]::NewGuid().ToString("N").Substring(0, 8))
$StageDir = Join-Path $TempRoot "stage"
$ArchivePath = Join-Path $TempRoot "nha-tho-web-ci.tar.gz"
$RemoteScriptLocal = Join-Path $TempRoot "remote-deploy.sh"
$TunnelProcess = $null

try {
  Write-Host "[1/4] Build Docker Image ($ImageTag) tai may local..." -ForegroundColor Green
  & docker build --platform linux/amd64 -t $ImageTag $RootDir
  if ($LASTEXITCODE -ne 0) {
    throw "Loi khi build Docker image tai may local (Exit code: $LASTEXITCODE)."
  }

  New-Item -ItemType Directory -Path (Join-Path $StageDir "public\music") -Force | Out-Null
  New-Item -ItemType Directory -Path (Join-Path $StageDir "deploy") -Force | Out-Null

  $MusicSrcDir = Join-Path $RootDir "public\music"
  if ($IncludeMusic -and (Test-Path $MusicSrcDir)) {
    Copy-Item -Path "$MusicSrcDir\*" -Destination (Join-Path $StageDir "public\music") -Recurse -Force
  } else {
    foreach ($sub in @("bells", "noel")) {
      $subSrc = Join-Path $MusicSrcDir $sub
      if (Test-Path $subSrc) {
        Copy-Item -Path $subSrc -Destination (Join-Path $StageDir "public\music\$sub") -Recurse -Force
      }
    }
  }

  Copy-Item -Path (Join-Path $RootDir "deploy\docker-compose.prod.yml") -Destination (Join-Path $StageDir "deploy\docker-compose.prod.yml") -Force
  Copy-Item -Path (Join-Path $RootDir "deploy\Caddyfile.default") -Destination (Join-Path $StageDir "deploy\Caddyfile.default") -Force

  $LocalEnvPath = Join-Path $RootDir ".env"
  if (Test-Path $LocalEnvPath) {
    $geminiLines = Get-Content $LocalEnvPath | Where-Object { $_ -match '^(GEMINI_API_KEY|GEMINI_MODEL)=' }
    if ($geminiLines) {
      $geminiTxt = ($geminiLines -join "`n") + "`n"
      [System.IO.File]::WriteAllText((Join-Path $StageDir "deploy\gemini.env"), $geminiTxt, (New-Object System.Text.UTF8Encoding($false)))
    }
  }

  foreach ($lfPath in @(
    (Join-Path $StageDir "deploy\docker-compose.prod.yml"),
    (Join-Path $StageDir "deploy\Caddyfile.default")
  )) {
    $txt = [System.IO.File]::ReadAllText($lfPath) -replace "`r`n", "`n"
    [System.IO.File]::WriteAllText($lfPath, $txt, (New-Object System.Text.UTF8Encoding($false)))
  }

  $remoteShTxt = [System.IO.File]::ReadAllText((Join-Path $RootDir "deploy\remote-deploy.sh")) -replace "`r`n", "`n"
  [System.IO.File]::WriteAllText($RemoteScriptLocal, $remoteShTxt, (New-Object System.Text.UTF8Encoding($false)))

  tar.exe -czf $ArchivePath -C $StageDir .
  $SizeKB = [math]::Round((Get-Item $ArchivePath).Length / 1KB, 1)
  Write-Host "      Goi cau hinh & static music: $SizeKB KB"

  Write-Host "[2/4] Day Docker Image (Incremental Layers) & cau hinh len VM..." -ForegroundColor Green
  & gcloud compute scp $ArchivePath $RemoteScriptLocal "${InstanceName}:/tmp" `
    --zone=$Zone `
    --project=$ProjectId `
    --quiet
  if ($LASTEXITCODE -ne 0) {
    throw "Loi khi upload goi cau hinh qua gcloud compute scp (Exit code: $LASTEXITCODE)."
  }

  $InitRegistryCmd = "tar -xzOf /tmp/nha-tho-web-ci.tar.gz ./deploy/docker-compose.prod.yml | sudo tee /opt/nha-tho-web/docker-compose.yml >/dev/null && cd /opt/nha-tho-web && sudo docker compose up -d registry && if ! curl -fsS http://127.0.0.1:5000/v2/nha-tho-web/tags/list 2>/dev/null | grep -q tags; then if sudo docker image inspect nha-tho-web-nha-tho-web:latest >/dev/null 2>&1; then sudo docker tag nha-tho-web-nha-tho-web:latest 127.0.0.1:5000/nha-tho-web:seed && sudo docker push 127.0.0.1:5000/nha-tho-web:seed >/dev/null 2>&1 || true; fi; fi"
  & gcloud compute ssh $InstanceName --zone=$Zone --project=$ProjectId --command=$InitRegistryCmd --quiet
  if ($LASTEXITCODE -ne 0) {
    throw "Khong the khoi tao container registry tren VM (Exit code: $LASTEXITCODE)."
  }

  $GcloudCmd = (Get-Command gcloud.cmd -ErrorAction SilentlyContinue).Source
  if (-not $GcloudCmd) { $GcloudCmd = (Get-Command gcloud).Source }
  $TunnelArgs = "compute ssh $InstanceName --zone=$Zone --project=$ProjectId --command=`"sleep 300`" --ssh-flag=`"-batch`" --ssh-flag=`"-L`" --ssh-flag=`"0.0.0.0:5050:127.0.0.1:5000`" --quiet"
  $TunnelProcess = Start-Process -FilePath $GcloudCmd -ArgumentList $TunnelArgs -PassThru -WindowStyle Hidden

  $TunnelReady = $false
  for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Milliseconds 500
    try {
      $resp = Invoke-WebRequest -Uri "http://127.0.0.1:5050/v2/" -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop
      if ($resp.StatusCode -eq 200) {
        $TunnelReady = $true
        break
      }
    } catch {
      # Wait for SSH port forward to bind
    }
  }
  if (-not $TunnelReady) {
    throw "Khong the mo SSH tunnel den Docker Registry 127.0.0.1:5000 tren VM."
  }

  & cmd.exe /c "docker rm -f nha-tho-reg-bridge >nul 2>nul"
  $BridgeJs = "const n=require('net');n.createServer(c=>{const u=n.connect(5050,'host.docker.internal');c.pipe(u);u.pipe(c);c.on('error',()=>{});u.on('error',()=>{});}).listen(5000,'127.0.0.1');"
  & docker run -d --rm --name nha-tho-reg-bridge --network=host --add-host=host.docker.internal:host-gateway node:22-bookworm-slim node -e $BridgeJs | Out-Null
  Start-Sleep -Milliseconds 600

  & docker push $ImageTag
  $PushExitCode = $LASTEXITCODE
  & cmd.exe /c "docker rm -f nha-tho-reg-bridge >nul 2>nul"
  if ($PushExitCode -ne 0) {
    throw "Loi khi docker push image qua SSH tunnel (Exit code: $PushExitCode)."
  }

  if ($TunnelProcess) {
    & taskkill.exe /PID $TunnelProcess.Id /T /F 2>&1 | Out-Null
    $TunnelProcess = $null
  }

  Write-Host "[3/4] Pull Pre-built Image & khoi dong lai container tren VM (--no-build)..." -ForegroundColor Green
  $RemoteCmd = if ($Domain) {
    "bash /tmp/remote-deploy.sh /tmp/nha-tho-web-ci.tar.gz '$Domain' && rm -f /tmp/remote-deploy.sh"
  } else {
    "bash /tmp/remote-deploy.sh /tmp/nha-tho-web-ci.tar.gz && rm -f /tmp/remote-deploy.sh"
  }

  & gcloud compute ssh $InstanceName `
    --zone=$Zone `
    --project=$ProjectId `
    --command=$RemoteCmd `
    --quiet
  if ($LASTEXITCODE -ne 0) {
    throw "Loi khi chay remote-deploy.sh tren VM (Exit code: $LASTEXITCODE)."
  }

  Write-Host "[4/4] Kiem tra ket noi Internet cong khai..." -ForegroundColor Green
  $CheckUrl = if ($Domain) { "https://$Domain/api/health" } else { "https://nhatho.io.vn/api/health" }
  try {
    $Health = Invoke-RestMethod -Uri $CheckUrl -TimeoutSec 12
    Write-Host "      Public Health Check OK ($CheckUrl) -> OnlineCount=$($Health.onlineCount), Uptime=$($Health.uptimeSec)s" -ForegroundColor Green
  } catch {
    Write-Host "      (Luu y: Check qua IP http://$PublicIp/api/health ...)" -ForegroundColor Yellow
    $HealthJson = & curl.exe -sSLk "http://$PublicIp/api/health"
    $Health = $HealthJson | ConvertFrom-Json
    Write-Host "      Public IP Health Check OK -> OnlineCount=$($Health.onlineCount)" -ForegroundColor Green
  }

  $Elapsed = [math]::Round(((Get-Date) - $StartTime).TotalSeconds, 1)
  Write-Host "============================================================" -ForegroundColor Cyan
  Write-Host "  DEPLOY THANH CONG TRONG ${Elapsed}s! (ZERO SERVER BUILD)" -ForegroundColor Green
  if ($Domain) {
    Write-Host "  Web 3D : https://$Domain"
    Write-Host "  Admin  : https://$Domain/admin"
  } else {
    Write-Host "  Web 3D : https://nhatho.io.vn (IP: $PublicIp)"
    Write-Host "  Admin  : https://nhatho.io.vn/admin"
  }
  Write-Host "============================================================" -ForegroundColor Cyan
} finally {
  & cmd.exe /c "docker rm -f nha-tho-reg-bridge >nul 2>nul"
  if ($TunnelProcess) {
    & cmd.exe /c "taskkill /PID $($TunnelProcess.Id) /T /F >nul 2>nul"
  }
  if (Test-Path $TempRoot) {
    Remove-Item -Path $TempRoot -Recurse -Force -ErrorAction SilentlyContinue
  }
}
