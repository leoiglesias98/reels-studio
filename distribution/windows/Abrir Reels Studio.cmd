@echo off
setlocal DisableDelayedExpansion
title Reels Studio - teste Windows
set "RS_ROOT=%~dp0"
if not exist "%RS_ROOT%Reels Studio.exe" (
  echo Extraia todo o ZIP antes de abrir. Consulte LEIA-ME.txt.
  pause
  exit /b 1
)
rem Detection recommended by Microsoft for Evergreen WebView2 on x64 Windows.
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -NonInteractive -Command "$id='{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'; foreach($key in @('HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\','HKCU:\Software\Microsoft\EdgeUpdate\Clients\')) { $v=$null; $pv=(Get-ItemProperty -LiteralPath ($key+$id) -Name pv -ErrorAction SilentlyContinue).pv; if([version]::TryParse($pv,[ref]$v) -and $v -gt [version]'0.0.0.0') { exit 0 } }; exit 2"
if errorlevel 1 (
  echo WebView2 Runtime nao detectado. Instale Evergreen Runtime X64 da Microsoft:
  echo https://developer.microsoft.com/microsoft-edge/webview2/
  echo Depois abra novamente. Instrucoes completas em LEIA-ME.txt.
  pause
  exit /b 2
)
if exist "%RS_ROOT%Ferramentas\ffmpeg\bin\ffmpeg.exe" (
  if not exist "%RS_ROOT%Ferramentas\ffmpeg\bin\ffprobe.exe" goto incomplete
  set "PATH=%RS_ROOT%Ferramentas\ffmpeg\bin;%PATH%"
) else (
  if exist "%RS_ROOT%Ferramentas\ffmpeg\bin\ffprobe.exe" goto incomplete
  echo FFmpeg externo: o aplicativo verificara o PATH existente.
  echo Se a analise/exportacao indicar ausencia, siga LEIA-ME.txt.
)
"%RS_ROOT%Reels Studio.exe"
set "RS_EXIT=%ERRORLEVEL%"
if not "%RS_EXIT%"=="0" (
  echo O aplicativo terminou com codigo %RS_EXIT%. Consulte LEIA-ME.txt.
  pause
)
exit /b %RS_EXIT%
:incomplete
echo FFmpeg incompleto: sao necessarios bin\ffmpeg.exe E bin\ffprobe.exe.
echo Consulte LEIA-ME.txt. Nao misture arquivos de distribuicoes diferentes.
pause
exit /b 3
