@echo off
setlocal EnableDelayedExpansion
cd /d "%~dp0"
if not defined VCToolsInstallDir (
  for /f "usebackq tokens=*" %%i in (`"%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe" -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath`) do set "VSROOT=%%i"
  if not defined VSROOT exit /b 1
  call "!VSROOT!\VC\Auxiliary\Build\vcvars64.bat" >nul
)
cl /nologo /EHsc /std:c++17 /MT /utf-8 /O2 /DUNICODE /D_UNICODE /Ivendor\webview2\build\native\include /Fo:build\ /Fe:qa\NativeQa.exe qa\NativeQa.cpp /link vendor\webview2\build\native\x64\WebView2LoaderStatic.lib user32.lib gdi32.lib ole32.lib oleaut32.lib shell32.lib shlwapi.lib version.lib advapi32.lib uuid.lib
if errorlevel 1 exit /b 1
qa\NativeQa.exe assets qa\native-print.pdf

