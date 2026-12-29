# Mil-Extension Windows Installer (no admin required)
$ErrorActionPreference = "Stop"

$sourceRoot = Split-Path -Parent $PSScriptRoot
$cepBase = Join-Path $env:APPDATA "Adobe\CEP\extensions"
$dest = Join-Path $cepBase "MilExtension"

Write-Host "Installing Mil-Extension from: $sourceRoot" -ForegroundColor Cyan

# 1. Verify required source files exist
foreach ($req in @("CSXS\manifest.xml", "client\index.html", "host\bootstrap.jsx")) {
    $full = Join-Path $sourceRoot $req
    if (-not (Test-Path $full)) {
        throw "Missing required file: $full. Make sure you extracted the whole ZIP first."
    }
}

# 2. Prepare user CEP extensions folder
if (-not (Test-Path $cepBase)) {
    New-Item -ItemType Directory -Force -Path $cepBase | Out-Null
}

# 3. Safely replace any existing copy or junction (never deletes repo target of a junction)
if (Test-Path $dest) {
    $existing = Get-Item $dest -Force
    if ($existing.LinkType -eq "Junction" -or $existing.LinkType -eq "SymbolicLink") {
        Write-Host "Removing existing dev link at $dest ..."
        [System.IO.Directory]::Delete($dest)
    } else {
        Write-Host "Updating existing install at $dest ..."
        Remove-Item -Path $dest -Recurse -Force
    }
}

New-Item -ItemType Directory -Force -Path $dest | Out-Null

# 4. Copy runtime extension files only
foreach ($folder in @("CSXS", "client", "host")) {
    Copy-Item -Path (Join-Path $sourceRoot $folder) -Destination (Join-Path $dest $folder) -Recurse -Force
}

$debugFile = Join-Path $sourceRoot ".debug"
if (Test-Path $debugFile) {
    Copy-Item -Path $debugFile -Destination (Join-Path $dest ".debug") -Force
}

# 5. Enable PlayerDebugMode for unsigned CEP panels (current user, no admin needed)
foreach ($ver in @(10, 11, 12, 13)) {
    $regPath = "HKCU:\Software\Adobe\CSXS.$ver"
    if (-not (Test-Path $regPath)) {
        New-Item -Path $regPath -Force | Out-Null
    }
    New-ItemProperty -Path $regPath -Name "PlayerDebugMode" -Value "1" -PropertyType String -Force | Out-Null
}

Write-Host ""
Write-Host "DONE! Mil-Extension installed to:" -ForegroundColor Green
Write-Host "  $dest"
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Cyan
Write-Host "  1. Restart Adobe After Effects (2022-2024+)"
Write-Host "  2. Go to Window -> Extensions -> Mil-Extension"
Write-Host ""
Write-Host "Optional Discord Rich Presence:" -ForegroundColor DarkGray
Write-Host "  More -> Discord RPC -> paste your Discord Application ID and enable the toggle."
