# CI only. Portable build from Gyan, a Windows provider linked by ffmpeg.org.
$ErrorActionPreference = 'Stop'
$Version = '9.0.2'
$ExpectedSha256 = '60f467265b1e312373dbcd92200c2618a74850f98d3d078e94296bb3fa2047ba'
$Url = "https://github.com/GyanD/codexffmpeg/releases/download/$Version/ffmpeg-$Version-essentials_build.zip"
if (-not $IsWindows -or -not $env:RUNNER_TEMP -or -not $env:GITHUB_PATH) {
  throw 'This installer requires a Windows GitHub Actions runner.'
}
$Destination = Join-Path $env:RUNNER_TEMP 'reels-ci-ffmpeg'
New-Item -ItemType Directory -Force -Path $Destination | Out-Null
$Archive = Join-Path $Destination 'ffmpeg.zip'
# curl validates TLS, follows the official release redirect, retries HTTP 503/network errors.
& curl.exe --fail --location --retry 4 --retry-all-errors --retry-delay 3 --connect-timeout 20 --max-time 240 --output $Archive $Url
if ($LASTEXITCODE -ne 0) { throw 'Official FFmpeg download failed after bounded retries.' }
if ((Get-FileHash -Algorithm SHA256 -LiteralPath $Archive).Hash.ToLowerInvariant() -ne $ExpectedSha256) {
  throw 'FFmpeg SHA-256 mismatch; nothing will be extracted or executed.'
}
# Extract only the two verified executables, not arbitrary archive paths or scripts.
Add-Type -AssemblyName System.IO.Compression.FileSystem
$Zip = [System.IO.Compression.ZipFile]::OpenRead($Archive)
try {
  foreach ($Tool in @('ffmpeg', 'ffprobe')) {
    $Entry = $Zip.GetEntry("ffmpeg-$Version-essentials_build/bin/$Tool.exe")
    if ($null -eq $Entry) { throw "Verified archive is missing $Tool.exe." }
    [System.IO.Compression.ZipFileExtensions]::ExtractToFile($Entry, (Join-Path $Destination "$Tool.exe"), $true)
  }
} finally { $Zip.Dispose() }
foreach ($Tool in @('ffmpeg', 'ffprobe')) {
  $Output = & (Join-Path $Destination "$Tool.exe") -version
  if ($LASTEXITCODE -ne 0 -or $Output[0] -notmatch "^$Tool version $([regex]::Escape($Version))(?:-|\s)") {
    throw "Version/execution check failed for $Tool."
  }
  Write-Host $Output[0]
}
$Destination | Out-File -FilePath $env:GITHUB_PATH -Encoding utf8 -Append
Write-Host "Verified FFmpeg/FFprobe $Version available to subsequent QA steps."
