$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

# Ensure Blood and LLVM are reachable in this session if installed in default locations
$extraPaths = @(
    (Join-Path $env:LOCALAPPDATA 'Programs\Blood\bin'),
    'C:\Program Files\LLVM\bin'
)
foreach ($p in $extraPaths) {
    if ((Test-Path -LiteralPath $p) -and ($env:Path -notlike "*$p*")) {
        $env:Path = "$p;$env:Path"
    }
}

if (!(Get-Command blood -ErrorAction SilentlyContinue)) {
    throw "Blood compiler not found on PATH. Install Blood from https://github.com/anomalyco/blood"
}

New-Item -ItemType Directory -Force vendor, build, blood\vendor\lib, dist-v06\NeroMath\assets | Out-Null

if (!(Test-Path -LiteralPath 'vendor\webview2\build\native\x64\WebView2LoaderStatic.lib')) {
    $ver = '1.0.4402.50'
    Invoke-WebRequest -UseBasicParsing "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$ver/microsoft.web.webview2.$ver.nupkg" -OutFile vendor\webview2.zip
    Expand-Archive -LiteralPath vendor\webview2.zip -DestinationPath vendor\webview2 -Force
}

Copy-Item -LiteralPath 'vendor\webview2\build\native\x64\WebView2LoaderStatic.lib' -Destination 'blood\vendor\lib\WebView2LoaderStatic.lib' -Force

npm.cmd ci --prefix editor-deps --ignore-scripts --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { throw 'Restore editor fallito' }

node -e "require('./editor-deps/node_modules/esbuild').buildSync({entryPoints:['editor-src/editor.js'],bundle:true,format:'iife',nodePaths:[require('path').resolve('editor-deps/node_modules')],outfile:'assets/editor.bundle.js',logLevel:'info'})"
if ($LASTEXITCODE -ne 0) { throw 'Build editor fallita' }

Push-Location blood
try {
    blood check
    if ($LASTEXITCODE -ne 0) { throw 'blood check fallito' }
    blood lint
    if ($LASTEXITCODE -ne 0) { throw 'blood lint fallito' }
    blood test
    if ($LASTEXITCODE -ne 0) { throw 'blood test fallito' }
    blood build neromath --emit cdylib --target x86_64-pc-windows-msvc -o ..\build\NeroMath.dll
    if ($LASTEXITCODE -ne 0) { throw 'Build Blood DLL fallita' }
} finally {
    Pop-Location
}

& "$PSScriptRoot\scripts\Set-NeroMathVersionInfo.ps1" -Path 'build\NeroMath.dll'

Copy-Item -LiteralPath build\NeroMath.dll -Destination dist-v06\NeroMath -Force
if (Test-Path -LiteralPath dist-v06\NeroMath\NeroMath.lib) { Remove-Item -LiteralPath dist-v06\NeroMath\NeroMath.lib }
Copy-Item -LiteralPath assets\index.html, assets\style.css, assets\editor.bundle.js -Destination dist-v06\NeroMath\assets -Force
Copy-Item -LiteralPath assets\mathlive -Destination dist-v06\NeroMath\assets -Recurse -Force
Copy-Item -LiteralPath README.md, LICENSE, NOTICE.md, Install-NeroMath.ps1, CHANGELOG.md, THIRD_PARTY.md, example.nmath -Destination dist-v06\NeroMath\ -Force
Copy-Item -LiteralPath vendor\webview2\LICENSE.txt -Destination dist-v06\NeroMath\WEBVIEW2-LICENSE.txt -Force
Copy-Item -LiteralPath vendor\webview2\NOTICE.txt -Destination dist-v06\NeroMath\WEBVIEW2-NOTICE.txt -Force

New-Item -ItemType Directory -Force dist-v06\NeroMath\THIRD_PARTY | Out-Null
foreach ($d in Get-ChildItem -LiteralPath editor-deps\node_modules -Directory) {
    if ($d.Name -ne '.bin' -and !$d.Name.StartsWith('@')) {
        $lic = Get-ChildItem -LiteralPath $d.FullName -File -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '^LICEN[CS]E(\..*)?$' } | Select-Object -First 1
        if ($lic) {
            Copy-Item -LiteralPath $lic.FullName -Destination ("dist-v06\NeroMath\THIRD_PARTY\" + $d.Name + "-LICENSE.txt") -Force
        }
    }
}
Copy-Item -Path licenses\* -Destination dist-v06\NeroMath\THIRD_PARTY -Force

Write-Host "Distribuzione Blood pronta: dist-v06\NeroMath"
