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
Write-Host "  NHA THO ONLINE 3D - ONE-CLICK CI/CD DEPLOY TO GOOGLE CLOUD" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  Project  : $ProjectId"
Write-Host "  VM       : $InstanceName ($Zone) - IP: $PublicIp"
Write-Host "  Mode     : $(if ($IncludeMusic) { 'FULL (Code + Music MP3s)' } else { 'FAST (Code + UI only, preserves server DB & Music)' })"
if ($Domain) {
  Write-Host "  Domain   : https://$Domain (Auto-HTTPS via Caddy)" -ForegroundColor Yellow
}
Write-Host "------------------------------------------------------------"

if (-not (Get-Command gcloud -ErrorAction SilentlyContinue)) {
  throw "Khong tim thay gcloud CLI tren may. Vui long cai Google Cloud SDK va dang nhap truoc."
}

$TempRoot = Join-Path ([System.IO.Path]::GetTempPath()) ("nha_tho_deploy_" + [Guid]::NewGuid().ToString("N").Substring(0, 8))
$StageDir = Join-Path $TempRoot "stage"
$ArchivePath = Join-Path $TempRoot "nha-tho-web-ci.tar.gz"
$RemoteScriptLocal = Join-Path $TempRoot "remote-deploy.sh"

try {
  New-Item -ItemType Directory -Path $StageDir -Force | Out-Null
  New-Item -ItemType Directory -Path (Join-Path $StageDir "public") -Force | Out-Null
  New-Item -ItemType Directory -Path (Join-Path $StageDir "deploy") -Force | Out-Null

  Write-Host "[1/4] Dong goi ma nguon moi nhat..." -ForegroundColor Green
  $ConfigFiles = @(
    "package.json",
    "package-lock.json",
    "Dockerfile",
    ".dockerignore",
    ".env.example"
  )
  foreach ($f in $ConfigFiles) {
    $srcFile = Join-Path $RootDir $f
    if (Test-Path $srcFile) {
      Copy-Item -Path $srcFile -Destination (Join-Path $StageDir $f) -Force
    }
  }

  # Automatically include ALL root *.js modules (server.js, db.js, auth.js, env.js, redis_cache.js, ai_parishioners.js, etc.)
  Get-ChildItem -Path $RootDir -Filter "*.js" -File | ForEach-Object {
    Copy-Item -Path $_.FullName -Destination (Join-Path $StageDir $_.Name) -Force
  }

  if (Test-Path (Join-Path $RootDir "admin_views")) {
    Copy-Item -Path (Join-Path $RootDir "admin_views") -Destination $StageDir -Recurse -Force
  }
  Get-ChildItem -Path (Join-Path $RootDir "public") -Force | ForEach-Object {
    if ($_.Name -eq "music" -and -not $IncludeMusic) {
      # Always include essential SFX/sub-collections (bells, noel) inside public/music
      $MusicStageDir = Join-Path $StageDir "public\music"
      New-Item -ItemType Directory -Path $MusicStageDir -Force | Out-Null
      foreach ($sub in @("bells", "noel")) {
        $subSrc = Join-Path $_.FullName $sub
        if (Test-Path $subSrc) {
          Copy-Item -Path $subSrc -Destination (Join-Path $MusicStageDir $sub) -Recurse -Force
        }
      }
      return
    }
    Copy-Item -Path $_.FullName -Destination (Join-Path $StageDir "public") -Recurse -Force
  }

  Copy-Item -Path (Join-Path $RootDir "deploy\docker-compose.prod.yml") -Destination (Join-Path $StageDir "deploy\docker-compose.prod.yml") -Force
  Copy-Item -Path (Join-Path $RootDir "deploy\Caddyfile.default") -Destination (Join-Path $StageDir "deploy\Caddyfile.default") -Force

  # Ensure LF line endings for Linux files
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
  Write-Host "      Kich thuoc goi cap nhat: $SizeKB KB"

  Write-Host "[2/4] Tai goi cap nhat len Google Cloud VM ($InstanceName)..." -ForegroundColor Green
  & gcloud compute scp $ArchivePath $RemoteScriptLocal "${InstanceName}:/tmp" `
    --zone=$Zone `
    --project=$ProjectId `
    --quiet
  if ($LASTEXITCODE -ne 0) {
    throw "Loi khi upload goi cap nhat qua gcloud compute scp (Exit code: $LASTEXITCODE)."
  }

  Write-Host "[3/4] Build Docker & khoi dong lai container tren VM..." -ForegroundColor Green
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
  Write-Host "  DEPLOY THANH CONG TRONG ${Elapsed}s!" -ForegroundColor Green
  if ($Domain) {
    Write-Host "  Web 3D : https://$Domain"
    Write-Host "  Admin  : https://$Domain/admin"
  } else {
    Write-Host "  Web 3D : https://nhatho.io.vn (IP: $PublicIp)"
    Write-Host "  Admin  : https://nhatho.io.vn/admin"
  }
  Write-Host "============================================================" -ForegroundColor Cyan
} finally {
  if (Test-Path $TempRoot) {
    Remove-Item -Path $TempRoot -Recurse -Force -ErrorAction SilentlyContinue
  }
}
