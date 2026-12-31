[CmdletBinding(SupportsShouldProcess=$true)]
param(
    [Parameter(Mandatory=$true)]
    [string]$NotepadPlusPlusDirectory
)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath $NotepadPlusPlusDirectory).Path
$exe = Join-Path $root 'notepad++.exe'
if (!(Test-Path -LiteralPath $exe -PathType Leaf)) { throw "Select the folder containing notepad++.exe." }
# Verify the target is x64; do not install this DLL into ARM64 or x86 Notepad++.
$stream = [IO.File]::OpenRead($exe)
try {
    $reader = [IO.BinaryReader]::new($stream)
    if ($reader.ReadUInt16() -ne 0x5A4D) { throw 'Target is not a PE executable.' }
    $stream.Position = 0x3c
    $offset = $reader.ReadUInt32()
    $stream.Position = $offset
    if ($reader.ReadUInt32() -ne 0x4550 -or $reader.ReadUInt16() -ne 0x8664) { throw 'NeroMath requires x64 Notepad++.' }
} finally { $stream.Dispose() }
$source = $PSScriptRoot
if (!(Test-Path -LiteralPath (Join-Path $source 'NeroMath.dll')) -or !(Test-Path -LiteralPath (Join-Path $source 'assets/editor.bundle.js'))) {
    throw 'Run this script from the extracted NeroMath release folder, containing the DLL and assets.'
}
$plugins = Join-Path $root 'plugins'
$dest = Join-Path $plugins 'NeroMath'
# Reject reparse points in directories we would move or populate.
foreach ($candidate in @($plugins,$dest,(Join-Path $root 'NeroMath-backups'))) {
    $abs = [IO.Path]::GetFullPath($candidate)
    if (!$abs.StartsWith($root.TrimEnd('\') + '\',[StringComparison]::OrdinalIgnoreCase)) { throw "Path escaped selected Notepad++ directory: $candidate" }
    if ((Test-Path -LiteralPath $candidate) -and ((Get-Item -LiteralPath $candidate).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw "Refusing reparse-point destination: $candidate"
    }
}
if ($source.TrimEnd('\') -ieq $dest.TrimEnd('\')) { throw 'NeroMath is already in the selected plugin directory.' }
# Do not terminate an editor process; protect documents that may be open.
foreach ($running in Get-Process -Name 'notepad++' -ErrorAction SilentlyContinue) {
    if (!$running.Path -or $running.Path -ieq $exe) { throw 'Save your work and close Notepad++ before installing.' }
}
if (!$PSCmdlet.ShouldProcess($dest,'Install NeroMath (backup existing version)')) { return }
New-Item -ItemType Directory -Force -Path $plugins | Out-Null
$stage = Join-Path $plugins ('.neromath-stage-' + [Guid]::NewGuid().ToString('N'))
$backup = $null
New-Item -ItemType Directory -Path $stage | Out-Null
try {
    foreach ($item in @('NeroMath.dll','assets','LICENSE','README.md','THIRD_PARTY','WEBVIEW2-LICENSE.txt','WEBVIEW2-NOTICE.txt','CHANGELOG.md','THIRD_PARTY.md','example.nmath','Install-NeroMath.ps1')) {
        $file = Join-Path $source $item
        if (Test-Path -LiteralPath $file) { Copy-Item -LiteralPath $file -Destination $stage -Recurse }
    }
    if ((Get-FileHash -LiteralPath (Join-Path $stage 'NeroMath.dll')).Hash -ne (Get-FileHash -LiteralPath (Join-Path $source 'NeroMath.dll')).Hash) { throw 'DLL copy verification failed.' }
    if (Test-Path -LiteralPath $dest) {
        $backupRoot = Join-Path $root 'NeroMath-backups'
        New-Item -ItemType Directory -Force -Path $backupRoot | Out-Null
        $backup = Join-Path $backupRoot ('NeroMath-' + [Guid]::NewGuid().ToString('N'))
        Move-Item -LiteralPath $dest -Destination $backup
    }
    Move-Item -LiteralPath $stage -Destination $dest
    Write-Host "Installed NeroMath into $dest"
    if ($backup) { Write-Host "Previous plugin preserved at $backup" }
} catch {
    if ($backup -and (Test-Path -LiteralPath $backup) -and !(Test-Path -LiteralPath $dest)) { Move-Item -LiteralPath $backup -Destination $dest }
    throw
}
