<#
Drives one Windows dialog of one process started by the test, and nothing else.
It is used by qa/windows-dialogs.cjs; it never touches another process.
  -Action fill    write a path in the file dialog and press its main button
  -Action cancel  close the dialog
  -Action yes|no  answer a question
  -Action none    fail if the process shows any dialog
  -Action close   ask the main window to close
Prints the dialog title and, for a file dialog, the name it proposed.
#>
[CmdletBinding()]
param([Parameter(Mandatory)][uint32]$ProcessId,[Parameter(Mandatory)][ValidateSet('fill','cancel','yes','no','none','close')][string]$Action,[string]$Path='')
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
Add-Type @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public static class NeroDialog {
 delegate bool EnumProc(IntPtr h,IntPtr l);
 [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f,IntPtr l);
 [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr h,EnumProc f,IntPtr l);
 [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h,out uint pid);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h,StringBuilder s,int n);
 [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
 [DllImport("user32.dll")] static extern bool IsWindowEnabled(IntPtr h);
 [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
 [DllImport("user32.dll")] static extern int GetDlgCtrlID(IntPtr h);
 [DllImport("user32.dll")] static extern IntPtr GetParent(IntPtr h);
 [DllImport("user32.dll",EntryPoint="SendMessageTimeoutW",CharSet=CharSet.Unicode)] static extern IntPtr ReadText(IntPtr h,uint m,IntPtr w,StringBuilder l,uint f,uint t,out IntPtr r);
 [DllImport("user32.dll",EntryPoint="PostMessageW")] public static extern bool PostMessage(IntPtr h,uint m,IntPtr w,IntPtr l);
 static string Class(IntPtr h){var s=new StringBuilder(256);GetClassName(h,s,256);return s.ToString();}
 static List<IntPtr> Children(IntPtr h){var all=new List<IntPtr>();EnumChildWindows(h,(c,l)=>{all.Add(c);return true;},IntPtr.Zero);return all;}
 // The topmost enabled dialog: a question in front of a file dialog disables it.
 public static IntPtr Dialog(uint pid){IntPtr found=IntPtr.Zero;EnumWindows((h,l)=>{uint p;GetWindowThreadProcessId(h,out p);if(p==pid&&IsWindowVisible(h)&&IsWindowEnabled(h)&&Class(h)=="#32770"){found=h;return false;}return true;},IntPtr.Zero);return found;}
 public static IntPtr MainWindow(uint pid){IntPtr found=IntPtr.Zero;EnumWindows((h,l)=>{uint p;GetWindowThreadProcessId(h,out p);if(p==pid&&Class(h)=="NeroMathStandaloneWindow"){found=h;return false;}return true;},IntPtr.Zero);return found;}
 public static IntPtr NameBox(IntPtr dialog){foreach(var c in Children(dialog))if(Class(c)=="Edit"&&IsWindowVisible(c)&&Class(GetParent(c))=="ComboBox")return c;return IntPtr.Zero;}
 // A task dialog (the overwrite question) has no WM_COMMAND buttons of its own.
 public static bool IsTask(IntPtr dialog){foreach(var c in Children(dialog))if(Class(c)=="DirectUIHWND")return true;return false;}
 public static string Get(IntPtr h){var s=new StringBuilder(2048);IntPtr r;ReadText(h,0x0D,(IntPtr)2048,s,2,3000,out r);return s.ToString();}
 // Type like a person: the dialog does not notice a text that is only set.
 public static void Type(IntPtr h,string text){PostMessage(h,0xB1,IntPtr.Zero,(IntPtr)(-1));foreach(char c in text)PostMessage(h,0x102,(IntPtr)c,(IntPtr)1);}
 public static string Describe(IntPtr dialog){var s=new StringBuilder();foreach(var c in Children(dialog))s.AppendLine(Class(c)+" id="+GetDlgCtrlID(c)+" visible="+IsWindowVisible(c)+" \""+Get(c)+"\"");return s.ToString();}
}
"@
function Wait-Until($check,[string]$label,[int]$seconds=20){
    $watch=[Diagnostics.Stopwatch]::StartNew()
    do { $value=& $check; if($value){return $value}; Start-Sleep -Milliseconds 100 } while($watch.Elapsed.TotalSeconds -lt $seconds)
    throw "Timeout: $label"
}
if($Action -eq 'close'){
    $main=[NeroDialog]::MainWindow($ProcessId)
    if($main -eq [IntPtr]::Zero){throw 'Main window not found.'}
    [NeroDialog]::PostMessage($main,0x10,[IntPtr]::Zero,[IntPtr]::Zero)|Out-Null
    return
}
if($Action -eq 'none'){
    if([NeroDialog]::Dialog($ProcessId) -ne [IntPtr]::Zero){throw 'A dialog is open and none was expected.'}
    return
}
$dialog=Wait-Until { $d=[NeroDialog]::Dialog($ProcessId); if($d -ne [IntPtr]::Zero){$d} } "a dialog for: $Action"
$isQuestion=$Action -in 'yes','no'
try {
    $proposed=''
    if(!$isQuestion){
        $box=Wait-Until { $b=[NeroDialog]::NameBox($dialog); if($b -ne [IntPtr]::Zero){$b} } 'the file name box'
        Start-Sleep -Milliseconds 300
        $proposed=[NeroDialog]::Get($box)
    }
    Write-Output ('title|'+[NeroDialog]::Get($dialog))
    Write-Output ('proposed|'+$proposed)
    if($Action -eq 'fill'){
        [NeroDialog]::Type($box,$Path)
        Wait-Until { [NeroDialog]::Get($box) -ceq $Path } 'the name box to take the path' 8 | Out-Null
        Start-Sleep -Milliseconds 300
        [NeroDialog]::PostMessage($dialog,0x111,[IntPtr]1,[IntPtr]::Zero)|Out-Null
    } elseif($Action -eq 'cancel'){
        [NeroDialog]::PostMessage($dialog,0x111,[IntPtr]2,[IntPtr]::Zero)|Out-Null
    } else {
        $button=if($Action -eq 'yes'){6}else{7}
        if([NeroDialog]::IsTask($dialog)){[NeroDialog]::PostMessage($dialog,0x466,[IntPtr]$button,[IntPtr]::Zero)|Out-Null}
        else{[NeroDialog]::PostMessage($dialog,0x111,[IntPtr]$button,[IntPtr]::Zero)|Out-Null}
    }
    # Answered when it closes, or when a question comes up in front of it.
    Wait-Until { ![NeroDialog]::IsWindow($dialog) -or [NeroDialog]::Dialog($ProcessId) -ne $dialog } 'the dialog to answer' 10 | Out-Null
} catch {
    Write-Output ([NeroDialog]::Describe($dialog))
    throw
}
