/* Included only by the standalone package's generated index.html.
   Keep the shared editor bundle and DOM intact: the editor's toolbar setup
   expects all controls to exist. Native app-mode guards also reject commands
   that require a Notepad++ host. */
(() => {
    for (const id of ["sheet", "expand"]) {
        const node = document.getElementById(id);
        if (node) {
            node.hidden = true;
            node.style.display = "none";
        }
    }
    const theme = document.getElementById("theme");
    const npp = theme?.querySelector('option[value="notepad"]');
    if (npp) {
        npp.disabled = true;
        npp.hidden = true;
    }
    try {
        if (localStorage.getItem("neromath.theme") === "notepad") {
            localStorage.setItem("neromath.theme", "white");
        }
    } catch { /* local storage can be unavailable */ }

    const bridge = window.chrome?.webview;
    bridge?.addEventListener("message", (event) => {
        if (event.data !== "standaloneclose|request") return;
        event.stopImmediatePropagation?.();
        try {
            // The common editor's synchronous flush queues the current
            // draft before our acknowledgement on the same origin/bridge.
            window.NeroMathQA?.runAutosave();
        } finally {
            bridge.postMessage("standaloneclose|ack");
        }
    });
})();
