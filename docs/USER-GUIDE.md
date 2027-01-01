# NeroMath user guide

[Back to README](../README.md) · [Italiano](USER-GUIDE.it.md)

This guide covers release 1.0.0. The four editions share one worksheet editor. The title bar, document tools and symbol palette work in the same way; opening, saving and printing depend on the host.

## Install

### Portable browser edition (Windows, macOS, Linux)

1. [Download the HTML file](https://github.com/Mohamed-DN/NeroMath/releases/download/v1.0.0/NeroMath-1.0.0-web.html) and save it to a folder on your computer.
2. Open it in Chrome or Edge, or another compatible desktop browser. You do not need an internet connection after downloading it.
3. Keep the HTML file in a consistent location if you want to recover browser drafts later.

### Standalone (Windows x64)

1. [Download the standalone ZIP](https://github.com/Mohamed-DN/NeroMath/releases/download/v1.0.0/NeroMath-1.0.0-standalone-x64.zip) and extract it to a folder you own.
2. Keep the `assets` directory next to `NeroMath.exe`.
3. Double-click `NeroMath.exe`. No Notepad++ installation is required.

The Microsoft Edge WebView2 Runtime must be installed. See [standalone details](STANDALONE.md).

### Notepad++ plugin (Windows x64)

1. [Download the plugin ZIP](https://github.com/Mohamed-DN/NeroMath/releases/download/v1.0.0/NeroMath-1.0.0-x64.zip) and extract it.
2. Save your open files and close every Notepad++ instance.
3. Copy the extracted **NeroMath** folder into Notepad++'s `plugins` directory. A typical installation looks like:

       C:\Program Files\Notepad++\plugins\NeroMath\NeroMath.dll
       C:\Program Files\Notepad++\plugins\NeroMath\assets\

4. Reopen Notepad++ and select **Plugins > NeroMath > Apri editor matematico** or press `Ctrl+Alt+M`.
5. If the panel is too small, use **Expand** or resize the dock manually. Automatic expansion is guarded for Notepad++ 8.8.5.

For a no-admin install, extract a 64-bit portable Notepad++ distribution to a writable folder and run the supplied installer from the extracted NeroMath folder in PowerShell:

    .\Install-NeroMath.ps1 -NotepadPlusPlusDirectory "$HOME\Apps\Notepad++" -WhatIf

Check the target, replace the example directory with your actual Notepad++ folder, then repeat without `-WhatIf`. The installer preserves a backup of the existing plugin and does not request elevation. It requires Notepad++ to be closed. An installation under Program Files may require administrator approval.

### VS Code desktop (Windows, macOS, Linux)

1. [Download the VSIX](https://github.com/Mohamed-DN/NeroMath/releases/download/v1.0.0/NeroMath-vscode-1.0.0.vsix).
2. In VS Code (1.90 or later per the extension manifest), open the Command Palette and select **Extensions: Install from VSIX...**. Choose the file. Alternatively, with the `code` CLI installed:

       code --install-extension NeroMath-vscode-1.0.0.vsix

3. Run **NeroMath: Open New Worksheet** from the Command Palette.
4. To open a saved document, right-click a `.nmath` file in the Explorer and select **NeroMath: Open Worksheet**, or choose **Open** in NeroMath.

The extension is installed locally from the VSIX, not from the Marketplace. Remote and browser-only VS Code hosts are not tested.

### Verify downloads

Compare the SHA-256 of your downloaded file to the corresponding line in the [release checksum manifest](https://github.com/Mohamed-DN/NeroMath/releases/download/v1.0.0/NeroMath-1.0.0-SHA256SUMS.txt). For example, from PowerShell in your download directory:

    Get-FileHash .\NeroMath-1.0.0-x64.zip -Algorithm SHA256

With the GitHub command line you can also check that the file was built from this repository: `gh attestation verify FILE --repo Mohamed-DN/NeroMath`.

#### Windows says the publisher is unknown

The Windows application and the plugin have no digital signature, because NeroMath is free and a signature usually costs money. The first time you start `NeroMath.exe`, Windows may show **Windows protected your PC**.

1. Download only from the [official page](https://github.com/Mohamed-DN/NeroMath/releases) and compare the checksum as above. It tells you that the file is intact, not who made it.
2. If it matches, choose **More info**, then **Run anyway**.

Do not turn off your antivirus or SmartScreen. If a school or company manages the computer and the button is missing, use the HTML edition: it opens in the browser and shows no warning.

## The workspace

| Area | How to use it |
| --- | --- |
| Document | New, Open, Save, Save As, Drafts |
| Export | Preview, PDF and Markdown |
| History & Text | Undo/redo, bold, italic, underline and lists |
| Structure | Title, Exercise, Line and Paragraph |
| Equations | Inline or centered math |
| Insert | Table, Image, Graph |
| Symbol strip | Nine math categories and bilingual symbol search |
| Keypad | Docked mathematical keypad, beside the sheet in wide windows |
| View options | A4 pages / Continuous, paper colour, zoom, IT/EN |

Native host integration tools are shown only where applicable.

## Write your first exercise

1. Click the blank sheet. Choose **Title** and type `Differentiation`.
2. Press Enter to continue. Add an **Exercise** heading from the Structure group.
3. Write `Consider the function`, followed by a space. Press Ctrl+M and type `f(x)=x^2+3x` inside the inline math field.
4. Press Esc to return to regular text. Use the arrow keys to position the caret after the formula if necessary and finish the sentence.
5. On a new paragraph, choose **Centered formula**. Use the Analysis palette's derivative template, fill in its fields and write `f'(x)=2x+3`.
6. Add a line of ordinary text explaining the result. The editor formats the math visually; you supply the calculation.

Click a template to insert it at the caret, or drag it to the desired writing position. Click an existing formula to change it. Use the keyboard or click into placeholders to fill numerators, denominators, exponents and other fields. Titles, exercise headings, separator lines and paragraphs are also draggable.

## Writing and tidying

**Tidy** normalizes redundant horizontal whitespace, spacing around punctuation, and explicit answer/solution labels; it is one undoable edit. It does not evaluate formulas or rewrite sentences, code spans, or math atoms.

**Spelling** toggles the host browser's normal spelling checker for prose (dictionary and context-menu availability depend on the host). **Autocorrect** is optional and local: in Italian mode it corrects a small fixed list of unambiguous accent errors when typing a space, such as `perche` → `perché`. It does not correct ambiguous words, inspect formulas, or send content to an AI service. Preferences are stored locally. In-line formula widgets now fit their actual contents; blank fields retain a usable target.

## Symbols and mathematical annotations

The quick-symbol strip keeps ∞, −∞, +∞ and ℝ visible even when another category is selected. To write the domain of a polynomial, insert an inline formula, type D(f)= and click ℝ. To write an interval, search for “interval” or use Geometry & Vectors, which includes open, closed, half-open and unbounded intervals.

Search by name (for instance, "definite integral" / "integrale definito") or select a category: Basic, Annotations, Calculus, Functions, Sets & Logic, Matrices, Greek, Probability, Geometry & Vectors (labels follow the selected language).

To simplify a fraction on paper, for example 18/12 = 3/2:

1. Insert the fraction from the Basic palette and fill in 18 and 12.
2. Open **Annotations**, then select 18 inside the formula.
3. Choose **Cancel and write remaining value above** and enter 3 in the new field.
4. Select 12 and repeat, entering 2.
5. Write the simplified fraction on the next step.

Use **Cancel selected factor** for a plain strike, **Double cancellation** for crossed lines, or the brace templates for explanatory notes. Use **Box result** to highlight the final answer. These are manual notation tools: NeroMath does not automatically simplify or validate algebra.

## A4 pages and themes

**A4 Pages** is the default view. As you create paragraphs and other blocks, the editor inserts visual page separations. **Continuous** removes the gaps without changing the saved document. Choose white or dark paper (Notepad++ theme inheritance is available in the plugin) and adjust zoom or language in the title bar.

On-screen breaks are approximate and occur between top-level blocks. A particularly tall paragraph, table or expression can grow beyond a page rather than be clipped. Check the actual A4 print preview, especially before submission.

## Tables, images and graphs

- **Table:** choose Table, click cells to edit them and use the context toolbar to add/remove rows or columns. Tab moves through cells.
- **Image:** choose a local PNG, JPEG or WebP. Add an alternative description when appropriate. Large images are resampled and documents have size limits.
- **Graph:** choose Graph, enter `x^2-4` or `sin(x)`, set the x/y ranges and select Preview graph, then Insert. Click the placed graph and use **Edit graph** to change it. Use explicit multiplication (`2*x`); trigonometric angles are in radians. Plots are numerical approximations, not a proof of the domain or continuity of a function. See [supported expressions](FUNCTION-PLOT.md).

## Save, recover and share

- **Save / Save As:** save your work as `.nmath`, the editable format common to all editions. Keep the original file if you will edit it later.
- **Open:** reopen a saved worksheet without converting it to text.
- **Drafts:** the editor keeps local recovery copies. Use the draft picker or the recovery banner after an interrupted session. Drafts are not backups; save important work explicitly.
- **Markdown:** export text and formula notation for other editors. It is not a lossless editable NeroMath file.
- **Insert into file:** in the Notepad++ or VS Code edition, send the worksheet as text/Markdown to the host editor.

The portable browser edition may use a file picker, or download a new copy if direct file access is unavailable. Check the output file. Clearing browser data, changing profiles or moving the HTML file can make drafts unavailable. Native Windows drafts live under `%LOCALAPPDATA%\NeroMath\drafts` by default; VS Code uses extension storage. The recovery stores are not shared across all editions.

## Export PDF

| Edition | Steps |
| --- | --- |
| Windows standalone / Notepad++ | Click **Preview**, then **Export PDF**; choose the destination |
| Portable HTML | Use **Export PDF / Preview** to open the print dialog, then choose **Save as PDF** |
| VS Code | Click **PDF via browser** to save printable HTML, open it in a desktop browser and print to PDF |

For browser printing select A4, scale 100%, and disable browser headers/footers. Inspect the final PDF for page breaks, formulas and images. Keep a separate editable `.nmath` file.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| Ctrl+N | New worksheet |
| Ctrl+O | Open |
| Ctrl+S | Save |
| Ctrl+Shift+S | Save As |
| Ctrl+P | PDF/print action for this edition |
| Ctrl+M | Inline formula |
| Ctrl+Shift+M | Centered formula |
| Ctrl+Shift+K | Toggle mathematical keypad |
| Ctrl+Shift+E | Exercise heading |
| Ctrl+Alt+1 | Title |
| Ctrl+B / I / U | Bold / italic / underline |
| Ctrl+Z / Y | Undo / redo |
| Esc | Return from math editing to text |

These are editor shortcuts; a browser or host application may intercept some combinations. Use the toolbar if a shortcut is unavailable.

## Troubleshooting

| Problem | What to check |
| --- | --- |
| Plugin does not appear | Notepad++ x64; correct plugins folder nesting; DLL and assets together; WebView2 Runtime |
| Panel is narrow | Resize the dock or click Expand |
| Windows warns about the publisher | See [Windows says the publisher is unknown](#windows-says-the-publisher-is-unknown) |
| Portable document seems lost | Check Downloads or the Save dialog destination; open the same HTML in the same browser profile for recovery |
| PDF looks different from the sheet | Use A4 print preview, adjust long blocks and disable browser headers |
| Formula seems stuck | Press Esc, click or use an arrow key after the formula to return to text |

For a reproducible bug, [open an issue](https://github.com/Mohamed-DN/NeroMath/issues) with your edition, version and operating system. Never include private worksheets or credentials.

[Back to README](../README.md)
