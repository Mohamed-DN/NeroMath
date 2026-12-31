# Native message bridge

The origin-validated WebView2 callback is the sole writer of a
DLL-owned, thread-pinned Blood FIFO. Its capacity is bounded to 32
messages, 32 MiB of queued UTF-8 data, and the protocol's 16 MiB per
message limit. A private Win32 message is merely an empty (zero/zero)
wake-up signal. The window procedure never dereferences an LPARAM
pointer or treats either parameter as an opaque handle; malformed
parameters are ignored. A guard prevents reentrant command dispatch
when a modal file dialog pumps Windows messages. Pending data is
dropped during shutdown.

`qa-native.cmd` creates a disposable DLL and local HTML/JavaScript
fixture beside it. The fixture posts through the real WebView2
`chrome.webview.postMessage` API to the production origin checks,
queue, Win32 wake-up, and Scintilla/file handlers. It tests a forged
nonzero LPARAM and WPARAM, the small draft, an independent recovery
file, a >1 MiB UTF-8 draft byte-for-byte, and an ordered clear followed
by a completion insertion. There is no exported production test
bypass and no modification to the shipped editor assets.
