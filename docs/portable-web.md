# NeroMath Portable (browser edition)

A single, self-contained HTML file. Copy it anywhere, open it in a current
desktop browser and use it offline. Neither Notepad++, VS Code, Node.js, a
web server, a native installation nor an account is needed to **use** it.

- Supports current Windows, macOS and Linux desktop browsers implementing
  the required web APIs (Chrome/Edge, Firefox and Safari). Actual browser
  verification is reported separately below, not inferred from the OS.
- Use Open to read an existing .nmath file; Save/Save As to write it. When
  supported and permitted, the File System Access API writes to a file
  selected by the user. Other browsers use the normal download mechanism
  (no silent overwriting). Verify downloads in your usual downloads folder.
- Export PDF / Preview opens the browser's print preview. Choose
  Save as PDF or the OS PDF printer, A4, with scale 100%, no headers/footers.
  The print stylesheet removes editor controls and uses the white A4 sheet.
- Markdown is a normal file download.
- Drafts are stored locally in the browser, not in external servers.
  Recovery depends on available file-URL storage and browser quota; private
  browsing, moving the HTML file, clearing site data or using another profile
  may make drafts inaccessible. A draft is not a substitute for saving .nmath.
  Multiple draft copies may consume storage quota; save/export important work. Browser draft recovery offers inactive copies (lease-based); it never blindly deletes recovery from another active tab. A download start is not a confirmed disk write, so the draft remains available.
- The portable edition intentionally has no Notepad++ integration, native
  theme inheritance, or native executable. Do not expect browser file-write
  APIs or device permissions to be identical on every OS/browser.

## Build from source

Node.js is needed only to build the release, not to run it:

```sh
npm ci --prefix editor-deps --ignore-scripts --no-audit --no-fund
node -e "require('./editor-deps/node_modules/esbuild').buildSync({entryPoints:['editor-src/editor.js'],bundle:true,format:'iife',nodePaths:[require('path').resolve('editor-deps/node_modules')],outfile:'assets/editor.bundle.js'})"
node package-web.cjs
```

The versioned file is produced in `dist-web/`. An explicit output path can
also be passed to the packager: `node package-web.cjs path/to/editor.html`.
The packager embeds the shared UI, JS, stylesheet, fonts and licenses.
It only adapts MathLive's inline source-URL inference (no local JS URL);
embedded fonts are used without fetching external resources.
All scripts are authorized by exact SHA-256 CSP hashes; networking, frames,
workers and audio are disabled. The editor runs without external data.

## Verification

```sh
npm ci --prefix qa --ignore-scripts --no-audit --no-fund
node qa/web-portable.cjs dist-web/NeroMath-web-<version>.html
```

This real Edge test runs the HTML directly using file:// (no local server),
opens/edits a worksheet including MathLive, verifies formula fonts load,
downloads project JSON and reopens it via the file chooser, and emits a
PDF using the actual browser print implementation. It also checks for
unexpected network/resource requests and console errors. The test uses
the download/file-input fallback deliberately. FSA, Firefox, Safari and
OS-specific print dialogs require separately reported verification.

## Author and warranty

Created and maintained by **Mohamed Abou El Seod**. GPL-3.0-or-later; provided as is, without warranty, with the limitations of liability in GPL sections 15–17 to the extent permitted by applicable law. See the included `NOTICE.md` (or its embedded equivalent in the portable HTML) and license.
