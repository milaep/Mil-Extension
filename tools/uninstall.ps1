# Mil-Extension Windows Uninstaller (keeps saved user presets/favorites intact)
$ErrorActionPreference = "Stop"

$dest = Join-Path $env:APPDATA "Adobe\CEP\extensions\MilExtension"

if (Test-Path $dest) {
    $existing = Get-Item $dest -Force
    if ($existing.LinkType -eq "Junction" -or $existing.LinkType -eq "SymbolicLink") {
        [System.IO.Directory]::Delete($dest)
    } else {
        Remove-Item -Path $dest -Recurse -Force
    }
    Write-Host "Removed Mil-Extension from: $dest" -ForegroundColor Green
} else {
    Write-Host "Mil-Extension is not installed at: $dest"
}

Write-Host ""
Write-Host "Your saved favorites, curves, and preset lists are kept at:" -ForegroundColor DarkGray
Write-Host "  $env:APPDATA\MilExtension"
Write-Host "Restart After Effects to finish uninstalling."
