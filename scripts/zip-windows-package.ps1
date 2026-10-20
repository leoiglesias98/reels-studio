param([Parameter(Mandatory=$true)][string]$Stage, [Parameter(Mandatory=$true)][string]$OutputDirectory)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
Add-Type -AssemblyName System.IO.Compression.FileSystem
$root = (Resolve-Path -LiteralPath $Stage).Path
if (Test-Path -LiteralPath $OutputDirectory) { throw 'Destino ZIP ja existe; nada foi removido.' }
$null = New-Item -ItemType Directory -Path $OutputDirectory
$OutputDirectory = (Resolve-Path -LiteralPath $OutputDirectory).Path
$zipPath = Join-Path $OutputDirectory 'ReelsStudio-Windows-x64-test.zip'
[System.IO.Compression.ZipFile]::CreateFromDirectory($root, $zipPath, [System.IO.Compression.CompressionLevel]::Optimal, $false)
$manifest = Get-Content -LiteralPath (Join-Path $root 'manifest.json') -Raw | ConvertFrom-Json
$expected = @{}
foreach ($file in $manifest.files) { $expected[$file.path] = $file.sha256 }
$expected['manifest.json'] = (Get-FileHash -LiteralPath (Join-Path $root 'manifest.json') -Algorithm SHA256).Hash.ToLowerInvariant()
$archive = [System.IO.Compression.ZipFile]::OpenRead($zipPath)
try {
  $seen = @{}
  foreach ($entry in $archive.Entries) {
    $name = $entry.FullName.Replace([char]92, [char]47)
    if ($name.EndsWith('/')) { throw 'Entrada de diretorio inesperada' }
    if ($name.StartsWith('/') -or $name.Contains('..') -or $name.Contains(':') -or $seen.ContainsKey($name) -or !$expected.ContainsKey($name)) { throw 'Entrada ZIP nao autorizada' }
    $seen[$name] = $true
    $stream = $entry.Open()
    try {
      $sha = [System.Security.Cryptography.SHA256]::Create()
      try { $actual = [Convert]::ToHexString($sha.ComputeHash($stream)).ToLowerInvariant() } finally { $sha.Dispose() }
    } finally { $stream.Dispose() }
    if ($actual -ne $expected[$name]) { throw 'Hash de entrada ZIP divergente' }
  }
  if ($seen.Count -ne $expected.Count) { throw 'ZIP incompleto' }
} finally { $archive.Dispose() }
$hash = (Get-FileHash -LiteralPath $zipPath -Algorithm SHA256).Hash.ToLowerInvariant()
"$hash  ReelsStudio-Windows-x64-test.zip" | Set-Content -LiteralPath (Join-Path $OutputDirectory 'SHA256SUMS.txt') -Encoding utf8
Write-Output "ZIP validado: $($expected.Count) arquivos; SHA256 $hash"
if ($env:GITHUB_STEP_SUMMARY) {
  @"
## Pacote privado Windows x64

Artifact: **reels-studio-windows-x64-test** (retencao: 7 dias).

ZIP: ReelsStudio-Windows-x64-test.zip

SHA256: ``$hash``

Proveniencia: $($manifest.commit). PE AMD64 GUI e conteudo do ZIP validados.
Este job **nao comprova abertura interativa do aplicativo em WebView2**.
FFmpeg/FFprobe e WebView2 Runtime devem ser obtidos separadamente, conforme LEIA-ME.txt.
"@ | Add-Content -LiteralPath $env:GITHUB_STEP_SUMMARY
}
