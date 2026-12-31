[CmdletBinding()]
param([string]$OutputDirectory = 'release')
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$match = [regex]::Match((Get-Content -LiteralPath blood/package.blood -Raw), 'version:\s*"([0-9]+\.[0-9]+\.[0-9]+)"')
if (!$match.Success) { throw 'Cannot determine NeroMath version.' }
$version = $match.Groups[1].Value
$label = if(Test-Path -LiteralPath RELEASE_LABEL){(Get-Content -Raw -LiteralPath RELEASE_LABEL).Trim()}else{$version}
if($label -ne $version -and $label -notmatch ("^"+[regex]::Escape($version)+"-rc\.\d+$")){throw "Invalid release label"}
$plugin = Join-Path $PSScriptRoot 'dist-v06\NeroMath'
$standalone = Join-Path $PSScriptRoot 'dist-standalone\NeroMath'
$extension = Join-Path $PSScriptRoot "dist-vscode\NeroMath-vscode-$version.vsix"
$portable = Join-Path $PSScriptRoot "dist-web\NeroMath-web-$label.html"
foreach ($path in @("$plugin\NeroMath.dll","$standalone\NeroMath.exe",$extension,$portable)) {
    if (!(Test-Path -LiteralPath $path -PathType Leaf)) { throw "Edition not built: $path" }
}
foreach ($binary in @("$plugin\NeroMath.dll","$standalone\NeroMath.exe")) {
    $info = [Diagnostics.FileVersionInfo]::GetVersionInfo($binary)
    if ($info.CompanyName -ne 'Mohamed Abou El Seod' -or $info.ProductName -ne 'NeroMath' -or $info.ProductVersion -ne $label) {
        throw "Missing or incorrect native version metadata: $binary"
    }
}
foreach ($notice in @("$plugin\NOTICE.md","$standalone\NOTICE.md")) {
    if (!(Test-Path -LiteralPath $notice -PathType Leaf)) { throw "Missing attribution notice: $notice" }
}
# Prove all three distributions contain byte-identical common editor code,
# CSS and MathLive. HTML intentionally has host-specific resource/adapter tags.
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [IO.Compression.ZipFile]::OpenRead($extension)
try {
    if (!$archive.GetEntry("extension/NOTICE.md")) { throw "VSIX missing attribution notice" }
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
# The offline HTML embeds the same editor source with normalized line endings
# and closing-script escaping (MathLive alone needs its documented URL shim).
$editor=[IO.File]::ReadAllText((Join-Path "$plugin\assets" "editor.bundle.js")).Replace("`r`n","`n").Replace("`r","`n")
$editor=[regex]::Replace($editor,'(?i)</script','<\/script')
$html=[IO.File]::ReadAllText($portable)
if (!$html.Contains('Project creator and maintainer: **Mohamed Abou El Seod**')) { throw "Portable HTML missing attribution notice" }
if(!$html.Contains("<script>"+$editor+"</script>")){throw "Portable HTML diverges from common editor bundle"}
Write-Host "Portable web embeds the verified shared editor"
$resolved = if ([IO.Path]::IsPathRooted($OutputDirectory)) { [IO.Path]::GetFullPath($OutputDirectory) } else { [IO.Path]::GetFullPath((Join-Path $PSScriptRoot $OutputDirectory)) }
New-Item -ItemType Directory -Force -Path $resolved | Out-Null
$pluginZip = Join-Path $resolved "NeroMath-$label-x64.zip"
$standaloneZip = Join-Path $resolved "NeroMath-$label-standalone-x64.zip"
$vsix = Join-Path $resolved "NeroMath-vscode-$label.vsix"
$web = Join-Path $resolved "NeroMath-$label-web.html"
$checksums = Join-Path $resolved "NeroMath-$label-SHA256SUMS.txt"
$pluginChecksum = Join-Path $resolved "NeroMath-$label-x64.sha256"
foreach ($file in @($pluginZip,$standaloneZip,$vsix,$web,$checksums,$pluginChecksum)) {
    if(Test-Path -LiteralPath $file){throw "Output already exists: $file"}
}
& "$PSScriptRoot\package.ps1" -OutputDirectory $resolved
Compress-Archive -LiteralPath $standalone -DestinationPath $standaloneZip -CompressionLevel Optimal
Copy-Item -LiteralPath $extension -Destination $vsix
Copy-Item -LiteralPath $portable -Destination $web
@($pluginZip,$standaloneZip,$vsix,$web) | ForEach-Object {
    $sha = (Get-FileHash -LiteralPath $_ -Algorithm SHA256).Hash.ToLowerInvariant()
    "$sha  $([IO.Path]::GetFileName($_))"
} | Set-Content -Encoding ascii -LiteralPath $checksums
Write-Host "Four edition artifacts and SHA-256 manifest: $resolved"
