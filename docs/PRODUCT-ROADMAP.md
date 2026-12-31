# Product direction: towards 1.0

One shared math worksheet engine, shared .nmath v1/v2/v3 compatibility and identical symbol catalog, not separate editors that diverge.

| Priority | Feature | Why it matters |
|---|---|---|
| P0 | Trustworthy file lifecycle: New, Open, Save, Save As, unsaved close warning, recovery, corrupted-file protection | No lost homework |
| P0 | Continuous writing, drag/drop, clipboard, keyboard navigation, consistent formatting across hosts | The original Word-like experience |
| P0 | Printed A4 pagination and a real PDF preview for long documents | Submission-ready output |
| P0 | Standalone Windows Blood app, Notepad++ plugin, VS Code extension and offline browser HTML | Same worksheet everywhere |
| P0 | Release integrity, repeatable native/editor/host tests, compatibility matrix, upstream Blood unload issue and signing | Honest supported platform and installation claims |
| P1 | Tables, editable function plots, geometry diagrams, image import from local files, math templates | Mathematics II and algorithms exercises |
| P1 | Document outline, page numbers, headers/footers, selectable A4 margins and fonts | Longer academic documents |
| P1 | Search/replace across text, equation discovery, accessible keyboard and IME/RTL editing | More efficient editing and localization |
| P2 | Offline web edition or Linux/macOS desktop hosts, optional local CAS integration with explicit user control | Expand reach without coupling document data to a service |

No external AI, telemetry, network calls or automatic uploads are needed to author a worksheet. A 1.0 release is earned when its advertised workflows are verified in the supported editions, not by adding endless features. See RELEASE-GATES.md for engineering tests and blockers.
