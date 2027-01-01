# Changes

## Unreleased

- After a power cut or a restart the last draft is always offered, and a damaged draft no longer hides an older good one.
- If the editor crashes, the window starts it again and offers the draft.
- Arabic and Hebrew: paragraphs, lists, tables and arrow keys follow the direction of the text, on screen and on paper.
- Printed equations wider than the page continue on the next line instead of being cut.
- Tab leaves the worksheet, so every control can be reached without a mouse. Better contrast with dark paper.
- Windows application: sharp text on high-resolution screens, and a first window that fits the screen.
- The last character of an equation is kept when you save or leave it at once.
- Two windows open together no longer offer each other's draft.
- Real Save and Open dialogs, damaged files, long prints, writing systems and accessibility are tested at every build.
- The user guides explain the Windows warning about an unknown publisher.

## 1.0.0-rc.4 (release candidate)

- Explicit project creator and maintainer attribution, with GPL warranty and liability notice in every distribution.
- Native Windows EXE and DLL now carry project author and version metadata. They remain unsigned; no SmartScreen settings are changed.

## 1.0.0-rc.3 (release candidate)

- Expanded searchable palette to 222 mathematical symbols and templates, with always-visible infinity and real-number shortcuts.
- Compact inline equations without artificial outer margins; empty fields retain a usable click target.
- One-click, undoable worksheet tidying; browser spelling support and optional offline Italian accent correction. Formula contents and code remain unchanged.
- Regression coverage for palette, spacing, correction, formatting and annotation synchronization across the shared editor.

## 1.0.0-rc.2 (release candidate)

- Default separate visual A4 sheets with automatic breaks at editable block boundaries; switch to a continuous worksheet without altering the document. Oversized blocks expand the visual sheet to avoid clipping. PDF print pagination remains authoritative.
- Notebook-style cancellation of a selected term, optional residual value above/below, double strike and other annotations; local MathLive, saved .nmath, Markdown and A4 printing.
- Compact grouped and bilingual ribbon, keyboard-friendly and horizontally scrollable at narrow widths.
- Real-browser regression tests for pagination, ribbon and mathematical annotations.

## 1.0.0-rc.1 (release candidate)

- Document-aware Save / Save As / Open / New; accepted imports bind paths, rejected/stale responses preserve the live worksheet. Native preview creates an actual A4 PDF and opens the default viewer.
- Editable tables, bounded local raster images and editable mathematical graphs; v3 rich format with v1/v2 compatibility. Safe parsing, native/static MathML and raster printing.
- Fourth edition: offline self-contained HTML, no native install, compatible with modern desktop browsers; browser file picker or download fallback and local recovery.
- More accurate approximate page guides, matched print typography, actual print preview, no unsupported exact WYSIWYG claim.
- Automated Windows four-edition QA and macOS/Linux browser matrix; tests of rich projects, concurrent recovery, save/load safety, graph parser and PNG export.
- Release gates remain: issuer-backed signing, Blood runtime hot-unload, broad platform/accessibility and manual native dialogs.

## 0.8.0 (preview)

- New portable standalone Windows x64 GUI application, compiled in Blood with the same editor and native file/PDF/recovery host.
- New desktop VS Code VSIX using the common editor and workspace-scoped draft storage; printable A4 HTML workflow in place of unsupported direct PDF.
- Verified shared editor bundle, stylesheet and MathLive bytes across all three artifacts.
- Bound autosave delay during continuous writing; async confirmation for sandboxed webviews; actual standalone window and VS Code desktop tests.


- Shared worksheet format validation before view replacement: reject malformed, oversized or excessively nested inputs; compatible v1 migration and normalized equation IDs.
- Search symbols across all categories, and New worksheet with an explicit unsaved-change confirmation.
- Adversarial import and long Unicode worksheet QA; shared .nmath specification and 1.0 roadmap.

## 0.7.0 (preview)

- Hardened native WebView2 bridge: bounded typed FIFO replaces raw LPARAM heap pointers; real WebView2 fixture exercises commands and rejects forged Windows message parameters.

- Batch editor counters to animation frames and rebuild A4 guides only when their number or language changes.

- Replaced raw process-environment state anchor with opaque Blood state handle and hardened COM teardown. Documented reproducible upstream runtime unload defect; pin retained for safety.
- Removed redundant initial writing hint; retained useful save/error feedback.
- Added x64-checked portable installer with previous-version backup and no forced elevation.


- Multiple recovery slots per native session, older drafts picker, strict filename validation and active-session protection.
- Increased bounded host messages from 1 MiB to 16 MiB, rejecting truncation.
- Natural left/right and caret navigation around formulas; modular editor sources; generated bundle built on demand.

## 0.6.0

- Hardened draft recovery: invalid imports preserve the previous draft, pending recovery is not overwritten by autosave, and the 1 MiB host limit is measured in UTF-8 bytes.
- Isolated native QA from user autosave storage; per-process temporary write files, explicit autosave failures, and pinned Blood installer source and checksums.


- Rewrote the entire Windows native host (`NeroMath.dll`) and native QA harness (`NativeQaBlood.exe`) in pure Blood (`blood/src/`) with zero C shims: Notepad++ plugin ABI, Win32 docking panel, atomic file I/O, and direct COM vtable WebView2 + `PrintToPdf` integration.
- Added DLL module pinning (`GET_MODULE_HANDLE_EX_FLAG_PIN`) to prevent exit-time crashes when Notepad++ calls `FreeLibrary` during teardown.
- Added automatic draft saving (`%LOCALAPPDATA%\NeroMath\autosave.nmath` + local fallback) and an inline recovery banner.
- Added on-screen multipage A4 break guides and a live page counter.
- Added Italian / English UI switching (`IT` / `EN`) persisted locally.
- Redesigned the interface following unslop/impeccable guidelines: quiet ghost toolbar controls, crisp inline SVG icons, bottom status bar, realistic A4 paper elevation, unified dark mode across chrome and keypad, and structured keypad key groups with `<kbd>` shortcut hints.
- Added keyboard shortcuts (`Ctrl+M`, `Ctrl+Shift+M`, `Ctrl+Shift+K`, `Ctrl+S`, `Ctrl+O`, `Ctrl+P`, `Ctrl+Shift+E`, `Ctrl+Alt+1/2`) and ARIA `tablist` arrow-key navigation.
- Fixed duplicate `data-mathid` collisions via a ProseMirror deduplication plugin and prevented empty inline/block math nodes from emitting stray `$$` in Markdown export.
- Expanded automated QA across Blood unit tests, live `NeroMath.dll` ABI tests, native WebView2 PDF verification, Playwright browser tests, and GitHub Actions CI.

## 0.5.1

- Docked keypad: sheet on the left, keypad on the right, with a stacked narrow-screen layout and independent scrolling.
- Fixed inline-code Markdown serialization.
- Portable MSVC compiler discovery with vswhere.
- Added clean build instructions, public test workflow and third-party notices.

## 0.5.0

- Replaced block inputs with a continuous ProseMirror document.
- Drag and drop at the exact text caret; editable inline/centered MathLive expressions.
- Native A4 PDF output with static math rendering.
