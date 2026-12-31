[CmdletBinding()]
param([switch]$SkipPluginBuild)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
if (!$SkipPluginBuild) {
    & powershell -NoProfile -ExecutionPolicy Bypass -File build.ps1
    if ($LASTEXITCODE -ne 0) { throw 'Shared Blood and editor build failed.' }
}
$env:Path = "$env:LOCALAPPDATA\Programs\Blood\bin;C:\Program Files\LLVM\bin;$env:Path"
$shared = 'dist-v06\NeroMath'
if (!(Test-Path -LiteralPath "$shared\assets\editor.bundle.js")) {
    throw 'Shared editor is not built. Run without -SkipPluginBuild.'
}
New-Item -ItemType Directory -Force 'build','dist-standalone\NeroMath\assets' | Out-Null
Push-Location blood
try {
    blood build neromath.standalone.main --emit exe --target x86_64-pc-windows-msvc -o ..\build\NeroMath.exe
    if ($LASTEXITCODE -ne 0) { throw 'Blood standalone executable build failed.' }
} finally { Pop-Location }

# PE subsystem metadata only: suppress a console window in the Blood-built
# GUI app. This does not substitute a C/C++ launcher or alter its entry point.
$vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\vswhere.exe'
if (!(Test-Path -LiteralPath $vswhere)) { throw 'Visual Studio Build Tools (editbin.exe) are required.' }
$vs = & $vswhere -latest -products '*' -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
if (!$vs) { throw 'Visual Studio C++ Build Tools were not found.' }
$editbin = Get-ChildItem "$vs\VC\Tools\MSVC\*\bin\Hostx64\x64\editbin.exe" | Sort-Object FullName | Select-Object -Last 1
if (!$editbin) { throw 'editbin.exe was not found in Visual Studio Build Tools.' }
& $editbin.FullName /NOLOGO /SUBSYSTEM:WINDOWS build\NeroMath.exe
if ($LASTEXITCODE -ne 0) { throw 'Setting GUI executable subsystem failed.' }

& "$PSScriptRoot\scripts\Set-NeroMathVersionInfo.ps1" -Path 'build\NeroMath.exe'

$out = 'dist-standalone\NeroMath'
Copy-Item -LiteralPath build\NeroMath.exe -Destination $out -Force
Copy-Item -LiteralPath "$shared\assets\style.css","$shared\assets\editor.bundle.js" -Destination "$out\assets" -Force
Copy-Item -LiteralPath "$shared\assets\mathlive" -Destination "$out\assets" -Recurse -Force
Copy-Item -LiteralPath assets\standalone-adapter.js -Destination "$out\assets" -Force
# App-only adapter is inserted before the common editor bundle; the shared
# source HTML and Notepad++ installation remain unchanged.
$html = [IO.File]::ReadAllText((Join-Path $PWD "$shared\assets\index.html"))
$anchor = '<script defer src="editor.bundle.js"></script>'
if (!$html.Contains($anchor)) { throw 'Expected common editor script tag missing.' }
$html = $html.Replace($anchor, '<script defer src="standalone-adapter.js"></script>' + [Environment]::NewLine + '  ' + $anchor)
[IO.File]::WriteAllText((Join-Path $PWD "$out\assets\index.html"), $html, [Text.UTF8Encoding]::new($false))
Copy-Item -LiteralPath "$shared\LICENSE","$shared\NOTICE.md","$shared\CHANGELOG.md","$shared\THIRD_PARTY.md","$shared\WEBVIEW2-LICENSE.txt","$shared\WEBVIEW2-NOTICE.txt","$shared\example.nmath" -Destination $out -Force
Copy-Item -LiteralPath "$shared\THIRD_PARTY" -Destination $out -Recurse -Force
Copy-Item -LiteralPath docs\STANDALONE.md -Destination "$out\README.md" -Force
Write-Host "Standalone portable ready: $out\NeroMath.exe"
