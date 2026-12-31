# Update version metadata on the freshly built, unsigned Blood PE files.
# This is a build-time tool only; it neither signs nor changes executable code.
[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$Path)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$fullPath = (Resolve-Path -LiteralPath $Path).Path
$name = [IO.Path]::GetFileName($fullPath)
if ($name -notin @('NeroMath.exe','NeroMath.dll')) { throw 'Expected a freshly built NeroMath executable or DLL.' }
if ((Get-AuthenticodeSignature -LiteralPath $fullPath).Status -ne 'NotSigned') { throw 'Refusing to modify a signed or unrecognized file.' }
$label = (Get-Content -Raw -LiteralPath (Join-Path $root 'RELEASE_LABEL')).Trim()
if ($label -notmatch '^(\d+)\.(\d+)\.(\d+)(?:-rc\.(\d+))?$') { throw 'Invalid release label.' }
$major=[int]$Matches[1]; $minor=[int]$Matches[2]; $patch=[int]$Matches[3]
$prerelease = $label.Contains('-rc.')
if (-not ('NeroMathVersionResource' -as [type])) {
    Add-Type -TypeDefinition @'
using System;
using System.IO;
using System.Text;
using System.Runtime.InteropServices;
using System.ComponentModel;

public static class NeroMathVersionResource
{
    [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true, ExactSpelling=true)]
    static extern IntPtr BeginUpdateResourceW(string file, bool deleteExisting);
    [DllImport("kernel32.dll", SetLastError=true, ExactSpelling=true)]
    static extern bool UpdateResourceW(IntPtr handle, IntPtr type, IntPtr name, ushort language, byte[] bytes, uint size);
    [DllImport("kernel32.dll", SetLastError=true, ExactSpelling=true)]
    static extern bool EndUpdateResourceW(IntPtr handle, bool discard);

    static byte[] Unicode(string value) { return Encoding.Unicode.GetBytes(value + "\0"); }
    static void Pad(BinaryWriter w) { while ((w.BaseStream.Position & 3) != 0) w.Write((byte)0); }
    static byte[] Block(string key, ushort type, ushort valueLength, byte[] value, params byte[][] children)
    {
        using (var stream = new MemoryStream())
        using (var writer = new BinaryWriter(stream))
        {
            writer.Write((ushort)0);
            writer.Write(valueLength);
            writer.Write(type);
            writer.Write(Unicode(key));
            Pad(writer);
            if (value != null) writer.Write(value);
            foreach (var child in children) { Pad(writer); writer.Write(child); }
            writer.Flush();
            if (stream.Length > ushort.MaxValue) throw new InvalidDataException("Version resource exceeds limit.");
            ushort len = (ushort)stream.Length;
            stream.Position = 0;
            writer.Write(len);
            writer.Flush();
            return stream.ToArray();
        }
    }
    static byte[] Field(string key, string value)
    { return Block(key,1,(ushort)(value.Length+1),Unicode(value)); }
    public static void Write(string file, string label, int major, int minor, int patch, bool pre, bool dll)
    {
        if (major<0 || major>65535 || minor<0 || minor>65535 || patch<0 || patch>65535)
            throw new ArgumentOutOfRangeException("version");
        uint ms=((uint)major<<16)|(uint)minor, ls=(uint)patch<<16;
        byte[] fixedInfo;
        using (var stream = new MemoryStream())
        using (var w = new BinaryWriter(stream))
        {
            foreach (uint item in new uint[] {0xFEEF04BDu,0x00010000u,ms,ls,ms,ls,0x3Fu,pre?2u:0u,0x00040004u,dll?2u:1u,0u,0u,0u}) w.Write(item);
            fixedInfo=stream.ToArray();
        }
        byte[] table = Block("040904B0",1,0,null,
            Field("CompanyName","Mohamed Abou El Seod"),
            Field("FileDescription",dll?"NeroMath Notepad++ plugin":"NeroMath standalone"),
            Field("FileVersion",label),
            Field("InternalName","NeroMath"),
            Field("LegalCopyright","Copyright (C) 2026 Mohamed Abou El Seod and contributors"),
            Field("OriginalFilename",dll?"NeroMath.dll":"NeroMath.exe"),
            Field("ProductName","NeroMath"),
            Field("ProductVersion",label),
            Field("Comments","GPL-3.0-or-later. No warranty; see NOTICE.md."));
        byte[] strings=Block("StringFileInfo",1,0,null,table);
        byte[] translation=Block("Translation",0,4,new byte[]{9,4,0xB0,4});
        byte[] vars=Block("VarFileInfo",1,0,null,translation);
        byte[] resource=Block("VS_VERSION_INFO",0,(ushort)fixedInfo.Length,fixedInfo,strings,vars);
        var handle=BeginUpdateResourceW(file,false);
        if(handle==IntPtr.Zero) throw new Win32Exception(Marshal.GetLastWin32Error());
        if(!UpdateResourceW(handle,new IntPtr(16),new IntPtr(1),0x0409,resource,(uint)resource.Length))
        {
            int error=Marshal.GetLastWin32Error();
            EndUpdateResourceW(handle,true);
            throw new Win32Exception(error);
        }
        if(!EndUpdateResourceW(handle,false)) throw new Win32Exception(Marshal.GetLastWin32Error());
    }
}
'@
}
[NeroMathVersionResource]::Write($fullPath,$label,$major,$minor,$patch,$prerelease,($name -eq 'NeroMath.dll'))
$info=[Diagnostics.FileVersionInfo]::GetVersionInfo($fullPath)
if ($info.CompanyName -ne 'Mohamed Abou El Seod' -or $info.ProductName -ne 'NeroMath' -or $info.ProductVersion -ne $label) {
    throw 'Windows could not read back the expected version metadata.'
}
Write-Host "Version metadata verified: $($info.ProductName) $($info.ProductVersion) by $($info.CompanyName) ($name)"
