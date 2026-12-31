# Blood native lifecycle

## Host state

Blood 0.0.28 does not support mutable globals: `blood guide ffi` recommends
`std.hot` for state shared by several C ABI entry points. Notepad++'s
six-entry-point plugin ABI cannot pass a custom caller-owned context.

The host uses a **thread-pinned `std.hot` box** holding a copyable
`HostState`. Its opaque handle is stored in `GWLP_USERDATA` on a
process-owned Win32 message-only `STATIC` window. Lookup matches the
current process ID and checks the handle's type with `try_with_box`
before accepting it. No address is serialized into an inherited
environment variable. Notepad++ calls the UI entry points and WebView2
STA callbacks on the same thread. The state intentionally outlives
asynchronous browser creation/printing callbacks during shutdown.

On browser initialization or teardown, event subscriptions are tracked
and revoked before the controller is closed and the COM references
are released. COM initialization is balanced exactly once and
shutdown is idempotent.

## DLL residency: why pinning is still required

The compiler's Windows native library embedding code registers an
FLS destructor with `FlsAlloc` and binds a token for the foreign thread
with `FlsSetValue`. The destructor points into the loaded DLL. The
documented `blood_thread_leave` API flushes that thread's runtime state;
it does not expose a process-wide library detach or unregistering
contract. Notepad++ does not call Blood runtime-specific hooks.

Source (the exact compiler release used):
[Blood 0.0.28 cdylib embedding](https://github.com/anomalyco/blood/blob/c3b7430d145ebedb7248e0b92a86780d14c8c211/compiler/llvm/ffi/cdylib_embed.blood).

Reproduction: in a separate disposable build, replace
`GET_MODULE_HANDLE_EX_FLAG_PIN` with
`GET_MODULE_HANDLE_EX_FLAG_UNCHANGED_REFCOUNT` in the host initialization;
build the normal DLL and run the native QA executable with its
`dll` argument against that DLL and sibling assets. The harness
performs ABI, dock, Scintilla, isolated autosave, shutdown, and
`FreeLibrary`. It printed the success line, then crashed during teardown
with exception `0xc0000005` and process exit code 101. The pinned DLL
passed the same harness.

Therefore the pin remains a documented compatibility workaround, not
a claim of hot-unload support. Restart Notepad++ to reload NeroMath.
Removing it is gated on an upstream supported detach contract and
successful unload tests with pending WebView2 callbacks, not simply on
calling `Close` on the controller.
