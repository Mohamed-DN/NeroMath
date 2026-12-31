# NeroMath for Visual Studio Code (preview)

NeroMath brings the same visual, offline mathematics worksheet to a VS Code editor tab. Write normal text, insert editable inline or centered math, drag symbols, arrange equations and export using the shared NeroMath editor.

## Install locally

Download the NeroMath .vsix file from [Releases](https://github.com/Mohamed-DN/NeroMath/releases). Choose **Extensions: Install from VSIX...** in the Command Palette, or:

    code --install-extension NeroMath-vscode-1.0.0-rc.4.vsix

Open **NeroMath: Open New Worksheet** or right-click a .nmath file in the Explorer and choose **NeroMath: Open Worksheet**. Use **Apri/Open** for existing .nmath worksheets. Open and Save As use VS Code file dialogs; Save writes to the accepted current worksheet atomically, and asks before overwriting an outside edit. New clears the current file binding; the toolbar Markdown button exports Markdown, and Insert in file offers a target text editor or creates an untitled Markdown document. The interface supports Italian and English.

**Preview** opens a scriptless A4 print view in a separate VS Code tab. **PDF via browser** exports a self-contained printable HTML file containing A4 print CSS and static MathML. Open the saved file in a current desktop browser and choose Print > Save as PDF (A4 paper). Worksheet versions 1, 2 and 3 are accepted; printable tables, images and rasterized graphs retain their content. Only bounded embedded PNG/JPEG/WebP raster data is allowed (no external URLs or SVG). VS Code itself offers no stable WebView2-style native PDF export API; this extension deliberately does not claim direct PDF output.

The extension runs without a server or remote requests. Drafts are stored in the workspace-specific extension storage URI or the global extension storage URI when a folder is not open, with unique recovery files. Drafts from running sessions are not included in the inactive-drafts list. Closing a worksheet retains its last autosaved draft; saving or explicitly discarding clears that draft. Keep original .nmath files for important work.

This is a user-installed desktop preview, not a marketplace-published extension. The native Notepad++ and standalone hosts remain separate deliverables and use the same editor frontend. Remote and browser-only VS Code hosts are not tested.

## Author and warranty

Created and maintained by **Mohamed Abou El Seod**. GPL-3.0-or-later; provided as is, without warranty, with the limitations of liability in GPL sections 15–17 to the extent permitted by applicable law. See the included `NOTICE.md` (or its embedded equivalent in the portable HTML) and license.
