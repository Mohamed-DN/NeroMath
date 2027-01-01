# 1.0 release gates

The target is a trustworthy everyday worksheet editor, not a feature-count score.

## Verified / implemented

- Real text entry around inline and centered equations, Left/Right and Escape, click, paste, explicit clipboard copy/paste with separate formula IDs, and moving existing equations by drag.
- Dedicated editor modules, generated bundle built from locked source rather than committed.
- Independent native recovery slots and bounded UTF-8 messages; native QA writes a draft larger than the former 1 MiB limit, preserves other sessions, and tests invalid-load protection in Edge.
- Native Blood check/lint/unit tests, DLL ABI, actual Notepad++ launch, native WebView2 A4 PDF, browser multipage A4 output, independent scrolling and bilingual UI.
- Portable installer with existing-plugin backup and no elevation or security bypass.

- Shared format validation: 19 malformed input cases preserved the active worksheet; 160 paragraphs with 40 equations and Unicode text survived save/reopen. New worksheet requires explicit discard when dirty.

- Standalone Windows Blood app launches with the actual WebView2 renderer, resizes and shuts down cleanly; standalone adapter hides unavailable host actions and flushes recovery before close.
- VS Code 1.147.0 desktop: isolated extension host opened .nmath, typed around math, used keypad and verified on-disk recovery after close/reopen. Independent four-page A4 browser print from the VS Code export was checked.
- Byte-identical shared editor, CSS and MathLive across all three distributions.

- RC1: actual native PDF preview generated A4; Save/Save As and accepted/rejected Open state unit tests; VS Code bound Save/New and rich v3 previews verified in actual desktop extension host.
- RC1: editable tables with keyboard cell navigation, local bounded images, safe plotted functions and static A4 PDF/Markdown output.
- RC1: offline single HTML tested directly via file:// on Windows Edge and Chrome; rich v3 roundtrip and printable graph/table/image verified. Browser CI matrix tests Ubuntu and macOS Chromium, not every distribution or browser.
- RC1: document identity guard prevents stale dialog responses from replacing new edits; bounded and recovery-friendly autosave.

## Closed for 1.0

Each line names the test that runs at every build. Windows means the GitHub
Windows runner with Edge and WebView2.

| Gate | Evidence |
| --- | --- |
| Open, Save and Save As dialogs | `qa/windows-dialogs.cjs` drives the real `NeroMath.exe`: cancel, accented names, overwrite refused and accepted, a file changed by another program, a damaged file, Markdown and PDF |
| Killed program, crashed editor, two windows at once | Same test. The draft is offered after each |
| Power cut | Files are replaced by a written-through rename and unfinished temporary files are removed. After a restart a reused process ID no longer hides a draft (`qa-native.cmd`). Pulling the plug of a real PC was not tried |
| Damaged files | `qa/damaged-files.cjs`: 3,000 damaged worksheets; each one is refused with the open worksheet intact, or opens as a valid one. Damaged drafts do not hide older good ones |
| Arabic, Hebrew and input methods | `qa/writing-systems.cjs`: typing, composition, arrow keys, lists and tables, on screen and on paper |
| Long documents and A4 | `qa/long-print.cjs`: 250 blocks on 22 pages, each once and in order, the same at any zoom. Equations wider than the paper continue on the next line. The page lines on screen remain an estimate |
| Accessibility | `qa/accessibility.cjs`: automatic WCAG A and AA rules, every control by keyboard |
| COM code | [Review](COM-REVIEW.md) by the project, and `qa/webview2-abi.cjs` against the SDK header |

## Accepted and documented

- **No digital signature.** NeroMath has no budget. The user guides explain the
  Windows warning. SignPath Foundation signs open source programs without
  charge, but asks for one that is already released: its owner can apply after 1.0.
- **The plugin stays in memory until Notepad++ closes.** Unloading a Blood 0.0.28
  DLL crashes its host ([details](BLOOD-LIFECYCLE.md)).
- **No outside audit** of the COM code.
- **Not tried by hand:** a screen reader, a real Arabic keyboard, screens with
  different scales side by side, sessions of many hours, old versions of
  Notepad++ and WebView2.

## Left for the release itself

- The owner's yes to publish 1.0.
- `RELEASE_LABEL`, the changelog title and the download links change to 1.0.0.
- The release workflow adds GitHub's free build provenance, so that anyone can
  check that a file was built from this repository.

Keep all public release claims tied to reproducible evidence.
