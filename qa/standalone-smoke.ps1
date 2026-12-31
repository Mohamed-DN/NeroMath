[CmdletBinding()]
param([switch]$Preview)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$dist = Join-Path $PWD 'dist-standalone\NeroMath'
if (!(Test-Path -LiteralPath "$dist\NeroMath.exe")) { throw 'Build standalone first.' }
$qa = Join-Path $PWD ('qa\native-data-standalone-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force $qa | Out-Null
Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class NeroMathStandaloneQAWin {
 public delegate bool EnumProc(IntPtr h, IntPtr l);
 [StructLayout(LayoutKind.Sequential)] public struct Rect {public int L,T,R,B;}
 [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc f,IntPtr l);
 [DllImport("user32.dll")] public static extern bool EnumChildWindows(IntPtr h,EnumProc f,IntPtr l);
 [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h,out uint pid);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h,StringBuilder s,int n);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h,StringBuilder s,int n);
 [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h,uint m,IntPtr w,IntPtr l);
 [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr h,int x,int y,int w,int ht,bool repaint);
 [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h,out Rect r);
 public static string Text(IntPtr h){var s=new StringBuilder(512);GetWindowText(h,s,512);return s.ToString();}
 public static string Class(IntPtr h){var s=new StringBuilder(256);GetClassName(h,s,256);return s.ToString();}
 public static IntPtr Find(uint pid){IntPtr found=IntPtr.Zero;EnumWindows((h,l)=>{uint p;GetWindowThreadProcessId(h,out p);if(p==pid && Class(h)=="NeroMathStandaloneWindow"){found=h;return false;}return true;},IntPtr.Zero);return found;}
 public static IntPtr FindRenderer(IntPtr h){IntPtr result=IntPtr.Zero;EnumChildWindows(h,(c,l)=>{if(Class(c)=="Chrome_WidgetWin_1"){result=c;return false;}return true;},IntPtr.Zero);return result;}
 public static string Size(IntPtr h){Rect r;GetWindowRect(h,out r);return (r.R-r.L)+"x"+(r.B-r.T);}
}
"@
function Wait-Until($check,[string]$label,[int]$seconds=20){
    $watch=[Diagnostics.Stopwatch]::StartNew()
    do {
        $value=& $check
        if($value){ return $value }
        Start-Sleep -Milliseconds 100
    } while($watch.Elapsed.TotalSeconds -lt $seconds)
    throw "Timeout: $label"
}
$p=$null;$h=[IntPtr]::Zero
try{
    $old=$env:NEROMATH_DATA_DIR
    try {
        $env:NEROMATH_DATA_DIR=$qa
        $p=Start-Process -FilePath "$dist\NeroMath.exe" -WorkingDirectory $dist -WindowStyle Hidden -PassThru
    } finally { $env:NEROMATH_DATA_DIR=$old }
    $h=Wait-Until {
        if($p.HasExited){throw "Standalone exited early ($($p.ExitCode))"}
        $window=[NeroMathStandaloneQAWin]::Find([uint32]$p.Id)
        if($window -ne [IntPtr]::Zero){$window}
    } 'standalone top-level HWND'
    $renderer=Wait-Until {
        $r=[NeroMathStandaloneQAWin]::FindRenderer($h)
        if($r -ne [IntPtr]::Zero -and [NeroMathStandaloneQAWin]::Text($r) -eq 'NeroMath'){$r}
    } 'production WebView2 renderer'
    $before=[NeroMathStandaloneQAWin]::Size($renderer)
    [NeroMathStandaloneQAWin]::MoveWindow($h,50,50,860,590,$false) | Out-Null
    $after=Wait-Until { $size=[NeroMathStandaloneQAWin]::Size($renderer); if($size -ne $before){$size} } 'renderer resize'
    [NeroMathStandaloneQAWin]::PostMessage($h,0x10,[IntPtr]::Zero,[IntPtr]::Zero) | Out-Null
    if(!$p.WaitForExit(10000)){throw 'Standalone did not close in ten seconds.'}
    if($p.ExitCode -ne 0){throw "Standalone exit code $($p.ExitCode)"}
    Write-Host "Standalone production GUI resize ($before -> $after) and clean shutdown: OK"

    # Exercise the actual standalone host, without attempting to automate
    # a file dialog on somebody else's desktop. Only the disposable copy
    # uses this synthetic HTML; shipped assets are unchanged.
    $fixture=Join-Path $qa 'fixture'
    $data=Join-Path $qa 'fixture-data'
    New-Item -ItemType Directory -Force "$fixture\assets",$data | Out-Null
    Copy-Item -LiteralPath "$dist\NeroMath.exe" -Destination "$fixture\NeroMath.exe"
    Copy-Item -LiteralPath qa\standalone-fixture\index.html,qa\standalone-fixture\standalone-bridge.js -Destination "$fixture\assets"
    # Opt-in preview exercises ShellExecuteW on a synthetic PDF only. Do not
    # run this flag in unattended CI where the default viewer may be absent.
    if($Preview){
        $bridge=Join-Path $fixture 'assets\standalone-bridge.js'
        Add-Content -LiteralPath $bridge @"
bridge.addEventListener("message", ({ data }) => {
    if (data === "projectname|") bridge.postMessage("pdfpreview|1");
    if (typeof data === "string" && (data === "ok|Anteprima PDF aperta." ||
        data.startsWith("error|Anteprima PDF creata localmente;"))) {
        document.title = "Standalone preview QA ready: " + data;
    }
});
"@
    }
    $expectedTitle=if($Preview){'Standalone preview QA ready'}else{'Standalone native QA ready'}
    $h=[IntPtr]::Zero
    $old=$env:NEROMATH_DATA_DIR
    try {
        $env:NEROMATH_DATA_DIR=$data
        $p=Start-Process -FilePath "$fixture\NeroMath.exe" -WorkingDirectory $fixture -WindowStyle Hidden -PassThru
    } finally { $env:NEROMATH_DATA_DIR=$old }
    $h=Wait-Until {
        if($p.HasExited){throw "Standalone fixture exited early ($($p.ExitCode))"}
        $window=[NeroMathStandaloneQAWin]::Find([uint32]$p.Id)
        if($window -ne [IntPtr]::Zero){$window}
    } 'standalone fixture HWND'
    Wait-Until {
        $r=[NeroMathStandaloneQAWin]::FindRenderer($h)
        if($r -ne [IntPtr]::Zero -and [NeroMathStandaloneQAWin]::Text($r).StartsWith($expectedTitle)){$true}
    } 'actual native app-mode bridge and small autosave' | Out-Null
    if($Preview){
        $pdfs=@(Get-ChildItem -LiteralPath "$data\previews" -Filter 'anteprima.pdf' -File -Recurse)
        if($pdfs.Count -ne 1){throw 'Unique local preview PDF not generated.'}
        $pdf=[Text.Encoding]::ASCII.GetString([IO.File]::ReadAllBytes($pdfs[0].FullName))
        if(!$pdf.StartsWith('%PDF-')){throw 'Preview file is not a PDF.'}
        if($pdf -notmatch '/MediaBox\s*\[\s*0\s+0\s+(594|595|596)(?:\.\d+)?\s+(841|842)(?:\.\d+)?\s*\]'){
            throw 'Preview PDF does not have an A4 MediaBox.'
        }
        Write-Host ('Actual native A4 preview PDF verified: ' + $pdfs[0].Length + ' bytes')
        Write-Host ([NeroMathStandaloneQAWin]::Text([NeroMathStandaloneQAWin]::FindRenderer($h)))
    }
    $drafts=@(Get-ChildItem -LiteralPath "$data\drafts" -Filter 'draft-*.nmath' -File)
    if($drafts.Count -ne 1 -or (Get-Content -Raw -LiteralPath $drafts[0].FullName) -notmatch 'Native standalone QA'){
        throw 'Initial synthetic draft not stored by the native host.'
    }
    [NeroMathStandaloneQAWin]::PostMessage($h,0x10,[IntPtr]::Zero,[IntPtr]::Zero) | Out-Null
    if(!$p.WaitForExit(10000)){throw 'Standalone fixture close timed out.'}
    if($p.ExitCode -ne 0){throw "Standalone fixture exit code $($p.ExitCode)"}
    if((Get-Content -Raw -LiteralPath $drafts[0].FullName) -notmatch 'Standalone close flush verified'){
        throw 'Standalone close acknowledgement did not preserve the synthetic draft.'
    }
    Write-Host 'Standalone actual WebView2 host: Notepad++ commands rejected; native draft save and close flush verified.'
} finally {
    # Never close any editor other than the synthetic process started here.
    if($p -and !$p.HasExited){
        if($h -ne [IntPtr]::Zero){[NeroMathStandaloneQAWin]::PostMessage($h,0x10,[IntPtr]::Zero,[IntPtr]::Zero)|Out-Null}
        if(!$p.WaitForExit(8000)){$p.Kill();$p.WaitForExit()}
    }
}
