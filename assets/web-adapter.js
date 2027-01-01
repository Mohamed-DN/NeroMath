/* Browser-only transport for the shared worksheet editor. No server, network,
   or native plug-in is required. File handles are granted by the browser. */
(() => {
  "use strict";
  const listeners = new Set();
  const draftKey = "neromath.web.recovery.v1";
  const maxBytes = 16 * 1024 * 1024;
  const isItalian = () => document.getElementById("lang")?.value !== "en";
  const t = (it, en) => isItalian() ? it : en;
  let binding = null, name = "NeroMath.nmath", pending = null, busy = false;
  let savedPayload = null, recovery = null;
  let session = String(Date.now()) + "-" + String(Math.floor(Math.random()*1e9));
  const owns = id => id === session;
  const leaseKey=id=>"neromath.web.lease."+id;
  function heartbeat(){try{localStorage.setItem(leaseKey(session),String(Date.now()));}catch{}}
  function activeElsewhere(id){
    if(owns(id))return false;
    try{return Date.now()-Number(localStorage.getItem(leaseKey(id))||0)<120000;}catch{return true;}
  }
  let leaseTimer;
  function activateLease(){heartbeat();if(!leaseTimer)leaseTimer=setInterval(heartbeat,15000);}
  activateLease();
  window.addEventListener("pagehide",()=>{clearInterval(leaseTimer);leaseTimer=null;try{localStorage.removeItem(leaseKey(session));}catch{}});
  window.addEventListener("pageshow",activateLease);
  const emit = data => {
    for (const listener of listeners) listener({data});
  };
  const error = message => emit("error|" + message);
  const ok = message => emit("ok|" + message);
  const cancel = () => emit("cancelled|" + t("Operazione annullata.","Operation cancelled."));
  const updateName = value => {
    name = value||"NeroMath.nmath";
    emit("projectname|" + (value||""));
  };
  function readDrafts() {
    try {
      const records = JSON.parse(localStorage.getItem(draftKey) || "[]");
      if (!Array.isArray(records)) return [];
      return records.filter(r=>r && /^\d+-\d+$/.test(r.id) &&
        typeof r.raw==="string" && Number.isFinite(r.time));
    } catch { return []; }
  }
  function writeDrafts(records) {
    // Limit the number of copies, never silently delete another active draft.
    localStorage.setItem(draftKey, JSON.stringify(records));
  }
  const draftFile = record => "draft-" + record.id + ".nmath";
  function saveRecovery(raw) {
    try {
      const records = readDrafts().filter(r=>!owns(r.id));
      records.push({id: session, time: Date.now(), raw});
      writeDrafts(records);
      emit("autosaved|1");
    } catch {
      error(t("Salvataggio bozza del browser non disponibile. Salva il file .nmath.",
        "Browser draft storage unavailable. Save the .nmath file."));
    }
  }
  function removeDraft(id) {
    try { writeDrafts(readDrafts().filter(r=>r.id!==id)); } catch {}
  }
  function offerDraft(after) {
    const records = readDrafts().filter(r=>!activeElsewhere(r.id)).sort((a,b)=>b.time-a.time);
    const index = after ? records.findIndex(r=>draftFile(r)===after) : -1;
    const record = after && index<0 ? null : records[index+1];
    if (record) {
      recovery = record.id;
      emit("restore|" + draftFile(record) + "|" + record.raw);
      return;
    }
    emit("norestore|1");
  }
  function download(raw, filename, mime) {
    const url = URL.createObjectURL(new Blob([raw],{type:mime}));
    const anchor = Object.assign(document.createElement("a"),{href:url,download:filename});
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    // Give Safari/Firefox time to claim the object URL.
    setTimeout(()=>URL.revokeObjectURL(url), 60_000);
  }
  function filenameOf(value) {
    let candidate = String(value || "NeroMath.nmath").replace(/[\\/:*?"<>|\x00-\x1f]/g,"_").slice(0,200);
    if (!candidate.toLowerCase().endsWith(".nmath")) candidate += ".nmath";
    return candidate;
  }
  const pickerTypes = [{description:"NeroMath",accept:{"application/json":[".nmath",".json"]}}];
  async function pickInput() {
    return await new Promise(resolve => {
      const input = document.createElement("input");
      input.type="file"; input.accept=".nmath,.json,application/json"; input.hidden=true;
      const finish = value => {input.remove();resolve(value);};
      input.addEventListener("change",()=>finish(input.files[0] || null),{once:true});
      input.addEventListener("cancel",()=>finish(null),{once:true});
      document.body.append(input); input.click();
    });
  }
  async function openWorksheet() {
    let handle=null, file=null;
    if (typeof window.showOpenFilePicker==="function") {
      try {
        [handle] = await window.showOpenFilePicker({types:pickerTypes,multiple:false});
        file = await handle.getFile();
      } catch(e) {
        if(e.name==="AbortError"){cancel();return;}
        if(!["SecurityError","NotSupportedError"].includes(e.name)) throw e;
      }
    }
    if(!file) file=await pickInput();
    if(!file){cancel();return;}
    if(file.size>maxBytes)throw new Error(t("File troppo grande (16 MiB).","File too large (16 MiB)."));
    const raw=await file.text();
    pending={handle,name:filenameOf(file.name),accepted:false};
    emit("load|" + raw);
    // Shared editor explicitly acks accepted imports. Older v2 frontend
    // calls clearautosave synchronously only after a successful import.
    if(pending?.accepted) acceptLoad();
    pending=null;
  }
  function acceptLoad() {
    if(!pending)return;
    binding=pending.handle; savedPayload=JSON.stringify(window.NeroMathQA?.project());
    updateName(pending.name);
    pending=null;
  }
  async function saveWorksheet(raw, forcePicker) {
    if(new TextEncoder().encode(raw).length>maxBytes)throw new Error(t("File troppo grande.","File too large."));
    let handle=forcePicker?null:binding;
    if(!handle && typeof window.showSaveFilePicker==="function") {
      try {handle=await window.showSaveFilePicker({suggestedName:name,types:pickerTypes});}
      catch(e) {
        if(e.name==="AbortError"){cancel();return;}
        if(!["SecurityError","NotSupportedError"].includes(e.name))throw e;
      }
    }
    if(handle) {
      const writer=await handle.createWritable();
      try {await writer.write(raw); await writer.close();}
      catch(e){try{await writer.abort();}catch{} throw e;}
      binding=handle;
      updateName(filenameOf(handle.name));
      savedPayload=raw;
      ok("Foglio modificabile salvato.");
      return;
    }
    // Browser downloads cannot report whether the OS finished the write.
    // Keep recovery and the editor's unsaved flag until a confirmed save.
    let target = name;
    if(forcePicker){const chosen=window.prompt(t("Nome del file","Filename"),name);if(chosen===null){cancel();return;}target=filenameOf(chosen);}
    download(raw,filenameOf(target),"application/json");
    emit("downloaded|" + t("Download .nmath avviato. Verifica il file nella cartella Download.",
      ".nmath download started. Check the file in Downloads."));
  }
  async function printWorksheet() {
    window.NeroMathQA?.preparePrint();
    if(document.fonts?.ready) await document.fonts.ready;
    window.print();
  }
  async function dispatch(message) {
    const i=message.indexOf("|");
    if(i<0)return;
    const cmd=message.slice(0,i),payload=message.slice(i+1);
    switch(cmd) {
      case "newproject": binding=null;savedPayload=null;updateName("");return;
      case "loadaccepted": acceptLoad();return;
      case "loadrejected": pending=null;return;
      case "autosave": saveRecovery(payload);return;
      case "clearautosave":
        if(pending) pending.accepted=true;
        removeDraft(session);return;
      case "discarddraft": {
        const match=/^draft-(\d+-\d+)\.nmath$/.exec(payload);
        if(match&&!activeElsewhere(match[1])&&(recovery===match[1]||owns(match[1])))removeDraft(match[1]);
        if(recovery===match?.[1])recovery=null;
        return;
      }
      case "restore": queueMicrotask(()=>offerDraft(payload==="1"?"":payload));return;
      case "pickdraft": offerDraft();return;
      case "theme": emit("theme|#ffffff|#151515");return;
      case "sheet": case "expand": return;
    }
    if(busy){error(t("Operazione già in corso.","Another operation is in progress."));return;}
    busy=true;
    try {
      switch(cmd) {
        case "loadproject": await openWorksheet();break;
        case "saveproject": case "saveas": await saveWorksheet(payload,cmd==="saveas");break;
        case "save": download(payload,name.replace(/\.nmath$/i,".md"),"text/markdown;charset=utf-8");ok(t("Download Markdown avviato.","Markdown download started."));break;
        case "pdf": case "pdfpreview": await printWorksheet();break;
        default: break;
      }
    } catch(e) {
      error(e?.message || String(e));
    } finally {busy=false;}
  }
  window.chrome = window.chrome || {};
  window.chrome.webview = {
    postMessage: value => {void dispatch(String(value));},
    addEventListener: (type,fn) => {if(type==="message")listeners.add(fn);},
    removeEventListener: (type,fn) => {if(type==="message")listeners.delete(fn);}
  };
  window.NeroMathHost = {confirm: async message=>window.confirm(message)};
  const hide = () => {
    for(const id of ["sheet","expand"]) {
      const node=document.getElementById(id);
      if(node){node.hidden=true;node.style.display="none";}
    }
    const option=document.querySelector('#theme option[value="notepad"]');
    if(option){option.disabled=true;option.hidden=true;}
    try {if(localStorage.getItem("neromath.theme")==="notepad")localStorage.setItem("neromath.theme","white");}catch{}
  };
  hide();
  window.addEventListener("beforeunload",event=>{
    window.NeroMathQA?.runAutosave();
    const raw=JSON.stringify(window.NeroMathQA?.project());
    const doc=window.NeroMathQA?.project()?.doc;
    const contains=node=>!!node&&(node.type==="text"?!!node.text?.trim():["math_inline","math_block"].includes(node.type)?!!node.attrs?.latex?.trim():["table","image","graph","horizontal_rule"].includes(node.type)||!!node.content?.some(contains));
    if(!raw||raw===savedPayload||!contains(doc))return;
    event.preventDefault();
    event.returnValue="";
  });
})();


