param([ValidateSet("install", "dev", "check", "build", "qa")][string]$Action = "check")
$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)
function Invoke-Step([string]$Command, [string[]]$Arguments) {
  & $Command @Arguments
  if ($LASTEXITCODE -ne 0) { throw "$Command falhou: $LASTEXITCODE" }
}
switch ($Action) {
  "install" { Invoke-Step "npm.cmd" @("ci") }
  "dev" { Invoke-Step "npm.cmd" @("run", "tauri", "dev") }
  "check" {
    Invoke-Step "npm.cmd" @("run", "qa", "--", "--suite", "web")
    Invoke-Step "npm.cmd" @("run", "qa", "--", "--suite", "rust")
    Push-Location src-tauri
    try { Invoke-Step "cargo" @("check", "--locked") } finally { Pop-Location }
  }
  "qa" { Invoke-Step "npm.cmd" @("run", "qa") }
  "build" { Invoke-Step "npm.cmd" @("run", "tauri", "build", "--", "--no-bundle", "--", "--locked") }
}
