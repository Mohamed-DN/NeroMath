# NeroMath

A visual mathematics editor for Notepad++ (Windows x64), with its native plugin host written in [Blood](https://github.com/anomalyco/blood). Write directly on an A4 sheet, insert editable formulas at the cursor with click, drag and drop, or keyboard shortcuts, and export a printable A4 PDF. No LaTeX knowledge required.

![NeroMath worksheet](docs/images/editor.png)

## Features

- **Native Blood host (`NeroMath.dll`)**: Notepad++ plugin ABI, docking panel, Win32 file dialogs, atomic saves, and WebView2 COM integration written in Blood (`blood/src/`) with zero C shims.
- **Continuous A4 worksheet** with on-screen multipage A4 break guides and live page/formula counters.
- **Autosave & recovery**: edits are saved atomically to `%LOCALAPPDATA%\NeroMath\autosave.nmath` and offered for one-click restore on reopen.
- **145 mathematical symbols and templates** in eight categories, plus a docked mathematical keypad that stacks above the paper on narrow windows.
- **Bilingual interface**: switch between Italian (`IT`) and English (`EN`) without reloading.
- **Unified light, dark, and Notepad++ themes**, with quiet toolbar controls, SVG icons, and a calm bottom status bar.
- **Keyboard shortcuts & accessibility**: `Ctrl+M` (inline formula), `Ctrl+Shift+M` (centered formula), `Ctrl+Shift+K` (keypad), `Ctrl+S` / `Ctrl+O` / `Ctrl+P`, `Ctrl+Shift+E` (exercise), `Esc` to return to text, ARIA `tablist` arrow-key navigation, and live status announcements.
- **Local offline resources**: `.nmath` v2 (with v1 import), clean Markdown export, and native A4 PDF export. Zero remote network requests.

![Docked keypad](docs/images/keyboard.png)

![Dark theme](docs/images/dark.png)

## Install

1. Download the Windows x64 ZIP from [Releases](https://github.com/Mohamed-DN/NeroMath/releases) (or build locally with `build.ps1`).
2. Save your documents and close Notepad++.
3. Copy the `NeroMath` folder into the Notepad++ plugins directory (typically `C:\Program Files\Notepad++\plugins`). Keep `NeroMath.dll` and the `assets` folder together.
4. Open Notepad++ and choose **Plugins > NeroMath > Apri editor matematico** (`Ctrl+Alt+M`).

Requires 64-bit Notepad++ and the Microsoft Edge WebView2 Runtime. Automatic dock expansion is guarded for Notepad++ 8.8.5; on other releases resize the docked panel manually.

## Build and test

Prerequisites: Windows x64, [Blood](https://github.com/anomalyco/blood) (`0.0.28`), LLVM/Clang 16+ (`clang.exe`, `lld-link.exe`), Visual Studio Build Tools 2022 (C++ desktop workload + Windows SDK), Node.js, npm, and Microsoft Edge / WebView2 Runtime.

Run from the repository root:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File build.ps1
npm ci --prefix qa --ignore-scripts
node qa/word-smoke.cjs
cmd /c qa-native.cmd
```

`build.ps1` downloads the pinned WebView2 SDK, bundles the ProseMirror/MathLive frontend, runs `blood check`, `blood lint`, and `blood test`, and builds `dist-v06/NeroMath/NeroMath.dll`.

- `blood test` verifies protocol parsing, Markdown wrapping, theme color formatting, dock geometry, Win64 MSVC ABI struct sizes, path helpers, and COM handler layout.
- `qa-native.cmd` builds `NativeQaBlood.exe` in Blood, loads `NeroMath.dll` dynamically to verify all 6 Notepad++ exports, dock registration, Scintilla insertion, autosave/clear, and clean shutdown, and runs a real WebView2 A4 `PrintToPdf` check (`qa/native-print.pdf`).
- `qa/word-smoke.cjs` tests typing, inline/block math, drag/drop at an exact caret, autosave/recovery, multipage A4 guides, IT/EN switching, keyboard shortcuts, accessibility, themes, keypad layout, deduplication, and zero remote requests.

## Status

For isolated or portable use, set the process-local NEROMATH_DATA_DIR to an absolute writable directory; the native QA harness does this automatically so it cannot overwrite the normal recovery slot. The default autosave is a single shared slot; avoid simultaneous edits in separate Notepad++ instances unless isolated.

Preview build, not production-certified. Blood on Windows is experimental (`0.x`). Native DLL ABI, autosave, WebView2 PDF printing, and all editor QA suites were verified locally on Windows x64.

## License

NeroMath source: GPL-3.0-or-later. Third-party components retain their own licenses (see `licenses/` and `THIRD_PARTY.md`).

[Documentazione in italiano](docs/README.it.md)
