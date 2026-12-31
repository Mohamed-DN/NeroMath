# Native document identity and PDF preview

Both the Notepad++ DLL and standalone Blood executable use the same host.

- Open reads the user-selected file and keeps its native path pending. Only
  the editor's successful loadaccepted|1 binds it. Rejection, a cancelled
  dialog or a failed read leaves the current document binding unchanged.
- Save writes the bound native path, or prompts for an unnamed sheet. Save As
  always prompts. The binding changes only after the atomic write succeeds.
  The sibling temporary file is created exclusively, flushed, and renamed.
- New (newproject|1) resets the current and pending bindings; recovered
  drafts also send this request and remain independent of original files.
  The frontend receives projectname|basename, never the complete path.
- PDF preview uses WebView2's real A4 PrintToPdf settings. A new exclusive
  directory below the application's local data folder (previews) holds
  anteprima.pdf; completion opens it with the Windows PDF association.
  No website, network service or shell command line is involved. If the
  viewer cannot be opened, the local preview is retained. These preview
  copies remain on disk so an open viewer never loses its backing file;
  the user can remove them when no longer needed. Only one print operation
  is accepted at a time; shutdown suppresses opening a viewer.

Validation: Blood protocol and state-machine tests, native DLL bridge and
A4 PDF QA, standalone GUI/resize/close and actual bridge New-state test.
Use pwsh -File qa/standalone-smoke.ps1 -Preview after a standalone build
to additionally exercise real PDF preview generation with the synthetic
fixture, verify the A4 media box, and report the native viewer launch
result. This optional test opens a synthetic PDF in the default viewer,
so do not enable it in unattended environments.

Native Save/Open dialog selection and path reuse are covered by the pure
state-machine tests but not by automated real UI dialog interaction.
