$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
New-Item -ItemType Directory -Force vendor,build,dist-v05\NeroMath\assets | Out-Null
if (!(Test-Path -LiteralPath 'vendor\webview2\build\native\x64\WebView2LoaderStatic.lib')) {
  $ver='1.0.4402.50'
  Invoke-WebRequest -UseBasicParsing "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$ver/microsoft.web.webview2.$ver.nupkg" -OutFile vendor\webview2.zip
  Expand-Archive -LiteralPath vendor\webview2.zip -DestinationPath vendor\webview2 -Force
}
npm.cmd ci --prefix editor-deps --ignore-scripts --no-audit --no-fund
if($LASTEXITCODE -ne 0){throw 'Restore editor fallito'}
node -e "require('./editor-deps/node_modules/esbuild').buildSync({entryPoints:['editor-src/editor.js'],bundle:true,format:'iife',nodePaths:[require('path').resolve('editor-deps/node_modules')],outfile:'assets/editor.bundle.js',logLevel:'info'})"
if($LASTEXITCODE -ne 0){throw 'Build editor fallita'}
cmd /c build-v05.cmd
if($LASTEXITCODE -ne 0){throw 'Build DLL fallita'}
Copy-Item -LiteralPath assets\index.html,assets\style.css,assets\editor.bundle.js -Destination dist-v05\NeroMath\assets -Force
Copy-Item -LiteralPath assets\mathlive -Destination dist-v05\NeroMath\assets -Recurse -Force
Copy-Item -LiteralPath README.md,LICENSE -Destination dist-v05\NeroMath\
Copy-Item -LiteralPath vendor\webview2\LICENSE.txt -Destination dist-v05\NeroMath\WEBVIEW2-LICENSE.txt
Copy-Item -LiteralPath vendor\webview2\NOTICE.txt -Destination dist-v05\NeroMath\WEBVIEW2-NOTICE.txt
New-Item -ItemType Directory -Force dist-v05\NeroMath\THIRD_PARTY | Out-Null
foreach($d in Get-ChildItem -LiteralPath editor-deps\node_modules -Directory){if($d.Name -ne '.bin' -and !$d.Name.StartsWith('@')){ $lic=Get-ChildItem -LiteralPath $d.FullName -File -ErrorAction SilentlyContinue|Where-Object {$_.Name -match '^LICEN[CS]E(\..*)?$'}|Select-Object -First 1; if($lic){Copy-Item -LiteralPath $lic.FullName -Destination ("dist-v05\NeroMath\THIRD_PARTY\"+$d.Name+"-LICENSE.txt")}}}
Copy-Item -Path licenses\* -Destination dist-v05\NeroMath\THIRD_PARTY -Force
Write-Host "Distribuzione: dist-v05\NeroMath"
