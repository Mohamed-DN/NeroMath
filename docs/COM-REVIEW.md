# Review of the WebView2 (COM) code

Blood has no WebView2 library, so NeroMath calls the COM interfaces by slot
number. A wrong slot or interface ID would call the wrong function with
unchecked arguments. This page says what was reviewed for 1.0, by the project
itself. It is not an outside audit.

## Checked by a machine at every build

`qa/webview2-abi.cjs` reads `WebView2.h` of the pinned SDK and compares every
interface ID and every slot used in `blood/src`: 12 interface IDs and 63 calls.
A wrong number stops the build.

## Found and fixed in the review

| Finding | Now |
| --- | --- |
| A navigation whose address could not be read was let through | It is cancelled |
| A missing environment or controller in a completion was used | It is reported and nothing is called |
| A crash of the browser or of the editor page left a dead window | The window starts WebView2 again, three times at most, and offers the draft |
| The rectangle that comes with a change of DPI was trusted as a pointer | It is copied with `ReadProcessMemory`; a forged one is ignored |
| A process ID used again by Windows hid the draft of a dead session | The start time of the process is compared with the draft |

## Rules the code follows

- A handler holds its own reference count; the host releases it once, after the
  call that received it.
- Completions that arrive while the window closes find `closing` set and do
  nothing. The state stays valid until the process ends.
- Strings returned by WebView2 are freed with `CoTaskMemFree`.
- Messages are accepted only from NeroMath's own page, with limits on size and
  number ([native bridge](NATIVE-BRIDGE.md)).

## Accepted for 1.0

- `NeroMath.dll` stays in memory until Notepad++ closes. Unloading any Blood
  0.0.28 DLL can crash its host ([details](BLOOD-LIFECYCLE.md)). To update the
  plugin, close Notepad++.
- No outside audit was made.
