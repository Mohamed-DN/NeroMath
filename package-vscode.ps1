param([string]$Version="")
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$root = $PSScriptRoot
npm.cmd ci --prefix editor-deps --ignore-scripts --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { throw 'Editor dependency restore failed' }
node -e "require('./editor-deps/node_modules/esbuild').buildSync({entryPoints:['editor-src/editor.js'],bundle:true,format:'iife',nodePaths:[require('path').resolve('editor-deps/node_modules')],outfile:'assets/editor.bundle.js',logLevel:'info'})"
if ($LASTEXITCODE -ne 0) { throw 'Editor bundle failed' }
node --test vscode-extension/test/host.test.js
if ($LASTEXITCODE -ne 0) { throw 'VS Code bridge tests failed' }

$manifest = Get-Content -Raw vscode-extension/package.json | ConvertFrom-Json
if ($Version) {
    if ($Version -notmatch '^\d+\.\d+\.\d+$') { throw 'Version must be numeric major.minor.patch' }
    $manifest.version = $Version
}
$version = $manifest.version
npm.cmd ci --prefix vscode-tooling --ignore-scripts --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { throw 'VSIX tooling restore failed' }
$dest = Join-Path $root 'dist-vscode'
$stage = Join-Path $dest ('stage-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force $stage | Out-Null
Copy-Item vscode-extension/package.json,vscode-extension/extension.js,vscode-extension/host.js,vscode-extension/README.md,LICENSE,NOTICE.md,THIRD_PARTY.md -Destination $stage -Force
$assetStage = Join-Path $stage 'assets'
New-Item -ItemType Directory -Force $assetStage | Out-Null
Copy-Item -LiteralPath assets/index.html,assets/style.css,assets/editor.bundle.js -Destination $assetStage -Force
Copy-Item -Recurse -LiteralPath assets/mathlive -Destination $assetStage -Force
Copy-Item -Recurse -LiteralPath licenses -Destination $stage -Force
[IO.File]::WriteAllText((Join-Path $stage 'package.json'), ($manifest | ConvertTo-Json -Depth 20), [Text.UTF8Encoding]::new($false))
Copy-Item -LiteralPath vscode-extension/bridge.js (Join-Path $stage 'assets/vscode-bridge.js') -Force
$vsix = Join-Path $dest ("NeroMath-vscode-$version.vsix")
Push-Location $stage
try{
    & (Join-Path $root "vscode-tooling/node_modules/.bin/vsce.cmd") package --no-dependencies --out $vsix
    if ($LASTEXITCODE -ne 0) { throw 'VSIX packaging failed' }
}finally{Pop-Location}
if (!(Test-Path -LiteralPath $vsix)) { throw "VSIX missing: $vsix" }
$hash = (Get-FileHash -LiteralPath $vsix -Algorithm SHA256).Hash.ToLowerInvariant()
"$hash  $([IO.Path]::GetFileName($vsix))" | Set-Content -Encoding ascii -LiteralPath "$vsix.sha256"
Write-Host "VSIX: $vsix"
Write-Host "Stage for development/QA: $stage"
