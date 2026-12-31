[CmdletBinding()]
param([string]$OutputDirectory = 'release')
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$match = [regex]::Match((Get-Content -LiteralPath blood/package.blood -Raw), 'version:\s*"([0-9]+\.[0-9]+\.[0-9]+)"')
if (!$match.Success) { throw 'Cannot determine NeroMath version.' }
$version = $match.Groups[1].Value
$label = if(Test-Path -LiteralPath RELEASE_LABEL){(Get-Content -Raw -LiteralPath RELEASE_LABEL).Trim()}else{$version}
if($label -ne $version -and $label -notmatch ("^"+[regex]::Escape($version)+"-rc\.\d+$")){throw "Invalid release label"}
$source = Join-Path $PSScriptRoot 'dist-v06\NeroMath'
if (!(Test-Path -LiteralPath (Join-Path $source 'NeroMath.dll')) -or !(Test-Path -LiteralPath (Join-Path $source 'assets/editor.bundle.js'))) {
    throw 'Build and test NeroMath before packaging.'
}
$resolved = if ([IO.Path]::IsPathRooted($OutputDirectory)) { [IO.Path]::GetFullPath($OutputDirectory) } else { [IO.Path]::GetFullPath((Join-Path $PSScriptRoot $OutputDirectory)) }
New-Item -ItemType Directory -Force -Path $resolved | Out-Null
$zip = Join-Path $resolved "NeroMath-$label-x64.zip"
$checksum = Join-Path $resolved "NeroMath-$label-x64.sha256"
if ((Test-Path -LiteralPath $zip) -or (Test-Path -LiteralPath $checksum)) { throw 'Output already exists; choose an empty output directory.' }
# The build folder contains only runtime assets, source notices and installer.
Compress-Archive -LiteralPath $source -DestinationPath $zip -CompressionLevel Optimal
$hash = Get-FileHash -LiteralPath $zip -Algorithm SHA256
"$($hash.Hash.ToLowerInvariant())  $([IO.Path]::GetFileName($zip))" | Set-Content -Encoding ascii -LiteralPath $checksum
Write-Host "Created $zip and $checksum"
