# NeroMath

A visual mathematics editor for Notepad++ (Windows x64). Write directly on an A4 sheet, insert mathematical expressions at the cursor with drag and drop, and export a printable PDF. No LaTeX knowledge required.

![NeroMath worksheet](docs/images/editor.png)

## Features

- Continuous rich-text A4 worksheet with inline and centered editable formulas.
- Drag and drop symbols, headings, exercise numbers, horizontal rules, and paragraphs.
- 145 mathematical symbols and templates in eight categories, from basic algebra to integrals, matrices, logic and probability.
- Optional docked mathematical keypad beside the worksheet; on narrow windows it stacks above the paper instead of covering it.
- Bold, italic, underline, lists, undo/redo and white, dark or Notepad++ paper themes.
- Editable .nmath files (v2, with v1 import), Markdown export and native A4 PDF export.
- Local editor resources; no account or online math service required.

![Docked keypad](docs/images/keyboard.png)

## Install

1. Download the Windows x64 ZIP from [Releases](https://github.com/Mohamed-DN/NeroMath/releases).
2. Save your documents and close Notepad++.
3. Extract the archive and copy its NeroMath folder into the Notepad++ plugins directory (typically C:\Program Files\Notepad++\plugins). Keep NeroMath.dll and the assets folder together.
4. Open Notepad++ and select Plugins > NeroMath > Apri editor matematico (Ctrl+Alt+M).

Requires 64-bit Notepad++ and the Microsoft Edge WebView2 Runtime. The interface is currently in Italian. The automatic dock expansion was tested with Notepad++ 8.8.5; other releases may require resizing the panel manually. Portable Notepad++ installations can use the same plugin folder structure.

## Use

Click the paper and start typing. Drag symbols to the desired position, or click a template when the caret is in the text. Fill formula placeholders using the keyboard or the side keypad. Press Escape to return to the text. Save your editable worksheet with Salva before exporting a PDF. The Notepad++ plain-text file is separate; Inserisci nel file writes the Markdown representation explicitly.

## Build and test

Prerequisites: Windows x64, Visual Studio 2022 with the C++ desktop workload and Windows SDK, Node.js, npm, Microsoft Edge and WebView2 Runtime.

Run from the repository root:

    powershell -NoProfile -ExecutionPolicy Bypass -File restore-v05.ps1
    npm ci --prefix qa --ignore-scripts
    node qa/word-smoke.cjs
    cmd /c qa-native.cmd

The build downloads the pinned WebView2 SDK, restores locked npm dependencies and builds the C++ DLL and bundled frontend. Output is dist-v05/NeroMath. No global npm packages are installed. The native PDF harness writes qa/native-print.pdf. The browser test exercises continuous writing, drag/drop at an exact caret, save/load, A4, themes, keypad layout, and remote-request detection.

## Status

Early preview, not production-certified. Native startup and PDF printing were verified locally; broad version compatibility, all symbols, accessibility and long editing sessions still need coverage. Autosave and multipage on-screen pagination are planned. Save editable files frequently. PDF printing can paginate content.

## License

NeroMath source: GPL-3.0-or-later. Third-party components retain their own licenses (see licenses/ and vendor source headers). Notepad++ is an independent project. MathLive and ProseMirror power the editor; Microsoft WebView2 provides the native browser control. See [third-party notices](THIRD_PARTY.md) and [contributing](CONTRIBUTING.md).

[Italian documentation](docs/README.it.md)
