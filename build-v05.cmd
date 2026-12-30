@echo off
setlocal EnableDelayedExpansion
cd /d "%~dp0"
if not defined VCToolsInstallDir (
  for /f "usebackq tokens=*" %%i in (`"%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe" -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath`) do set "VSROOT=%%i"
  if not defined VSROOT exit /b 1
  call "!VSROOT!\VC\Auxiliary\Build\vcvars64.bat" >nul
)
if errorlevel 1 exit /b 1
rc /nologo /fo build\NeroMath.res src\NeroMath.rc
if errorlevel 1 exit /b 1
cl /nologo /LD /EHsc /std:c++17 /MT /utf-8 /O2 /DUNICODE /D_UNICODE /Ivendor /Ivendor\webview2\build\native\include /Fo:build\ /Fd:build\NeroMath.pdb src\NeroMath.cpp build\NeroMath.res /link /OUT:dist-v05\NeroMath\NeroMath.dll /IMPLIB:build\NeroMath.lib vendor\webview2\build\native\x64\WebView2LoaderStatic.lib user32.lib gdi32.lib comdlg32.lib ole32.lib oleaut32.lib shell32.lib shlwapi.lib version.lib advapi32.lib uuid.lib
if errorlevel 1 exit /b 1
dumpbin /exports dist-v05\NeroMath\NeroMath.dll




