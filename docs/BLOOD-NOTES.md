# What we learned about Blood

The native part of NeroMath is a real program in Blood 0.0.28. These notes are
for whoever thinks of using Blood for another project.

## Good

- Win32 and COM are called directly, without a line of C. The plugin DLL, the
  Windows application and its test program are all Blood.
- `needs { ... }` shows in every signature which functions touch Windows or raw
  memory. In a review this tells where to look.
- Forgotten cases, unused results and use after a move are compile errors, and
  the messages say what to do.
- `check`, `lint` and `test` take seconds and also run on Linux, so most
  mistakes in Windows code are found before Windows is needed.

## Not ready yet

- A DLL cannot be unloaded safely: the host crashes, even with a DLL of five
  lines ([reproduction](BLOOD-LIFECYCLE.md)).
- There are no libraries for Windows or WebView2. Structures, slot numbers and
  reference counts are written by hand, and the compiler cannot check them. We
  had to write our own [check against the SDK header](COM-REVIEW.md).
- There is no mutable global state. Window procedures and COM callbacks keep
  theirs behind a raw handle, the least comfortable code in the project.
- It is a young 0.0.x: pin one version with its checksum, and test again before
  moving to the next.

## Verdict

Good for a small Windows program that is tested well. Wait for its 1.0 before
using it for anything that must run for months or keep other people's data.
