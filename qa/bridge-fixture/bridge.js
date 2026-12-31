/* Deliberate synthetic WebView2 fixture, copied beside a disposable DLL only.
 * Tests the actual origin-validated callback and production FIFO, not a bypass.
 * The native harness controls stages by updating its synthetic recovery file. */
const bridge = window.chrome.webview;
const SMALL = '{"version":2,"qa":true}';
const PRIOR = '{"version":2,"prior":true}';
const VERIFIED = '{"version":2,"prior":true,"largeVerified":true}';
const LARGE = '{"version":2,"payload":"' + "x".repeat(1100000) + '"}';
let stage = "insert";
const send = (message) => bridge.postMessage(message);
const poll = () => setTimeout(() => send("restore|1"), 50);
bridge.addEventListener("message", ({ data }) => {
    if (typeof data !== "string") return;
    if (stage === "insert" && data.startsWith("ok|Inserito")) {
        stage = "small";
        send("autosave|" + SMALL);
    } else if (stage === "small" && data === "autosaved|1") {
        stage = "prior";
        send("restore|1");
    } else if (stage === "prior") {
        if (data.startsWith("restore|") && data.endsWith("|" + PRIOR)) {
            stage = "large";
            send("autosave|" + LARGE);
        } else if (data.startsWith("restore|") || data === "norestore|1") poll();
    } else if (stage === "large" && data === "autosaved|1") {
        stage = "verified";
        send("restore|1");
    } else if (stage === "verified") {
        if (data.startsWith("restore|") && data.endsWith("|" + VERIFIED)) {
            stage = "done";
            // Both are queued before either host UI message runs. The clear
            // operation must precede the completion insert (FIFO).
            send("clearautosave|1");
            send("inline|bridge-complete");
        } else if (data.startsWith("restore|") || data === "norestore|1") poll();
    }
});
send("inline|a^2+b^2=c^2");
