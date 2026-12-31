# NeroMath

**A visual math notebook for your desktop.**

Write explanations, equations and calculations on the same A4 worksheet. Insert a fraction, limit or matrix from the symbol palette, fill in its fields and carry on typing. No need to memorise LaTeX commands.

[Download RC4](https://github.com/Mohamed-DN/NeroMath/releases/tag/v1.0.0-rc.4) · [User guide](docs/USER-GUIDE.md) · [Italiano](docs/README.it.md) · [Build from source](docs/BUILD.md)

> Current release: **1.0.0-rc.4**, a release candidate. NeroMath is free, open source and designed for offline use.

![NeroMath worksheet — earlier editor preview](docs/images/editor.png)

## Download

Choose the edition that fits your workflow. All four use the same editor and editable `.nmath` document format.

| Edition | Platform | Download |
| --- | --- | --- |
| Portable HTML (no installation) | Windows, macOS, Linux | [HTML](https://github.com/Mohamed-DN/NeroMath/releases/download/v1.0.0-rc.4/NeroMath-1.0.0-rc.4-web.html) |
| Standalone app | Windows x64 | [ZIP](https://github.com/Mohamed-DN/NeroMath/releases/download/v1.0.0-rc.4/NeroMath-1.0.0-rc.4-standalone-x64.zip) |
| Notepad++ plugin | Windows x64 | [ZIP](https://github.com/Mohamed-DN/NeroMath/releases/download/v1.0.0-rc.4/NeroMath-1.0.0-rc.4-x64.zip) |
| VS Code extension | Windows, macOS, Linux desktop | [VSIX](https://github.com/Mohamed-DN/NeroMath/releases/download/v1.0.0-rc.4/NeroMath-vscode-1.0.0-rc.4.vsix) |

[SHA-256 checksums](https://github.com/Mohamed-DN/NeroMath/releases/download/v1.0.0-rc.4/NeroMath-1.0.0-rc.4-SHA256SUMS.txt) · [All releases](https://github.com/Mohamed-DN/NeroMath/releases)

**Not sure which one to choose?** Start with the portable HTML. Save it locally and open it in a desktop browser. It works offline and needs no server, account or Node.js runtime.

## Get started

- **Portable HTML:** download the file, then open it in Chrome or Edge (Chromium also tested). Start typing.
- **Standalone:** extract the ZIP, keep `assets` beside `NeroMath.exe`, and launch the executable.
- **Notepad++:** close Notepad++, install the extracted plugin folder, then open **Plugins > NeroMath > Apri editor matematico** (`Ctrl+Alt+M`). See the [installation instructions](docs/USER-GUIDE.md#install).
- **VS Code:** install the VSIX using **Extensions: Install from VSIX...**, then run **NeroMath: Open New Worksheet** from the Command Palette.

The two native Windows editions require Microsoft Edge WebView2 Runtime. They are currently unsigned; verify the downloaded hashes and follow your organisation's security policy.

## Your first worksheet

1. Click the paper and write a title, an exercise or ordinary text.
2. Insert an **Inline formula** (`Ctrl+M`) or **Centered formula** (`Ctrl+Shift+M`). Click a symbol or drag a template into the worksheet.
3. Fill in the mathematical fields. Use **Annotations** to cross out a factor and write the remaining value above or below it.
4. Press **Esc** to return to prose. New A4 pages appear as the document grows; switch **View** to **Continuous** if you prefer a single scroll.
5. Save the editable `.nmath` file, then use **Preview** or **Export PDF** to produce a copy for submission.

VS Code exports printable HTML which you open in a browser to save as PDF. The portable browser edition uses the browser print dialog; both Windows native editions provide WebView2 PDF export.

[Read the complete user guide →](docs/USER-GUIDE.md)

## What you can do

- Type text before, between and after math without breaking the flow. Includes compact inline math, one-click undoable tidying, browser spelling and optional local Italian accent correction.
- Work on separated A4 pages (default) or in a continuous view.
- Use 222 symbol and template entries across nine searchable categories, including fractions, roots, limits, derivatives, integrals, intervals, matrices, vectors and probability. The quick strip keeps ∞, −∞, +∞ and ℝ available in every category.
- Mark algebraic steps by hand: cancellation, residual values, braces, boxed results and implication arrows.
- Insert editable tables, local images and numerical function graphs.
- Use the docked mathematical keypad, white or dark paper, zoom and Italian/English interface.
- Save and reopen the same worksheet across editions, recover local drafts, and export Markdown or printable A4 documents.

![Mathematical keypad — earlier editor preview](docs/images/keyboard.png)

## Documentation

| Guide | Purpose |
| --- | --- |
| [User guide (English)](docs/USER-GUIDE.md) | Installation, editing, symbols, annotations, graphs, saving and printing |
| [Guida utente (Italiano)](docs/USER-GUIDE.it.md) | Complete Italian usage instructions |
| [Standalone](docs/STANDALONE.md) / [Portable HTML](docs/portable-web.md) / [VS Code](vscode-extension/README.md) | Edition-specific details |
| [Build and test](docs/BUILD.md) | Development setup, native build, QA and packaging |
| [Worksheet format](docs/WORKSHEET-FORMAT.md) / [Function plots](docs/FUNCTION-PLOT.md) | Data format and plot syntax |
| [Roadmap](docs/PRODUCT-ROADMAP.md) / [Release gates](docs/RELEASE-GATES.md) | Planned work and remaining stable-release checks |

## How it works

The same ProseMirror/MathLive frontend runs in the offline HTML, the VS Code extension and two native Windows hosts written in [Blood](https://github.com/anomalyco/blood). The native hosts integrate with WebView2; VS Code uses a thin JavaScript extension-host adapter. Formulas use LaTeX internally, but the normal workflow is visual.

Your documents stay local. The offline HTML embeds the editor, fonts and other required resources; no remote math service is used. Recovery storage is edition-specific, so save important worksheets as `.nmath`.

## Release status and contributing

Release builds are validated by the [Windows, Ubuntu and macOS CI matrix](https://github.com/Mohamed-DN/NeroMath/actions/workflows/windows.yml). The Blood executable and Notepad++ plugin are Windows x64 only. Browser/VS Code support does not mean every Linux distribution, browser or desktop configuration has been tested. On-screen A4 breaks are approximate; use the actual print preview before submission. The current Blood runtime requires the plugin DLL to remain loaded until process exit; see [lifecycle evidence](docs/BLOOD-LIFECYCLE.md).

Bug reports and contributions are welcome. Use [Issues](https://github.com/Mohamed-DN/NeroMath/issues) and include the edition, version, OS, steps to reproduce and a small non-sensitive sample if relevant. See [Build and test](docs/BUILD.md) before submitting code.

## Author and license

Created and maintained by **Mohamed Abou El Seod** ([Mohamed-DN](https://github.com/Mohamed-DN)).

NeroMath is licensed under the [GNU General Public License v3.0 or later](LICENSE). The software is provided as is, without warranty, and subject to the limitations of liability in GPL sections 15–17 to the extent permitted by law. See [authorship and warranty](NOTICE.md).

Third-party components retain their own licenses; see [THIRD_PARTY.md](THIRD_PARTY.md) and [licenses/](licenses/).
