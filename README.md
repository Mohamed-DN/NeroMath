# NeroMath

A visual offline mathematics worksheet editor. One shared editor, one portable .nmath file format, three editions:

| Edition | Start here | PDF |
|---|---|---|
| **Standalone Windows x64** | Extract the standalone ZIP and double-click NeroMath.exe; no Notepad++ required. Blood native host. | Native WebView2 A4 PDF |
| **Notepad++ plugin (Windows x64)** | Extract the plugin ZIP into the plugins directory or use the included portable installer. | Native WebView2 A4 PDF |
| **VS Code desktop extension** | Install the VSIX with Extensions: Install from VSIX..., then run NeroMath: Open New Worksheet. | Export printable A4 HTML, then print to PDF in a desktop browser |

All three contain the same compiled ProseMirror/MathLive editor, stylesheet, fonts and capabilities for continuous writing, editable inline/centered formulas, drag/drop, math search and draft recovery. Native Windows hosts are written in [Blood](https://github.com/anomalyco/blood); VS Code uses a thin JavaScript extension-host adapter. No LaTeX memorization, account, remote math service or subscription.

Download each artifact and SHA256 manifest from [Releases](https://github.com/Mohamed-DN/NeroMath/releases). See [standalone usage](docs/STANDALONE.md), [VS Code usage](vscode-extension/README.md), [file format](docs/WORKSHEET-FORMAT.md) and [product roadmap](docs/PRODUCT-ROADMAP.md).
![NeroMath worksheet](docs/images/editor.png)

## Features

- **Native Blood hosts (`NeroMath.dll`)**: Notepad++ plugin ABI, docking panel, Win32 file dialogs, atomic saves, and WebView2 COM integration written in Blood (`blood/src/`) with zero C shims.
- **Continuous A4 worksheet** with on-screen multipage A4 break guides and live page/formula counters.
- **Autosave & recovery**: per-session drafts are saved atomically in `%LOCALAPPDATA%\NeroMath\drafts`. Recover the newest inactive session automatically or browse older drafts with the Drafts button. Legacy single-slot files are still readable.
- **145 mathematical symbols and templates** in eight categories, plus a docked mathematical keypad that stacks above the paper on narrow windows.
- **Bilingual interface**: switch between Italian (`IT`) and English (`EN`) without reloading.
- **Unified light, dark, and Notepad++ themes**, with quiet toolbar controls, SVG icons, and a calm bottom status bar.
- **Keyboard shortcuts & accessibility**: `Ctrl+M` (inline formula), `Ctrl+Shift+M` (centered formula), `Ctrl+Shift+K` (keypad), `Ctrl+S` / `Ctrl+O` / `Ctrl+P`, `Ctrl+Shift+E` (exercise), `Esc` to return to text, ARIA `tablist` arrow-key navigation, and live status announcements.
- **Local offline resources**: `.nmath` v2 (with v1 import), clean Markdown export, and native A4 PDF export. The editor requires no remote math service; the browser QA asserts zero remote requests during the tested editing session.

![Docked keypad](docs/images/keyboard.png)

![Dark theme](docs/images/dark.png)

## Install the Notepad++ plugin

1. Download the Windows x64 ZIP from [Releases](https://github.com/Mohamed-DN/NeroMath/releases) (or build locally with `build.ps1`).
2. Save your documents and close Notepad++.
3. Copy the `NeroMath` folder into the Notepad++ plugins directory (typically `C:\Program Files\Notepad++\plugins`). Keep `NeroMath.dll` and the `assets` folder together.
4. Open Notepad++ and choose **Plugins > NeroMath > Apri editor matematico** (`Ctrl+Alt+M`).

**Portable / no administrator:** extract the official x64 Notepad++ portable ZIP to a directory you own, then run the release's Install-NeroMath.ps1 from its extracted NeroMath folder:

    .\Install-NeroMath.ps1 -NotepadPlusPlusDirectory "$HOME\Apps\Notepad++"

The installer validates the target architecture, refuses a running editor, stages the copy and preserves the previous plugin. It does not elevate privileges, disable security settings or install into an unrelated directory. Use -WhatIf to preview. A Program Files installation may require administrator approval.

The DLL is currently unsigned: Windows may warn about an unknown publisher. Verify the SHA-256 from the release, inspect the source or build locally; do not disable SmartScreen, organization policy or antivirus. Authenticode signing requires an appropriate signing certificate and is not included yet.

Requires 64-bit Notepad++ and the Microsoft Edge WebView2 Runtime. Automatic dock expansion is guarded for Notepad++ 8.8.5; on other releases resize the docked panel manually.

## Build and test

Prerequisites: Windows x64, [Blood](https://github.com/anomalyco/blood) (`0.0.28`), LLVM/Clang 16+ (`clang.exe`, `lld-link.exe`), Visual Studio Build Tools 2022 (C++ desktop workload + Windows SDK), Node.js, npm, and Microsoft Edge / WebView2 Runtime.

Run from the repository root:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File build.ps1
npm ci --prefix qa --ignore-scripts
node qa/word-smoke.cjs
node qa/continuous-writing.cjs
node qa/worksheet-validation.cjs
cmd /c qa-native.cmd
.\build-standalone.ps1 -SkipPluginBuild
node qa/standalone-adapter.cjs
.\qa\standalone-smoke.ps1
.\package-vscode.ps1
node vscode-extension/test/print-smoke.cjs
.\package-editions.ps1
```

`build.ps1` downloads the pinned WebView2 SDK, bundles the ProseMirror/MathLive frontend, runs `blood check`, `blood lint`, and `blood test`, and builds `dist-v06/NeroMath/NeroMath.dll`.

- `blood test` verifies protocol parsing, Markdown wrapping, theme color formatting, dock geometry, Win64 MSVC ABI struct sizes, path helpers, and COM handler layout.
- `qa-native.cmd` builds `NativeQaBlood.exe` in Blood, loads `NeroMath.dll` dynamically to verify all 6 Notepad++ exports, dock registration, real WebView2-to-Scintilla messages, forged message rejection, isolated large autosave/clear, and clean shutdown, and runs a real WebView2 A4 `PrintToPdf` check (`qa/native-print.pdf`).
- `qa/word-smoke.cjs` tests typing, inline/block math, drag/drop at an exact caret, autosave/recovery, multipage A4 guides, IT/EN switching, keyboard shortcuts, accessibility, themes, keypad layout, deduplication, and zero remote requests.

To package all tested editions, run `.\package-editions.ps1`. It verifies byte-identical editor bundle, CSS and MathLive across the three deliverables, then generates the plugin ZIP, standalone ZIP, VSIX, and SHA-256 manifest. The single-plugin `package.ps1` remains available. No repository write or automatic release upload is performed.

## Status

For isolated or portable use, set the process-local NEROMATH_DATA_DIR to an absolute writable directory; the native QA harness does this automatically so it cannot overwrite the normal recovery slot. Separate running sessions now use distinct recovery files. Active-session drafts are excluded from automatic recovery. The host enforces a 16 MiB UTF-8 message limit; the frontend bundle is generated during the build and is no longer tracked.

Preview build, not production-certified. Blood on Windows is experimental (`0.x`). Native DLL ABI, separate recovery sessions, WebView2 PDF printing, and editor QA were verified locally on Windows x64. Blood 0.0.28 has a reproducible unload-time runtime crash; the DLL is deliberately pinned until process exit. See [lifecycle evidence](docs/BLOOD-LIFECYCLE.md), [native bridge](docs/NATIVE-BRIDGE.md), and [1.0 release gates](docs/RELEASE-GATES.md).

## License

NeroMath source: GPL-3.0-or-later. Third-party components retain their own licenses (see `licenses/` and `THIRD_PARTY.md`).

[Documentazione in italiano](docs/README.it.md)
