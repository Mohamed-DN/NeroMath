/* VS Code browser-side adapter. The editor bundle is shared unmodified with
 * Notepad++ and standalone hosts; this adapter implements the WebView2-shaped
 * bridge using VS Code's own isolated webview messaging API. */
(() => {
  const api=acquireVsCodeApi();
  let nextId=0;
  const requests=new Map();
  const confirmations=new Map();
  const handlers=[];
  const projectSnapshot=()=>window.NeroMathQA?JSON.stringify(window.NeroMathQA.project()):null;
  const capture=node=>{
    if(node.nodeType===3)return node.nodeValue;
    if(node.nodeType!==1)return "";
    const attrs={};
    for(const attr of node.attributes)attrs[attr.localName]=attr.value;
    return {tag:node.localName,attrs,children:Array.from(node.childNodes,capture)};
  };
  const emit=message=>handlers.forEach(handler=>handler({data:message}));
  const bridge={
    postMessage(payload){
      if(typeof payload!=="string")return;
      const separator=payload.indexOf("|"),kind=payload.slice(0,separator);
      if(kind==="theme"){
        const style=getComputedStyle(document.documentElement);
        emit("theme|"+(style.getPropertyValue("--vscode-editor-background").trim()||"#ffffff")+"|"+
          (style.getPropertyValue("--vscode-editor-foreground").trim()||"#151515"));
        return;
      }
      if(kind==="pdf"||kind==="pdfpreview"){
        const print=document.getElementById("printDocument");
        if(!print)return;
        // The shared editor has already rendered sanitized, printable MathML.
        payload=kind+"|"+JSON.stringify(capture(print));
      }
      const id=++nextId;
      // The shared editor now owns open/save snapshot comparison and busy state.
      // Only a startup load (Explorer open, sent via restore) needs this extra
      // safeguard because that initial file selection predates the webview.
      if(kind==="restore"){
        requests.set(id,{kind,snapshot:projectSnapshot()});
        queueMicrotask(()=>{const request=requests.get(id);if(request&&request.snapshot===null)request.snapshot=projectSnapshot();});
      }
      api.postMessage({id,payload});
    },
    addEventListener(name,handler){
      if(name==="message"&&typeof handler==="function")handlers.push(handler);
    }
  };
  window.chrome=window.chrome||{};
  window.chrome.webview=bridge;
  window.NeroMathHost={
    // VS Code sandboxed webviews deliberately block browser confirm(). Route
    // confirmation to the actual desktop modal API, never auto-approve it.
    confirm(message){
      const id=++nextId;
      return new Promise(resolve=>{
        confirmations.set(id,resolve);
        api.postMessage({id,payload:"confirm|"+String(message)});
      });
    }
  };
  window.addEventListener("message",event=>{
    const data=event.data;
    if(!data||typeof data.message!=="string")return;
    if(confirmations.has(data.id)){
      const resolve=confirmations.get(data.id);confirmations.delete(data.id);
      resolve(data.message==="confirm|yes");return;
    }
    const request=requests.get(data.id);
    requests.delete(data.id);
    let response=data.message;
    if(response==="norestore|1")return; // Data storage is scoped to the VS Code host, not shared localStorage.
    if(request?.kind==="restore"&&request.snapshot!==null&&request.snapshot!==undefined&&
       request.snapshot!==projectSnapshot()&&response.startsWith("load|")){
      bridge.postMessage("loadrejected|1");
      response="error|Modifiche durante l'apertura: salva il foglio e riprova. / Worksheet changed while opening; save and retry.";
    }
    // Never rewrite the standardized save acknowledgement: the shared editor
    // compares its exact saved snapshot, keeps newer edits dirty and re-autosaves.
    emit(response);
  });
  document.addEventListener("DOMContentLoaded",()=>{
    // Native export is not available in a VS Code webview. Clearly label the
    // tested browser-print path instead of implying a direct PDF download.
    const hostLabel=()=>{
      const italian=document.documentElement.lang==="it";
      const pdf=document.querySelector("#pdf .btn-label");
      if(pdf)pdf.textContent=italian?"PDF via browser":"PDF via browser";
      document.getElementById("pdf")?.setAttribute("title",italian?"Esporta HTML per stampa PDF (Ctrl+P)":"Export printable HTML (Ctrl+P)");
      document.getElementById("pdfpreview")?.setAttribute("title",italian?"Anteprima A4 in una scheda VS Code":"A4 preview in a VS Code tab");
      const option=document.querySelector('#theme option[value="notepad"]');
      if(option)option.textContent="VS Code";
    };
    hostLabel();
    document.getElementById("lang")?.addEventListener("change",()=>setTimeout(hostLabel,0));
    // A native Notepad++ resize action makes no sense in a VS Code editor tab.
    const expand=document.getElementById("expand");if(expand)expand.style.display="none";
  });
})();
