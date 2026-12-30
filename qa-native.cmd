@echo off
setlocal
cd /d "%~dp0"
set "PATH=%LOCALAPPDATA%\Programs\Blood\bin;C:\Program Files\LLVM\bin;%PATH%"
pushd blood
blood build neromath.qa.main --target x86_64-pc-windows-msvc -o ..\qa\NativeQaBlood.exe
if errorlevel 1 (
  popd
  exit /b 1
)
popd
qa\NativeQaBlood.exe dll dist-v06\NeroMath\NeroMath.dll
if errorlevel 1 exit /b 1
qa\NativeQaBlood.exe pdf assets qa\native-print.pdf
exit /b %errorlevel%
