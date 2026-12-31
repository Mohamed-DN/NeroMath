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
rem Disposable native test assets; never overwrite the real plugin or its user data.
set "fixture=qa\bridge-host-%RANDOM%-%RANDOM%"
if exist "%fixture%" exit /b 1
mkdir "%fixture%\assets" || exit /b 1
copy /y "dist-v06\NeroMath\NeroMath.dll" "%fixture%\NeroMath.dll" >nul || exit /b 1
copy /y "qa\bridge-fixture\index.html" "%fixture%\assets\index.html" >nul || exit /b 1
copy /y "qa\bridge-fixture\bridge.js" "%fixture%\assets\bridge.js" >nul || exit /b 1
qa\NativeQaBlood.exe dll "%fixture%\NeroMath.dll"
if errorlevel 1 exit /b 1
qa\NativeQaBlood.exe pdf assets qa\native-print.pdf
exit /b %errorlevel%
