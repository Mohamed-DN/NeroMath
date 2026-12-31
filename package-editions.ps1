[CmdletBinding()]
param([string]$OutputDirectory = 'release')
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$match = [regex]::Match((Get-Content -LiteralPath blood/package.blood -Raw), 'version:\s*"([0-9]+\.[0-9]+\.[0-9]+)"')
if (!$match.Success) { throw 'Cannot determine NeroMath version.' }
$version = $match.Groups[1].Value
$plugin = Join-Path $PSScriptRoot 'dist-v06\NeroMath'
$standalone = Join-Path $PSScriptRoot 'dist-standalone\NeroMath'
$extension = Join-Path $PSScriptRoot "dist-vscode\NeroMath-vscode-$version.vsix"
foreach ($path in @("$plugin\NeroMath.dll","$standalone\NeroMath.exe",$extension)) {
    if (!(Test-Path -LiteralPath $path -PathType Leaf)) { throw "Edition not built: $path" }
}
# Prove all three distributions contain byte-identical common editor code,
# CSS and MathLive. HTML intentionally has host-specific resource/adapter tags.
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [IO.Compression.ZipFile]::OpenRead($extension)
try {
    foreach ($asset in @('editor.bundle.js','style.css','mathlive/mathlive.min.js')) {
        $p = (Get-FileHash -LiteralPath (Join-Path "$plugin\assets" $asset)).Hash.ToLowerInvariant()
        $s = (Get-FileHash -LiteralPath (Join-Path "$standalone\assets" $asset)).Hash.ToLowerInvariant()
        $entry = $archive.GetEntry("extension/assets/$asset")
        if (!$entry) { throw "VSIX missing shared asset $asset" }
        $stream = $entry.Open()
        $sha = [Security.Cryptography.SHA256]::Create()
        try { $v = -join ($sha.ComputeHash($stream) | ForEach-Object {$_.ToString('x2')}) }
        finally { $stream.Dispose(); $sha.Dispose() }
        if ($p -ne $s -or $p -ne $v) { throw "Edition divergence: $asset" }
        Write-Host "Shared asset verified across all editions: $asset $p"
    }
} finally { $archive.Dispose() }
$resolved = if ([IO.Path]::IsPathRooted($OutputDirectory)) { [IO.Path]::GetFullPath($OutputDirectory) } else { [IO.Path]::GetFullPath((Join-Path $PSScriptRoot $OutputDirectory)) }
New-Item -ItemType Directory -Force -Path $resolved | Out-Null
$pluginZip = Join-Path $resolved "NeroMath-$version-x64.zip"
$standaloneZip = Join-Path $resolved "NeroMath-$version-standalone-x64.zip"
$vsix = Join-Path $resolved "NeroMath-vscode-$version.vsix"
$checksums = Join-Path $resolved "NeroMath-$version-SHA256SUMS.txt"
$pluginChecksum = Join-Path $resolved "NeroMath-$version-x64.sha256"
foreach ($file in @($pluginZip,$standaloneZip,$vsix,$checksums,$pluginChecksum)) {
    if(Test-Path -LiteralPath $file){throw "Output already exists: $file"}
}
& "$PSScriptRoot\package.ps1" -OutputDirectory $resolved
Compress-Archive -LiteralPath $standalone -DestinationPath $standaloneZip -CompressionLevel Optimal
Copy-Item -LiteralPath $extension -Destination $vsix
@($pluginZip,$standaloneZip,$vsix) | ForEach-Object {
    $sha = (Get-FileHash -LiteralPath $_ -Algorithm SHA256).Hash.ToLowerInvariant()
    "$sha  $([IO.Path]::GetFileName($_))"
} | Set-Content -Encoding ascii -LiteralPath $checksums
Write-Host "Three edition artifacts and SHA-256 manifest: $resolved"
