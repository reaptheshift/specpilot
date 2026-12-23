# Loxper for Windows. In PowerShell, in the folder where you keep your projects:
#
#   irm https://raw.githubusercontent.com/reaptheshift/specpilot/main/install.ps1 | iex
#
# Why it exists: Windows PowerShell refuses script files until they're allowed, and plain `npx` is one (npx.ps1).
# This runs as text, not as a file, and calls npx.cmd, so it works with the settings Windows comes with. It also
# offers to install Node.js when it's missing. Everything after that is `npx create-loxper`.
# Keep this file plain ASCII: Windows PowerShell 5.1 reads anything else wrong.

function Get-LoxperNodeVersion {
  $node = Get-Command node.exe -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $node) { return $null }
  $text = [string](& $node.Source --version)
  if ($text -match '^v(\d+\.\d+\.\d+)') { return [version]$Matches[1] }
  return $null
}

function Install-Loxper {
  param([string[]]$LoxperArgs = @())
  $needed = [version]'20.12.0'
  $package = 'create-loxper@latest'
  if ($env:LOXPER_PACKAGE) { $package = $env:LOXPER_PACKAGE }

  $version = Get-LoxperNodeVersion
  if (-not $version -or $version -lt $needed) {
    $found = 'and it is not installed'
    if ($version) { $found = "and you have $version" }
    Write-Host "Loxper needs Node.js 20.12 or newer, $found."
    $manual = 'Install the LTS version from https://nodejs.org, open a new terminal, and run this again.'
    if (-not (Get-Command winget.exe -ErrorAction SilentlyContinue)) { Write-Host $manual; return }
    $answer = Read-Host 'Install Node.js LTS now with winget? (Y/n)'
    if ($answer -and $answer -notmatch '^[Yy]') { Write-Host $manual; return }
    & winget.exe install --id OpenJS.NodeJS.LTS -e --source winget --accept-package-agreements --accept-source-agreements
    # This terminal still has the old PATH: read the new one.
    $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
    $version = Get-LoxperNodeVersion
    if (-not $version -or $version -lt $needed) { Write-Host "This terminal can't see the new Node.js yet. $manual"; return }
  }

  & npx.cmd --yes $package @LoxperArgs
}

Install-Loxper -LoxperArgs @($args | Where-Object { $_ })
