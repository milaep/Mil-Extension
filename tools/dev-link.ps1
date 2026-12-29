param(
    [ValidateSet("link", "unlink", "status")]
    [string]$Action = "link"
)

$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot
$cepBase = Join-Path $env:APPDATA "Adobe\CEP\extensions"
$linkPath = Join-Path $cepBase "MilExtension"

switch ($Action) {
    "status" {
        if (Test-Path $linkPath) {
            $item = Get-Item $linkPath
            Write-Output "LINKED: $linkPath -> $($item.Target)"
        } else {
            Write-Output "NOT LINKED: $linkPath"
        }
    }
    "link" {
        if (-not (Test-Path $cepBase)) {
            New-Item -ItemType Directory -Force -Path $cepBase | Out-Null
        }
        if (Test-Path $linkPath) {
            $item = Get-Item $linkPath
            Write-Output "Already exists: $linkPath (LinkType=$($item.LinkType), Target=$($item.Target))"
        } else {
            New-Item -ItemType Junction -Path $linkPath -Target $repoRoot | Out-Null
            Write-Output "Created junction: $linkPath -> $repoRoot"
        }
    }
    "unlink" {
        if (Test-Path $linkPath) {
            $item = Get-Item $linkPath
            if ($item.LinkType -eq "Junction") {
                [System.IO.Directory]::Delete($linkPath)
                Write-Output "Removed junction: $linkPath"
            } else {
                throw "Refusing to remove non-junction path: $linkPath"
            }
        } else {
            Write-Output "Nothing to remove at: $linkPath"
        }
    }
}
