# Build and test NeroMath

For installing and using a packaged release, see the [user guide](USER-GUIDE.md). The following commands are for developers.

## Build and test

Prerequisites: Windows x64, [Blood](https://github.com/anomalyco/blood) (`0.0.28`), LLVM/Clang 16+ (`clang.exe`, `lld-link.exe`), Visual Studio Build Tools 2022 (C++ desktop workload + Windows SDK), Node.js, npm, and Microsoft Edge / WebView2 Runtime.

Run from the repository root:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File build.ps1
node qa/webview2-abi.cjs
npm ci --prefix qa --ignore-scripts
node qa/word-smoke.cjs
node qa/continuous-writing.cjs
node qa/worksheet-validation.cjs
node qa/rich-content.cjs
node --test qa/plot-parser.test.mjs
node qa/plot-render.cjs
node qa/graph-worksheet.cjs
cmd /c qa-native.cmd
.\build-standalone.ps1 -SkipPluginBuild
node qa/standalone-adapter.cjs
.\qa\standalone-smoke.ps1
node qa/windows-dialogs.cjs
.\package-vscode.ps1
node vscode-extension/test/print-smoke.cjs
node package-web.cjs
node qa/web-portable.cjs
node qa/pagination.cjs
node qa/ribbon.cjs
node qa/annotations.cjs
node qa/damaged-files.cjs
node qa/writing-systems.cjs
node qa/long-print.cjs
node qa/accessibility.cjs
.\package-editions.ps1
```

`build.ps1` downloads the pinned WebView2 SDK, bundles the ProseMirror/MathLive frontend, runs `blood check`, `blood lint`, and `blood test`, and builds `dist-v06/NeroMath/NeroMath.dll`.

- `blood test` verifies protocol parsing, Markdown wrapping, theme color formatting, dock geometry, Win64 MSVC ABI struct sizes, path helpers, and COM handler layout.
- `qa-native.cmd` builds `NativeQaBlood.exe` in Blood, loads `NeroMath.dll` dynamically to verify all 6 Notepad++ exports, dock registration, real WebView2-to-Scintilla messages, forged message rejection, isolated large autosave/clear, and clean shutdown, and runs a real WebView2 A4 `PrintToPdf` check (`qa/native-print.pdf`).
- `qa/word-smoke.cjs` tests typing, inline/block math, drag/drop at an exact caret, autosave/recovery, multipage A4 guides, IT/EN switching, keyboard shortcuts, accessibility, themes, keypad layout, deduplication, and zero remote requests.
- `qa/windows-dialogs.cjs` drives the real `NeroMath.exe` and its Windows dialogs. Run it from a normal prompt: WebView2 ignores the debugging port when the program is elevated (the workflow sets a machine policy for its disposable runner).
- The editor tests use Microsoft Edge. Set `NERO_BROWSER=chromium`, or `NERO_CHROMIUM_PATH` to a browser, to use another one.

To package all tested editions, run `.\package-editions.ps1`. It verifies byte-identical editor bundle, CSS and MathLive across the native and VS Code deliverables, and verifies the shared editor embedded in the portable browser HTML, then generates the plugin ZIP, standalone ZIP, VSIX, single HTML, and SHA-256 manifest. The single-plugin `package.ps1` remains available. No repository write or automatic release upload is performed.

## Status

For isolated or portable use, set the process-local NEROMATH_DATA_DIR to an absolute writable directory; the native QA harness does this automatically so it cannot overwrite the normal recovery slot. Separate running sessions now use distinct recovery files. Active-session drafts are excluded from automatic recovery. The host enforces a 16 MiB UTF-8 message limit; the frontend bundle is generated during the build and is no longer tracked.

RC3 is a release candidate, not a production-certified stable version. Windows is the tested native platform; the browser edition was verified offline on Windows Chrome/Edge. Ubuntu and macOS Chromium jobs validate the portable build; see the [CI workflow](https://github.com/Mohamed-DN/NeroMath/actions/workflows/windows.yml). Consult current CI results before claiming additional platforms. VS Code desktop extension is editor-portable; Windows GUI was tested, other desktop OS GUI validation is separate. Blood on Windows is experimental (`0.x`). Native DLL ABI, separate recovery sessions, WebView2 PDF printing, and editor QA were verified locally on Windows x64. Blood 0.0.28 has a reproducible unload-time runtime crash; the DLL is deliberately pinned until process exit. See [lifecycle evidence](BLOOD-LIFECYCLE.md), [native bridge](NATIVE-BRIDGE.md), and [1.0 release gates](RELEASE-GATES.md).


[Back to README](../README.md)
