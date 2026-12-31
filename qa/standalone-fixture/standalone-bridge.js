/* Copied only beside the disposable standalone QA executable. */
const bridge = window.chrome.webview;
const sheet = '{"version":2,"doc":{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Native standalone QA"}]}]}}';
const closingDraft = '{"version":2,"doc":{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Standalone close flush verified"}]}]}}';
let stage = "npp-insert";
bridge.addEventListener("message", ({ data }) => {
    if (typeof data !== "string") return;
    if (data === "standaloneclose|request") {
        bridge.postMessage("autosave|" + closingDraft);
        bridge.postMessage("standaloneclose|ack");
        return;
    }
    const unsupported = data.startsWith("error|Funzione disponibile solo in Notepad++.");
    if (stage === "npp-insert" && unsupported) {
        stage = "npp-expand";
        bridge.postMessage("expand|1");
    } else if (stage === "npp-expand" && unsupported) {
        stage = "autosave";
        bridge.postMessage("autosave|" + sheet);
    } else if (stage === "autosave" && data === "autosaved|1") {
        stage = "new";
        bridge.postMessage("newproject|1");
    } else if (stage === "new" && data === "projectname|") {
        stage = "done";
        document.title = "Standalone native QA ready";
    }
});
bridge.postMessage("sheet|must-not-insert");
