# NeroMath standalone (Windows x64)

Run `NeroMath.exe` directly from the extracted portable folder. Keep the
`assets` directory beside the executable. Notepad++ is not required.
The Microsoft Edge WebView2 Runtime is required; the package does not
install it or request elevation. This is an unsigned preview build.

The standalone application uses the same Blood native WebView2 host
and editor frontend as the Notepad++ plugin. It has its own resizable
top-level window, native Open/Save dialogs, editable `.nmath` documents,
Markdown, native A4 PDF export, mathematical keyboard and offline
draft recovery. Insert into Notepad++ / Expand dock / Notepad++ theme
are intentionally unavailable, and native mode rejects those commands.

Recovery uses the shared `%LOCALAPPDATA%\NeroMath\drafts` folder with
per-process session files, while the app uses its separate
`WebView2-Standalone` preference/cache directory. Setting
`NEROMATH_DATA_DIR` to an absolute writable directory isolates the
application data. Normal app close requests a draft flush from the
editor before tearing down WebView2; a three-second fallback prevents
a hung renderer from blocking exit.

Build: `powershell -NoProfile -ExecutionPolicy Bypass -File build-standalone.ps1`
(Blood 0.0.28, Node.js, LLVM and Visual Studio C++ Build Tools; pinned
WebView2 SDK). Use `-SkipPluginBuild` only if the current shared assets
and Blood SDK dependencies have already been built. Distribution is
`dist-standalone/NeroMath`; the GUI executable is compiled in Blood,
and the Windows PE GUI subsystem metadata is set using editbin.exe.
There is no C/C++ application launcher.

Save writes to the current accepted document path (or opens a native dialog
for an unnamed worksheet). Save As always prompts for a destination. An
unexpected external file change triggers an overwrite confirmation. See
[native document identity](NATIVE-DOCUMENTS.md) and the [user guide](USER-GUIDE.md).

Automated checks (after building):

    powershell -NoProfile -File qa/standalone-smoke.ps1
    npm ci --prefix qa
    node qa/standalone-adapter.cjs
    node qa/windows-dialogs.cjs

The default smoke launches only a disposable isolated application, verifies
real WebView2 renderer geometry, clean exit, and a synthetic local-origin
fixture exercising native draft save, rejection of Notepad++-only commands,
and ordered close/autosave. The headless browser test
verifies the app adapter's controls and ordered draft flush.

## Author and warranty

Created and maintained by **Mohamed Abou El Seod**. GPL-3.0-or-later; provided as is, without warranty, with the limitations of liability in GPL sections 15–17 to the extent permitted by applicable law. See the included `NOTICE.md` (or its embedded equivalent in the portable HTML) and license.
