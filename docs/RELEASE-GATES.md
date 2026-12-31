# 1.0 release gates

The target is a trustworthy everyday worksheet editor, not a feature-count score.

## Verified / implemented

- Real text entry around inline and centered equations, Left/Right and Escape, click, paste, explicit clipboard copy/paste with separate formula IDs, and moving existing equations by drag.
- Dedicated editor modules, generated bundle built from locked source rather than committed.
- Independent native recovery slots and bounded UTF-8 messages; native QA writes a draft larger than the former 1 MiB limit, preserves other sessions, and tests invalid-load protection in Edge.
- Native Blood check/lint/unit tests, DLL ABI, actual Notepad++ launch, native WebView2 A4 PDF, browser multipage A4 output, independent scrolling and bilingual UI.
- Portable installer with existing-plugin backup and no elevation or security bypass.

- Shared format validation: 19 malformed input cases preserved the active worksheet; 160 paragraphs with 40 equations and Unicode text survived save/reopen. New worksheet requires explicit discard when dirty.

## Remaining before stable 1.0

- Blood runtime: verified FreeLibrary/foreign-thread exit crashes even for a minimal pure Blood DLL and explicit runtime thread-leave. Keep the module pinned until the upstream runtime provides safe unload. The opaque state anchor no longer contains raw process memory addresses.
- Authenticode certificate, signature and release provenance. SHA256 integrity is not a trusted publisher identity.
- Longer sessions, broad Notepad++/WebView2 and Windows/DPI matrix, IME/Arabic input, screen-reader and accessibility manual checks, more extensive malformed-file fuzzing, crash/power-loss and concurrent-session tests.
- Printed pagination versus on-screen A4 guides for very long documents, complex formulas and multiple zoom settings; do not promise exact WYSIWYG pagination.
- Independent audit of remaining COM FFI and memory safety before declaring production-ready. The raw LPARAM bridge has already been replaced with a bounded typed FIFO and tested against forged messages; see NATIVE-BRIDGE.md.

Keep all public release claims tied to reproducible evidence; do not publish stable 1.0 until gates are addressed or explicitly accepted and documented.
