import {graphSpec,graphRaster,MAX_GRAPHS} from "./graph.js";
import {validatePlot} from "./plot.js";
import {decodeWorksheet} from "./worksheet.js";
import {serializeMarkdown,renderPrintDocument} from "./export.js";
import {groups} from "./palette.js";
import {polishWorksheet,correctTypedSpace} from "./polish.js";
import {MathView} from "./math-view.js";
import {isRtl,withDirection} from "./direction.js";
import {mime,moveMime,parseTool} from "./transfer.js";
import {Schema} from "prosemirror-model";
import {EditorState,Plugin,Selection,TextSelection} from "prosemirror-state";
import {EditorView} from "prosemirror-view";
import {schema as basic} from "prosemirror-schema-basic";
import {addListNodes,wrapInList,splitListItem,liftListItem,sinkListItem} from "prosemirror-schema-list";
import {baseKeymap,toggleMark,setBlockType,chainCommands} from "prosemirror-commands";
import {keymap} from "prosemirror-keymap";
import {history,undo,redo} from "prosemirror-history";
import {tableEditing,isInTable,goToNextCell,addRowAfter,addColumnAfter,deleteRow,deleteColumn,deleteTable} from "prosemirror-tables";
import {imageSpec,localImage,MAX_IMAGE_COUNT} from "./image.js";
import {tableInsert,boundedTableCommand,safeTableNodes,checkPastedTables,checkTableLayout} from "./tables.js";

const i18n={
  it:{
    loadproject:"Apri",saveproject:"Salva",save:"Markdown",pdf:"Esporta PDF",sheet:"Inserisci nel file",
    undo:"Annulla",redo:"Ripristina",expand:"Espandi",
    lblTheme:"Carta",lblZoom:"Zoom",lblLang:"Lingua",
    themeWhite:"Bianca",themeDark:"Scura",themeNpp:"Notepad++",
    bold:"Grassetto",italic:"Corsivo",underline:"Sottolineato",bullets:"• Elenco",numbers:"1. Elenco",
    bulletsTitle:"Elenco puntato",numbersTitle:"Elenco numerato",
    title:"Titolo",exercise:"Esercizio",line:"Linea",paragraph:"Paragrafo",
    mathinline:"Formula in linea",mathblock:"Formula centrata",keyboard:"Tastiera",
    keyheadTitle:"Tastiera matematica",closekeys:"Chiudi tastiera",
    keyhintParts:["Seleziona una formula o inserisci un simbolo. ",["Ctrl+M"]," formula · ",["Ctrl+Shift+M"]," centrata · ",["Esc"]," esci."],
    ready:"",
    recoveryText:"Trovata una bozza salvata automaticamente.",
    recoveryRestore:"Ripristina",recoveryDiscard:"Scarta",
    draftSaved:"Bozza salvata",draftRestored:"Bozza ripristinata.",draftDiscarded:"Bozza eliminata.",
    formulas:n=>n+" formule",pages:n=>n+" pag.",pageBreak:n=>"Pagina "+n,
    headingDefault:"Titolo",exercisePrefix:"Esercizio ",
    mathAria:"Formula matematica",dragGrip:"Trascina formula",
    dropFileErr:"Trascina un elemento della barra, non un file.",
    moved:"Formula spostata.",incompleteErr:"Completa la formula prima di esportare.",
    invalidFmt:"Formato progetto non valido.",invalidFormula:"Formula non valida.",tooLarge:"Foglio troppo grande.",
    opened:"Foglio aperto.",needNpp:"Apri NeroMath in una versione supportata.",
    confirmOpen:"Aprire un altro foglio? Salva prima le modifiche.",emptySheet:"Il foglio è vuoto.",
    startErr:"Errore di avvio: ",
    keyLeft:"Sposta a sinistra",keyRight:"Sposta a destra",keyBack:"Cancella",keyEnter:"Torna al testo",
    tabs:{"Base":"Base","Annotazioni":"Annotazioni","Analisi":"Analisi","Funzioni":"Funzioni","Insiemi e logica":"Insiemi e logica","Matrici e sistemi":"Matrici e sistemi","Greco":"Greco","Probabilità":"Probabilità","Geometria e vettori":"Geometria e vettori"},
    keyGroups:{"123":"123","Base":"Base","Probabilità":"Probabilità","Geometria":"Geometria","Annotazioni":"Annotazioni","Analisi":"Analisi","Funzioni":"Funzioni","Simboli":"Simboli","Greco":"Greco","Matrici":"Matrici"},
    hostMap:{}
  },
  en:{
    loadproject:"Open",saveproject:"Save",save:"Markdown",pdf:"Export PDF",sheet:"Insert in file",
    undo:"Undo",redo:"Redo",expand:"Expand",
    lblTheme:"Paper",lblZoom:"Zoom",lblLang:"Lang",
    themeWhite:"White",themeDark:"Dark",themeNpp:"Notepad++",
    bold:"Bold",italic:"Italic",underline:"Underline",bullets:"• List",numbers:"1. List",
    bulletsTitle:"Bulleted list",numbersTitle:"Numbered list",
    title:"Heading",exercise:"Exercise",line:"Rule",paragraph:"Paragraph",
    mathinline:"Inline formula",mathblock:"Centered formula",keyboard:"Keypad",
    keyheadTitle:"Math keypad",closekeys:"Close keypad",
    keyhintParts:["Select a formula or insert a symbol. ",["Ctrl+M"]," inline · ",["Ctrl+Shift+M"]," block · ",["Esc"]," exit."],
    ready:"",
    recoveryText:"An autosaved draft was found.",
    recoveryRestore:"Restore",recoveryDiscard:"Discard",
    draftSaved:"Draft saved",draftRestored:"Draft restored.",draftDiscarded:"Draft discarded.",
    formulas:n=>n+(n===1?" formula":" formulas"),pages:n=>n+(n===1?" pg.":" pgs."),pageBreak:n=>"Page "+n,
    headingDefault:"Heading",exercisePrefix:"Exercise ",
    mathAria:"Math formula",dragGrip:"Drag formula",
    dropFileErr:"Drag an element from the toolbar, not a file.",
    moved:"Formula moved.",incompleteErr:"Complete the formula before exporting.",
    invalidFmt:"Invalid project format.",invalidFormula:"Invalid formula.",tooLarge:"Worksheet too large.",
    opened:"Worksheet opened.",needNpp:"Open NeroMath in a supported edition.",
    confirmOpen:"Open another worksheet? Save your changes first.",emptySheet:"The worksheet is empty.",
    startErr:"Startup error: ",
    keyLeft:"Move left",keyRight:"Move right",keyBack:"Delete",keyEnter:"Return to text",
    tabs:{"Base":"Basic","Annotazioni":"Annotations","Analisi":"Calculus","Funzioni":"Functions","Insiemi e logica":"Sets & Logic","Matrici e sistemi":"Matrices","Greco":"Greek","Probabilità":"Probability","Geometria e vettori":"Geometry & Vectors"},
    keyGroups:{"123":"123","Base":"Basic","Probabilità":"Probability","Geometria":"Geometry","Annotazioni":"Annotations","Analisi":"Calculus","Funzioni":"Functions","Simboli":"Symbols","Greco":"Greek","Matrici":"Matrices"},
    hostMap:{
      "Foglio modificabile salvato.":"Editable worksheet saved.",
      "Salvataggio annullato.":"Save cancelled.",
      "Salvataggio non riuscito.":"Save failed.",
      "Apertura annullata.":"Open cancelled.",
      "File non valido, non UTF-8 o troppo grande.":"Invalid, non-UTF-8 or oversized file.",
      "Foglio Markdown salvato.":"Markdown file saved.",
      "PDF esportato.":"PDF exported.",
      "Esportazione annullata.":"Export cancelled.",
      "Esportazione PDF non riuscita.":"PDF export failed.",
      "Foglio espanso.":"Panel expanded.",
      "Trascina verso l'alto il divisore del pannello.":"Drag the panel splitter upward.",
      "Inserito nel documento. Ctrl+Z per annullare.":"Inserted into document. Press Ctrl+Z to undo.",
      "Documento non modificabile.":"Document is read-only.",
      "Autosalvataggio non riuscito.":"Autosave failed."
    }
  }
};

const STORAGE_DRAFT="neromath.autosave.v2",STORAGE_LANG="neromath.lang",STORAGE_THEME="neromath.theme",STORAGE_ZOOM="neromath.zoom";
const A4_HEIGHT_PX=297*96/25.4, MAX_HOST_BYTES=16777216;

const mathSpec=inline=>({
  inline,group:inline?"inline":"block",atom:true,selectable:true,draggable:true,
  attrs:{latex:{default:""},id:{default:""}},
  toDOM(node){return [inline?"span":"div",{dir:"ltr","data-neromath":inline?"inline":"block","data-latex":node.attrs.latex,"data-mathid":node.attrs.id},node.attrs.latex];},
  parseDOM:[{tag:(inline?"span":"div")+"[data-neromath='"+(inline?"inline":"block")+"']",getAttrs:el=>({latex:String(el.getAttribute("data-latex")||"").slice(0,16000),id:uid()})}]
});
let nodes=addListNodes(basic.spec.nodes.remove("image"),"paragraph block*","block").addBefore("text","math_inline",mathSpec(true)).append({math_block:mathSpec(false),image:imageSpec,graph:graphSpec}).append(safeTableNodes());
let marks=basic.spec.marks.remove("link").append({underline:{parseDOM:[{tag:"u"}],toDOM(){return ["u",0];}}});
nodes=withDirection(nodes);
const schema=new Schema({nodes,marks});

let documentName="",pendingSave=null,pendingOpen=null;
let view,activeMath=null,dirty=false,seq=0,category="Base",activeKeyGroup="123",lang="it",autosaveTimer=null,autosaveMaxTimer=null,pendingDraft=null,pendingDraftName="",recoveredDraftName="";
const feedback=document.getElementById("feedback"),counter=document.getElementById("count"),pagesEl=document.getElementById("pages"),autosaveEl=document.getElementById("autosave-state"),pageGuides=document.getElementById("page-guides");
const recoveryBanner=document.getElementById("recovery-banner"),recoveryText=document.getElementById("recovery-text");
const T=()=>i18n[lang]||i18n.it;
const report=(message,type="")=>{feedback.textContent=message;feedback.className=type;};
function updateDocumentName(){
  const el=document.getElementById("document-name");if(!el)return;
  const name=documentName||(lang==="it"?"Senza titolo":"Untitled");
  el.textContent=name;el.title=name;el.dataset.dirty=String(dirty);
}
function setDocumentName(value){
  documentName=String(value||"").split(/[\\/]/).pop().replace(/[\u0000-\u001f\u007f]/g,"").slice(0,160);
  updateDocumentName();
}
function uid(){return "eq-"+Date.now().toString(36)+"-"+(++seq);}
function safeLatex(s){return typeof s==="string"&&s.length<=16000?s:"";}
function storageGet(k){try{return localStorage.getItem(k);}catch{return null;}}
function storageSet(k,v){try{localStorage.setItem(k,v);}catch{}}
function storageDel(k){try{localStorage.removeItem(k);}catch{}}

function hasContent(doc){
  if(!doc)return false;
  let found=false;
  doc.descendants(n=>{
    if(found)return false;
    if(n.isText&&n.text.trim())found=true;
    else if(n.type.name.startsWith("math_")&&n.attrs.latex.trim())found=true;
    else if(["horizontal_rule","table","image","graph"].includes(n.type.name))found=true;
  });
  return found;
}

let metricFrame=0,pageMode="paged",pageStyle=null;
const STORAGE_PAGE_MODE="neromath.page-mode";
const STORAGE_SPELL="neromath.spellcheck",STORAGE_AUTOCORRECT="neromath.autocorrect";
let spellingEnabled=storageGet(STORAGE_SPELL)!=="off";
let autocorrectEnabled=storageGet(STORAGE_AUTOCORRECT)==="on";
function writingPreferences(){
  if(view){view.dom.setAttribute("spellcheck",String(spellingEnabled));view.dom.setAttribute("lang",lang);}
  for(const [id,on] of [["spellcheck",spellingEnabled],["autocorrect",autocorrectEnabled]]){
    const el=document.getElementById(id);if(el)el.setAttribute("aria-pressed",String(on));
  }
}
const PAGE_MARGIN=18*96/25.4,PAGE_GAP=24;

function setPageMode(mode){
  pageMode=mode==="continuous"?"continuous":"paged";
  storageSet(STORAGE_PAGE_MODE,pageMode);
  const control=document.getElementById("page-mode");
  if(control)control.value=pageMode;
  refreshPagination();
}
function localizePageMode(){
  const control=document.getElementById("page-mode");
  if(!control)return;
  const it=lang==="it";
  document.getElementById("lbl-page-mode").textContent=it?"Vista":"View";
  control.setAttribute("aria-label",it?"Modalità visualizzazione":"Worksheet view");
  control.options[0].textContent=it?"Pagine A4":"A4 pages";
  control.options[1].textContent=it?"Continua":"Continuous";
}
function refreshPagination(){
  if(!view||!pageGuides||!pagesEl)return;
  const paper=document.querySelector(".paper"),ed=view.dom;
  if(!paper||!ed)return;
  paper.dataset.pageMode=pageMode;
  const usable=A4_HEIGHT_PX-2*PAGE_MARGIN-2;
  if(!pageStyle){
    pageStyle=document.createElement("style");
    pageStyle.id="nero-page-layout";
    document.head.append(pageStyle);
  }
  // Measure the unchanged, single editable ProseMirror document without visual
  // spacing, then add only CSS margins. No page breaks enter the saved model.
  pageStyle.textContent="";
  const scale=paper.getBoundingClientRect().width/paper.offsetWidth;
  if(!scale)return;
  const normalizedHeight=ed.getBoundingClientRect().height/scale;
  if(pageMode==="continuous"){
    paper.style.minHeight=A4_HEIGHT_PX+"px";
    pageGuides.replaceChildren();
    pagesEl.textContent=T().pages(Math.max(1,Math.ceil((normalizedHeight-2)/usable)));
    return;
  }
  const editorTop=ed.getBoundingClientRect().top;
  let shift=0,pageEnd=usable,pages=1,used=false;
  const rules=[],guides=[];
  const children=Array.from(ed.children);
  // Batch all geometry reads before updating the stylesheet.
  const blocks=children.map(el=>{
    const rect=el.getBoundingClientRect(),css=getComputedStyle(el);
    const mt=parseFloat(css.marginTop)||0,mb=parseFloat(css.marginBottom)||0;
    return {top:(rect.top-editorTop)/scale,bottom:(rect.bottom-editorTop)/scale,mt,mb};
  });
  const separator=(top)=>{
    const g=document.createElement("div");
    g.className="a4-page-break";
    g.style.top=top+"px";
    const lbl=document.createElement("span");
    lbl.textContent=T().pageBreak(pages+1);
    g.append(lbl);guides.push(g);
  };
  blocks.forEach(({top,bottom,mt,mb},i)=>{
    const end=bottom+mb+shift;
    // Keep an oversized atomic block intact (e.g. a tall table); this
    // visual sheet grows instead of covering text. PDF uses native pagination.
    if(used&&end>pageEnd+0.5){
      const nextStart=pageEnd+2*PAGE_MARGIN+2+PAGE_GAP;
      separator(pageEnd+2*PAGE_MARGIN+1);
      const extra=Math.max(0,nextStart-(top-mt+shift));
      if(extra>0){
        rules.push(`.paper[data-page-mode="paged"] .ProseMirror > :nth-child(${i+1}){margin-top:${mt+extra}px!important}`);
        shift+=extra;
      }
      pageEnd=nextStart+usable;pages++;used=false;
    }
    const actualEnd=bottom+mb+shift;
    if(actualEnd>pageEnd)pageEnd=actualEnd;
    used=true;
  });
  pageStyle.textContent=rules.join("\n");
  paper.style.minHeight=Math.max(A4_HEIGHT_PX,pageEnd+2*PAGE_MARGIN+2)+"px";
  pageGuides.replaceChildren(...guides);
  pagesEl.textContent=(pages>1?"≈ ":"")+T().pages(pages);
}

function refreshCount(){
  if(!view)return;
  updateDocumentName();
  let formulas=0;
  view.state.doc.descendants(n=>{if(n.type.name.startsWith("math_"))formulas++;});
  counter.textContent=T().formulas(formulas);
  refreshPagination();
}

function scheduleMetrics(){
  if(metricFrame)return;
  metricFrame=requestAnimationFrame(()=>{metricFrame=0;refreshCount();});
}
function sendHost(kind,payload){
  const message=kind+"|"+payload;
  if(new TextEncoder().encode(message).length>MAX_HOST_BYTES){
    report(lang==="it"?"Documento troppo grande per il salvataggio (limite 16 MiB).":"Document exceeds the 16 MiB save limit.","error");
    return false;
  }
  window.chrome.webview.postMessage(message);
  return true;
}
function stopAutosaveTimers(){
  if(autosaveTimer!==null)clearTimeout(autosaveTimer);
  if(autosaveMaxTimer!==null)clearTimeout(autosaveMaxTimer);
  autosaveTimer=null;autosaveMaxTimer=null;
}
function scheduleAutosave(){
  if(autosaveTimer!==null)clearTimeout(autosaveTimer);
  autosaveTimer=setTimeout(runAutosave,1200);
  // Trailing debounce alone never runs during uninterrupted typing.
  // Limit how long the latest draft can remain only in the renderer.
  if(autosaveMaxTimer===null)autosaveMaxTimer=setTimeout(runAutosave,3000);
}

function runAutosave(){
  stopAutosaveTimers();
  if(!view||!dirty||pendingDraft)return;
  if(!hasContent(view.state.doc)){clearDraft();return;}
  const payload=JSON.stringify(project());
  if(new TextEncoder().encode(payload).length>MAX_HOST_BYTES){report(lang==="it"?"Bozza troppo grande (limite 16 MiB).":"Draft too large for autosave.","error");return;}
  if(window.chrome?.webview){
    // The host keeps one draft per session. A shared browser copy would offer
    // the live draft of one window to another one.
    sendHost("autosave",payload);
  }else{
    storageSet(STORAGE_DRAFT,payload);
    if(autosaveEl)autosaveEl.textContent=T().draftSaved;
  }
}

function clearDraft(){
  stopAutosaveTimers();
  pendingDraft=null;pendingDraftName="";
  storageDel(STORAGE_DRAFT);
  if(recoveryBanner)recoveryBanner.hidden=true;
  if(autosaveEl)autosaveEl.textContent="";
  if(window.chrome?.webview)window.chrome.webview.postMessage("clearautosave|1");
}

function offerRecovery(raw,name=""){
  if(!raw||typeof raw!=="string")return false;
  try{
    const doc=decodeWorksheet(raw,schema,uid,T());
    if(!hasContent(doc))return false;
    pendingDraft=raw;pendingDraftName=name;
    if(recoveryText)recoveryText.textContent=T().recoveryText;
    if(recoveryBanner)recoveryBanner.hidden=false;
    return true;
  }catch{return false;}
}
// A damaged or empty draft must not hide an older good one. The host answers
// with the next draft older than the named one; each name is asked only once.
const refusedDrafts=new Set();
function offerNamedRecovery(raw,name){
  if(offerRecovery(raw,name)||refusedDrafts.has(name)||refusedDrafts.size>=200)return;
  refusedDrafts.add(name);
  sendHost("restore",name);
}

const uniqueMathIdPlugin=new Plugin({
  appendTransaction(trs,_oldState,newState){
    if(!trs.some(t=>t.docChanged))return null;
    const seen=new Set();
    let tr=null;
    newState.doc.descendants((node,pos)=>{
      if(!node.type.name.startsWith("math_"))return;
      if(!node.attrs.id||seen.has(node.attrs.id)){
        const fresh=uid();
        seen.add(fresh);
        if(!tr)tr=newState.tr;
        tr.setNodeMarkup(pos,null,{...node.attrs,id:fresh});
      }else{
        seen.add(node.attrs.id);
      }
    });
    return tr;
  }
});

// MathLive #0 wraps the current selection. On a new worksheet atom it is an editable blank.
function insertTool(spec,pos=null){
  if(!view||!spec)return;
  if(spec.kind==="symbol"&&pos===null&&activeMath&&activeMath.dom.isConnected){
    activeMath.field.focus();activeMath.field.insert(spec.latex,{selectionMode:"placeholder"});return;
  }
  const freshLatex=spec.kind==="symbol"?safeLatex(spec.latex).replace(/#0/g,"#?"):"";
  const s=view.state;let tr=s.tr;
  if(pos!==null){activeMath=null;tr.setSelection(Selection.near(tr.doc.resolve(Math.min(Math.max(0,pos),tr.doc.content.size)),1));}
  let node,id;
  if(spec.kind==="symbol"||spec.kind==="math-block"){
    id=uid();
    node=schema.nodes[spec.kind==="symbol"?"math_inline":"math_block"].create({id,latex:freshLatex});
  }else if(spec.kind==="heading"||spec.kind==="exercise"){
    let text=T().headingDefault;
    if(spec.kind==="exercise"){
      let n=0;
      s.doc.descendants(x=>{if(x.type.name==="heading"&&(x.textContent.startsWith("Esercizio ")||x.textContent.startsWith("Exercise ")))n++;});
      text=T().exercisePrefix+(n+1);
    }
    node=schema.nodes.heading.create({level:spec.kind==="heading"?1:2},schema.text(text));
  }else if(spec.kind==="rule"){
    node=schema.nodes.horizontal_rule.create();
  }else{
    node=schema.nodes.paragraph.create();
  }
  tr.replaceSelectionWith(node,false);
  if(tr.doc.lastChild&&!tr.doc.lastChild.isTextblock)tr.insert(tr.doc.content.size,schema.nodes.paragraph.create());
  view.dispatch(tr.scrollIntoView());
  if(id){
    const el=view.dom.querySelector('[data-mathid="'+CSS.escape(id)+'"] math-field');
    if(el){
      el.focus();
      if(spec.kind==="symbol"&&freshLatex.includes("#?")){el.value="";el.insert(freshLatex,{selectionMode:"placeholder"});}
      return;
    }
  }
  activeMath=null;view.focus();
}

function handleDrop(v,e){
  const obj=parseTool(e.dataTransfer),moving=e.dataTransfer.getData(moveMime);
  if(!obj&&!moving){if(e.dataTransfer.files.length){e.preventDefault();report(T().dropFileErr,"error");return true;}return false;}
  e.preventDefault();const p=v.posAtCoords({left:e.clientX,top:e.clientY});if(!p)return true;
  if(obj){insertTool(obj,p.pos);return true;}
  try{
    const source=JSON.parse(moving),n=v.state.doc.nodeAt(source.pos);
    if(!n||!n.type.name.startsWith("math_")||n.attrs.id!==source.id)return true;
    if(p.pos>=source.pos&&p.pos<=source.pos+n.nodeSize)return true;
    let tr=v.state.tr.delete(source.pos,source.pos+n.nodeSize);
    let newPos=tr.mapping.map(p.pos);
    tr.setSelection(Selection.near(tr.doc.resolve(newPos),1));
    tr.replaceSelectionWith(n,false);
    if(tr.doc.lastChild&&!tr.doc.lastChild.isTextblock)tr.insert(tr.doc.content.size,schema.nodes.paragraph.create());
    v.dispatch(tr.scrollIntoView());report(T().moved);return true;
  }catch{return true;}
}

const boundedRichPlugin=new Plugin({
  filterTransaction(tr){
    if(!tr.docChanged)return true;
    try{
      checkTableLayout(tr.doc);
      let images=0,graphs=0;tr.doc.descendants(n=>{if(n.type.name==="image")images++;if(n.type.name==="graph")graphs++;});
      if(images>MAX_IMAGE_COUNT||graphs>MAX_GRAPHS)throw new Error("Too many images");
      return true;
    }catch{report(T().tooLarge,"error");return false;}
  }
});
// Tab that no cell or list uses leaves the worksheet. By itself the browser
// would go to the first equation inside it, again and again, and somebody
// without a mouse could never reach what follows. Start the browser's own move
// from the end of the worksheet instead.
function tabOut(state,dispatch,view){
  const end=document.getElementById("worksheet-end");
  if(dispatch&&view&&end)end.focus({preventScroll:true});
  return false;
}
function makeState(doc){
  return EditorState.create({
    schema,
    doc:doc||schema.nodes.doc.create(null,[schema.nodes.paragraph.create()]),
    plugins:[
      uniqueMathIdPlugin,
      boundedRichPlugin,
      history(),
      keymap({
        "Mod-z":undo,"Mod-y":redo,"Mod-Shift-z":redo,
        "Mod-b":toggleMark(schema.marks.strong),
        "Mod-i":toggleMark(schema.marks.em),
        "Mod-u":toggleMark(schema.marks.underline),
        "Mod-Alt-1":setBlockType(schema.nodes.heading,{level:1}),
        "Mod-Alt-2":setBlockType(schema.nodes.heading,{level:2}),
        "Enter":chainCommands(splitListItem(schema.nodes.list_item),baseKeymap.Enter),
        "Tab":chainCommands(goToNextCell(1),sinkListItem(schema.nodes.list_item),tabOut),
        "Shift-Tab":chainCommands(goToNextCell(-1),liftListItem(schema.nodes.list_item))
      }),
      keymap(baseKeymap),
      tableEditing()
    ]
  });
}

const mathActions={
  translate:T,
  activate(math){activeMath=math;},
  deactivate(math){if(activeMath===math)activeMath=null;}
};

// A plain left/right arrow in prose crosses an equation atom without selecting
// it. Keep Shift+Arrow, deletion and explicit node selections native, so users
// can still deliberately select/copy/remove a formula.
function crossInlineMath(v,event){
  if(event.shiftKey||event.ctrlKey||event.metaKey||event.altKey||event.isComposing)return false;
  if(event.key!=="ArrowLeft"&&event.key!=="ArrowRight")return false;
  const sel=v.state.selection;
  if(!(sel instanceof TextSelection)||!sel.empty)return false;
  // In Arabic and Hebrew text the next character is on the left.
  const forward=(event.key==="ArrowRight")!==isRtl(sel.$head.parent);
  const adjacent=forward?sel.$head.nodeAfter:sel.$head.nodeBefore;
  if(adjacent?.type.name!=="math_inline")return false;
  const next=sel.head+(forward?adjacent.nodeSize:-adjacent.nodeSize);
  activeMath=null;
  v.dispatch(v.state.tr.setSelection(TextSelection.create(v.state.doc,next)).scrollIntoView());
  return true;
}
function createView(doc){
  if(view){view.updateState(makeState(doc));activeMath=null;refreshCount();refreshRichTools();return;}
  view=new EditorView(document.getElementById("editor"),{
    state:makeState(doc),
    nodeViews:{
      math_inline:(n,v,p)=>new MathView(n,v,p,mathActions),
      math_block:(n,v,p)=>new MathView(n,v,p,mathActions)
    },
    dispatchTransaction(tr){
      view.updateState(view.state.apply(tr));
      if(tr.docChanged){
        dirty=true;updateDocumentName();
        if(autosaveEl)autosaveEl.textContent="";
        scheduleAutosave();
      }
      if(tr.docChanged)scheduleMetrics();
      refreshRichTools();
    },
    handleDrop,
    handlePaste:(v,event,slice)=>{if(checkPastedTables(slice))return false;event.preventDefault();report(T().tooLarge,"error");return true;},
    handleKeyDown:crossInlineMath,
    handleTextInput:(v,from,to,text)=>autocorrectEnabled&&lang==="it"&&correctTypedSpace(v,from,to,text),
    handleDOMEvents:{
      pointerdown:(v,e)=>{if(!e.target.closest?.(".math-node"))activeMath=null;return false;},
      dragover:(v,e)=>{if([...e.dataTransfer.types].includes(mime)||[...e.dataTransfer.types].includes(moveMime)){e.preventDefault();e.dataTransfer.dropEffect=[...e.dataTransfer.types].includes(moveMime)?"move":"copy";return true;}return false;}
    }
  });
  refreshCount();
}

function button(caption,title,fn,spec=null){
  const b=document.createElement("button");
  b.type="button";b.textContent=caption;b.title=title;b.setAttribute("aria-label",title);
  b.addEventListener("pointerdown",e=>{if(!spec)e.preventDefault();});
  b.addEventListener("click",fn);
  if(spec){
    b.draggable=true;
    b.addEventListener("dragstart",e=>{e.dataTransfer.setData(mime,JSON.stringify(spec));e.dataTransfer.effectAllowed="copy";});
  }
  return b;
}

function tipOf(item){return lang==="en"&&item[3]?item[3]:item[2];}

const searchBox=document.getElementById("symbol-search");
const normalizeSearch=value=>value.normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase();
function symbolMatches(){
  const q=normalizeSearch(searchBox?.value.trim()||"");
  if(!q)return groups[category];
  const terms=q.split(/\s+/);
  const seen=new Set();
  return Object.values(groups).flat().filter(item=>{
    const names=normalizeSearch(item.join(" "));
    if(!terms.every(term=>names.includes(term))||seen.has(item[1]))return false;
    seen.add(item[1]);return true;
  });
}
function clearSymbolSearch(){if(searchBox)searchBox.value="";}
function renderPalette(){
  const quick=document.getElementById("quick-symbols");
  if(quick){
    quick.setAttribute("aria-label",lang==="it"?"Simboli rapidi":"Quick symbols");
    quick.replaceChildren(...groups.Base.filter(item=>["∞","−∞","+∞","ℝ"].includes(item[0])).map(item=>{
      const spec={kind:"symbol",latex:item[1]};
      return button(item[0],tipOf(item),()=>insertTool(spec),spec);
    }));
  }
  const keys=Object.keys(groups);
  const tabsEl=document.getElementById("tabs");
  tabsEl.replaceChildren(...keys.map((k,idx)=>{
    const label=T().tabs[k]||k;
    const b=button(label,label,()=>{category=k;clearSymbolSearch();renderPalette();});
    b.setAttribute("role","tab");
    const selected=k===category;
    b.setAttribute("aria-selected",String(selected));
    b.tabIndex=selected?0:-1;
    b.addEventListener("keydown",e=>{
      let next=-1;
      if(e.key==="ArrowRight")next=(idx+1)%keys.length;
      else if(e.key==="ArrowLeft")next=(idx-1+keys.length)%keys.length;
      else if(e.key==="Home")next=0;
      else if(e.key==="End")next=keys.length-1;
      if(next>=0){
        e.preventDefault();
        category=keys[next];clearSymbolSearch();
        renderPalette();
        tabsEl.children[next]?.focus();
      }
    });
    return b;
  }));
  if(searchBox){const label=lang==="it"?"Cerca simbolo":"Find symbol";searchBox.placeholder=label;searchBox.setAttribute("aria-label",label);}
  const matches=symbolMatches();
  const palette=document.getElementById("palette");
  palette.replaceChildren(...matches.map(item=>{
    const [label,latex]=item,tip=tipOf(item),spec={kind:"symbol",latex};
    const b=button(label,tip,()=>insertTool(spec),spec);
    if(label==="frac"){
      const f=document.createElement("span");f.className="fraction";
      for(const x of ["a","b"]){const s=document.createElement("span");s.textContent=x;f.append(s);}
      b.replaceChildren(f);
    }
    return b;
  }));
  if(!matches.length){const empty=document.createElement("span");empty.className="symbol-empty";empty.setAttribute("role","status");empty.textContent=lang==="it"?"Nessun simbolo trovato":"No matching symbols";palette.append(empty);}
}

searchBox?.addEventListener("input",renderPalette);
searchBox?.addEventListener("keydown",event=>{
  if(event.key==="Escape"){event.preventDefault();event.stopPropagation();clearSymbolSearch();renderPalette();view?.focus();}
  if(event.key==="Enter"&&!event.isComposing){
    event.preventDefault();event.stopPropagation();
    const first=symbolMatches()[0];if(first)insertTool({kind:"symbol",latex:first[1]});
  }
});

const richLabels={
  it:{table:"Tabella",image:"Immagine",addrow:"+ Riga",delrow:"− Riga",addcol:"+ Col.",delcol:"− Col.",deltable:"Elimina tabella",imageerr:"Immagine non valida o troppo grande (PNG, JPEG, WebP; max 8 MiB).",imagecount:"Massimo 5 immagini per foglio.",alt:"Testo alternativo"},
  en:{table:"Table",image:"Image",addrow:"+ Row",delrow:"− Row",addcol:"+ Col.",delcol:"− Col.",deltable:"Delete table",imageerr:"Invalid or oversized image (PNG, JPEG, WebP; max 8 MiB).",imagecount:"Maximum 5 images per worksheet.",alt:"Alternative text"}
};
const richCommands={addrow:boundedTableCommand(addRowAfter,"row"),delrow:deleteRow,addcol:boundedTableCommand(addColumnAfter,"column"),delcol:deleteColumn,deltable:deleteTable};
function refreshRichTools(){
  if(!view)return;
  const inTable=isInTable(view.state);
  document.getElementById("table-edit").hidden=!inTable;
  document.getElementById("table").disabled=inTable;
  for(const [id,cmd] of Object.entries(richCommands))document.getElementById(id).disabled=!cmd(view.state);
  const selected=view.state.selection.node;
  const alt=document.getElementById("image-alt");
  alt.hidden=selected?.type.name!=="image";
  document.getElementById("graph").disabled=inTable;
  document.getElementById("graph-edit").hidden=selected?.type.name!=="graph";
  if(!alt.hidden&&document.activeElement!==alt)alt.value=selected.attrs.alt;
}
function initRichTools(){
  initGraphTools();
  const local=document.getElementById("image-file");
  for(const [id,cmd] of Object.entries({table:tableInsert,...richCommands})){
    const el=document.getElementById(id);
    el.addEventListener("pointerdown",e=>e.preventDefault());
    el.addEventListener("click",()=>run(cmd));
  }
  const image=document.getElementById("image");
  image.addEventListener("pointerdown",e=>e.preventDefault());
  image.addEventListener("click",()=>local.click());
  local.addEventListener("change",async()=>{
    const file=local.files?.[0];local.value="";
    if(!file)return;
    const startingDoc=view.state.doc;
    try{
      const attrs=await localImage(file);
      if(view.state.doc!==startingDoc)return;
      let count=0;view.state.doc.descendants(n=>{if(n.type.name==="image")count++;});
      if(count>=MAX_IMAGE_COUNT){report(richLabels[lang].imagecount,"error");return;}
      const tr=view.state.tr.replaceSelectionWith(schema.nodes.image.create(attrs),false);
      if(!tr.doc.lastChild.isTextblock)tr.insert(tr.doc.content.size,schema.nodes.paragraph.create());
      if(new TextEncoder().encode(JSON.stringify(tr.doc.toJSON())).length>MAX_HOST_BYTES-100){report(T().tooLarge,"error");return;}
      view.dispatch(tr.scrollIntoView());activeMath=null;view.focus();
    }catch{report(richLabels[lang].imageerr,"error");}
  });
  const alt=document.getElementById("image-alt");
  alt.addEventListener("change",()=>{
    if(view.state.selection.node?.type.name==="image"){
      const value=alt.value.replace(/[\u0000-\u001f\u007f]/g," ").slice(0,256);
      view.dispatch(view.state.tr.setNodeMarkup(view.state.selection.from,null,{...view.state.selection.node.attrs,alt:value}));
    }
  });
  refreshRichTools();
}
let graphStartDoc=null,graphEditPos=null;
function graphInput(){
  const get=id=>document.getElementById(id).value;
  return validatePlot({expr:get("graph-expr"),xMin:Number(get("graph-xmin")),xMax:Number(get("graph-xmax")),yMin:Number(get("graph-ymin")),yMax:Number(get("graph-ymax"))});
}
function localizeGraph(){
  const it=lang==="it", labels={
    graph:it?"Grafico":"Graph", "graph-edit":it?"Modifica grafico":"Edit graph",
    "graph-title":it?"Grafico di funzione":"Function plot", "graph-expr-label":it?"Funzione f(x)":"Function f(x)",
    "graph-hint":it?"Usa * per moltiplicare: 2*x. Angoli in radianti.":"Use * to multiply: 2*x. Angles in radians.",
    "graph-cancel":it?"Annulla":"Cancel", "graph-render":it?"Anteprima grafico":"Preview graph",
    "graph-insert":it?(graphEditPos===null?"Inserisci":"Aggiorna"):(graphEditPos===null?"Insert":"Update")
  };
  for(const [id,value] of Object.entries(labels)){const el=document.getElementById(id);el.textContent=value;}
}
function openGraph(edit=false){
  if(!view||isInTable(view.state))return;
  const sel=view.state.selection;
  if(edit&&sel.node?.type.name!=="graph")return;
  graphStartDoc=view.state.doc;
  graphEditPos=edit?sel.from:null;
  const a=edit?sel.node.attrs:{expr:"x^2",xMin:-10,xMax:10,yMin:-10,yMax:10};
  for(const [id,v] of Object.entries({"graph-expr":a.expr,"graph-xmin":a.xMin,"graph-xmax":a.xMax,"graph-ymin":a.yMin,"graph-ymax":a.yMax}))document.getElementById(id).value=v;
  document.getElementById("graph-error").textContent="";
  document.getElementById("graph-preview-image").hidden=true;
  localizeGraph();document.getElementById("graph-dialog").showModal();
}
function graphError(err){document.getElementById("graph-error").textContent=lang==="it"?"Funzione o intervallo non valido. "+err.message:err.message;}
function initGraphTools(){
  const dialog=document.getElementById("graph-dialog");
  for(const id of ["graph","graph-edit"]){
    const el=document.getElementById(id);el.addEventListener("pointerdown",e=>e.preventDefault());el.addEventListener("click",()=>openGraph(id==="graph-edit"));
  }
  document.getElementById("graph-cancel").addEventListener("click",()=>dialog.close());
  document.getElementById("graph-render").addEventListener("click",()=>{
    try{const img=document.getElementById("graph-preview-image");img.src=graphRaster(graphInput());img.hidden=false;document.getElementById("graph-error").textContent="";}
    catch(err){graphError(err);}
  });
  document.getElementById("graph-form").addEventListener("submit",event=>{
    event.preventDefault();
    try{
      const attrs=graphInput();
      if(view.state.doc!==graphStartDoc)throw new Error(lang==="it"?"Il foglio è cambiato: riprova.":"Worksheet changed: try again.");
      if(graphEditPos===null){
        let count=0;view.state.doc.descendants(n=>{if(n.type.name==="graph")count++;});
        if(count>=MAX_GRAPHS)throw new Error(lang==="it"?"Massimo 12 grafici per foglio.":"Maximum 12 plots per worksheet.");
      }
      const tr=view.state.tr;
      if(graphEditPos===null)tr.replaceSelectionWith(schema.nodes.graph.create(attrs),false);
      else tr.setNodeMarkup(graphEditPos,null,attrs);
      if(!tr.doc.lastChild.isTextblock)tr.insert(tr.doc.content.size,schema.nodes.paragraph.create());
      dialog.close();view.dispatch(tr.scrollIntoView());activeMath=null;view.focus();
    }catch(err){graphError(err);}
  });
}
function run(cmd){activeMath=null;if(cmd(view.state,view.dispatch,view))view.focus();}

function markdown(){return serializeMarkdown(view.state.doc,T().incompleteErr);}

function project(){activeMath?.commit();let version=2;view.state.doc.descendants(n=>{if(["table","image","graph"].includes(n.type.name))version=3;});return {version,doc:view.state.doc.toJSON()};}
function importProject(raw,silent=false){
  try{
    const doc=decodeWorksheet(raw,schema,uid,T());
    createView(doc);
    dirty=false;updateDocumentName();
    if(!silent)report(T().opened,"success");
    preparePrint();
    return true;
  }catch(e){report(e.message,"error");return false;}
}
function preparePrint(){if(view)renderPrintDocument(view,document.getElementById("printDocument"));}

function setTheme(mode,bg,fg){
  document.body.dataset.theme=mode;
  if(mode==="notepad"&&bg&&fg){
    document.documentElement.style.setProperty("--sheet-bg",bg);
    document.documentElement.style.setProperty("--sheet-ink",fg);
  }else{
    document.documentElement.style.removeProperty("--sheet-bg");
    document.documentElement.style.removeProperty("--sheet-ink");
  }
}

async function confirmAction(message){
  if(window.NeroMathHost?.confirm)return await window.NeroMathHost.confirm(message);
  return window.confirm(message);
}
async function newWorksheet(){
  if(pendingSave!==null||pendingOpen!==null){report(lang==="it"?"Operazione documento in corso…":"Document operation in progress…");return;}
  if(dirty&&!(await confirmAction(lang==="it"?"Nuovo foglio? Le modifiche non salvate saranno scartate. Salva prima per conservarle.":"New worksheet? Unsaved edits will be discarded. Save first to keep them.")))return;
  createView();
  dirty=false;recoveredDraftName="";pendingSave=null;pendingOpen=null;setDocumentName("");
  if(window.chrome?.webview)sendHost("newproject","1");
  clearDraft();
  report("");
  view.focus();
}
async function native(kind){
  try{
    if(kind==="newproject"){await newWorksheet();return;}
    if(!window.chrome?.webview){report(T().needNpp,"error");return;}
    if(kind==="expand"){window.chrome.webview.postMessage("expand|1");return;}
    if(pendingSave!==null||pendingOpen!==null){report(lang==="it"?"Operazione documento in corso…":"Document operation in progress…");return;}
    if(kind==="loadproject"||kind==="pickdraft"){
      if(pendingOpen!==null){report(lang==="it"?"Apertura in corso…":"Opening worksheet…");return;}
      if((dirty||pendingDraft)&&!(await confirmAction(T().confirmOpen)))return;
      if(kind==="loadproject")pendingOpen=JSON.stringify(project());
      if(!sendHost(kind,"1"))pendingOpen=null;
      return;
    }
    if(kind==="saveproject"||kind==="saveas"){
      if(pendingSave!==null){report(lang==="it"?"Salvataggio in corso…":"Saving worksheet…");return;}
      if(pendingDraft&&!(await confirmAction(T().confirmOpen)))return;
      const snapshot=JSON.stringify(project());pendingSave=snapshot;
      if(!sendHost(kind,snapshot))pendingSave=null;
      return;
    }
    if(kind==="pdf"||kind==="pdfpreview"){
      if(!hasContent(view.state.doc)){report(T().emptySheet,"error");return;}
      view.state.doc.descendants(n=>{if(n.type.name.startsWith("math_")&&(n.attrs.latex.includes("\\placeholder")||n.attrs.latex.includes("#?")))throw new Error(T().incompleteErr);});
      preparePrint();window.mathVirtualKeyboard?.hide();sendHost(kind,"1");return;
    }
    const text=markdown();
    if(!text.trim()){report(T().emptySheet,"error");return;}
    window.mathVirtualKeyboard?.hide();
    sendHost(kind,text);
  }catch(e){report(e.message,"error");}
}

window.loadProject=importProject;
window.addEventListener("beforeprint",preparePrint);

customElements.whenDefined("math-field").then(()=>{
  const keyPanel=document.getElementById("keypanel"),workarea=document.getElementById("workarea"),keyToggle=document.getElementById("keyboard"),keyGrid=document.getElementById("keygrid"),keyGroups=document.getElementById("keygroups");
  const numbers=[["7","7","Sette","Seven"],["8","8","Otto","Eight"],["9","9","Nove","Nine"],["÷","\\div","Divisione","Divide"],["4","4","Quattro","Four"],["5","5","Cinque","Five"],["6","6","Sei","Six"],["×","\\times","Moltiplicazione","Multiply"],["1","1","Uno","One"],["2","2","Due","Two"],["3","3","Tre","Three"],["−","-","Meno","Minus"],["0","0","Zero","Zero"],[".",".","Punto","Decimal point"],["=","=","Uguale","Equals"],["+","+","Più","Plus"],["frac","\\frac{#?}{#?}","Frazione","Fraction"],["√","\\sqrt{#?}","Radice","Square root"],["x²","#?^{2}","Quadrato","Square"],["xⁿ","#?^{#?}","Potenza","Power"],["(","(","Parentesi aperta","Left parenthesis"],[")",")","Parentesi chiusa","Right parenthesis"],["π","\\pi","Pi greco","Pi"],["∞","\\infty","Infinito","Infinity"]];
  const keyboardGroups={"123":numbers,"Base":groups.Base,"Annotazioni":groups.Annotazioni,"Analisi":groups.Analisi,"Funzioni":groups.Funzioni,"Simboli":groups["Insiemi e logica"],"Greco":groups.Greco,"Matrici":groups["Matrici e sistemi"],"Probabilità":groups.Probabilità,"Geometria":groups["Geometria e vettori"]};

  function keyCommand(command){if(activeMath?.dom.isConnected){activeMath.field.focus();activeMath.field.executeCommand(command);}}
  function renderKeys(name){
    activeKeyGroup=name;
    keyGroups.replaceChildren(...Object.keys(keyboardGroups).map(k=>{
      const label=T().keyGroups[k]||k;
      const b=button(label,label,()=>renderKeys(k));
      b.setAttribute("aria-pressed",String(k===name));
      return b;
    }));
    const opLabels=new Set(["÷","×","−","+","="]);
    keyGrid.replaceChildren(
      ...keyboardGroups[name].map(item=>{
        const [label,latex]=item,tip=tipOf(item),spec={kind:"symbol",latex};
        const b=button(label==="frac"?"a/b":label,tip,()=>insertTool(spec),spec);
        if(name==="123"&&opLabels.has(label))b.classList.add("key-op");
        return b;
      }),
      ...[
        button("←",T().keyLeft,()=>keyCommand("moveToPreviousChar")),
        button("→",T().keyRight,()=>keyCommand("moveToNextChar")),
        button("⌫",T().keyBack,()=>keyCommand("deleteBackward")),
        button("↵",T().keyEnter,()=>activeMath?.leave())
      ].map(b=>{b.classList.add("key-action");return b;})
    );
  }
  function showKeys(on){
    keyPanel.hidden=!on;
    workarea.classList.toggle("keys-open",on);
    keyToggle.setAttribute("aria-pressed",String(on));
    keyToggle.setAttribute("aria-expanded",String(on));
    if(on)renderKeys(activeKeyGroup);
    else if(activeMath?.dom.isConnected)activeMath.field.focus();
    else view?.focus();
    window.mathVirtualKeyboard?.hide();
  }

  function applyLang(next){
    lang=next==="en"?"en":"it";
    storageSet(STORAGE_LANG,lang);
    document.documentElement.lang=lang;
    const t=T();
    for(const group of document.querySelectorAll(".ribbon-group"))group.setAttribute("aria-label",lang==="en"?group.dataset.groupEn:group.dataset.groupIt);
localizePageMode();
    for(const id of ["table","image",...Object.keys(richCommands)]){const el=document.getElementById(id);el.textContent=richLabels[lang][id];el.setAttribute("aria-label",el.textContent);}
    const alt=document.getElementById("image-alt");alt.placeholder=richLabels[lang].alt;alt.setAttribute("aria-label",richLabels[lang].alt);localizeGraph();
    const textMap={
      newproject:lang==="it"?"Nuovo":"New",loadproject:t.loadproject,saveproject:t.saveproject,saveas:lang==="it"?"Salva con nome":"Save As",save:t.save,pdf:t.pdf,pdfpreview:lang==="it"?"Anteprima":"Preview",sheet:t.sheet,expand:t.expand,
      "lbl-theme":t.lblTheme,"lbl-zoom":t.lblZoom,"lbl-lang":t.lblLang,
      bullets:t.bullets,numbers:t.numbers,title:t.title,exercise:t.exercise,line:t.line,paragraph:t.paragraph,
      mathinline:t.mathinline,mathblock:t.mathblock,keyboard:t.keyboard,
      "keyhead-title":t.keyheadTitle,
      "recovery-text":t.recoveryText,"recovery-restore":t.recoveryRestore,"recovery-discard":t.recoveryDiscard,"pickdraft":lang==="it"?"Bozze":"Drafts"
    };
    for(const [id,val] of Object.entries(textMap)){
      const el=document.getElementById(id);
      if(!el)continue;
      const lbl=el.querySelector?.(".btn-label");
      if(lbl)lbl.textContent=val;
      else el.textContent=val;
    }
    const kh=document.getElementById("keyhint");
    if(kh&&t.keyhintParts){
      kh.replaceChildren(...t.keyhintParts.map(p=>{
        if(Array.isArray(p)){const k=document.createElement("kbd");k.textContent=p[0];return k;}
        return document.createTextNode(p);
      }));
    }
    const titleMap={
      loadproject:t.loadproject+" (Ctrl+O)",saveproject:t.saveproject+" (Ctrl+S)",pdf:t.pdf+" (Ctrl+P)",
      undo:t.undo+" (Ctrl+Z)",redo:t.redo+" (Ctrl+Y)",
      bold:t.bold+" (Ctrl+B)",italic:t.italic+" (Ctrl+I)",underline:t.underline+" (Ctrl+U)",
      bullets:t.bulletsTitle,numbers:t.numbersTitle,
      title:t.title+" (Ctrl+Alt+1)",exercise:t.exercise+" (Ctrl+Shift+E)",
      mathinline:t.mathinline+" (Ctrl+M)",mathblock:t.mathblock+" (Ctrl+Shift+M)",
      keyboard:t.keyboard+" (Ctrl+Shift+K)"
    };
    for(const [id,val] of Object.entries(titleMap)){const el=document.getElementById(id);if(el)el.title=val;}
    document.getElementById("undo")?.setAttribute("aria-label",t.undo);
    document.getElementById("redo")?.setAttribute("aria-label",t.redo);
    document.getElementById("bold")?.setAttribute("aria-label",t.bold);
    document.getElementById("italic")?.setAttribute("aria-label",t.italic);
    document.getElementById("underline")?.setAttribute("aria-label",t.underline);
    document.getElementById("closekeys")?.setAttribute("aria-label",t.closekeys);
    const themeSel=document.getElementById("theme");
    if(themeSel&&themeSel.options.length>=3){
      themeSel.options[0].textContent=t.themeWhite;
      themeSel.options[1].textContent=t.themeDark;
      themeSel.options[2].textContent=t.themeNpp;
    }
    const langSel=document.getElementById("lang");
    if(langSel)langSel.value=lang;
    writingPreferences();
    const writingLabels=lang==="it"?{polish:["Riordina","Riordina spazi e intestazioni (annullabile)"],spellcheck:["Ortografia","Controllo ortografico del browser"],autocorrect:["Autocorrezione","Correggi automaticamente alcuni accenti italiani"]}:{polish:["Tidy","Tidy spacing and labels (undoable)"],spellcheck:["Spelling","Browser spelling checker"],autocorrect:["Autocorrect","Correct common Italian accents while typing"]};
    for(const [id,[label,tip]] of Object.entries(writingLabels)){
      const el=document.getElementById(id);el.querySelector(".btn-label").textContent=label;el.title=tip;el.setAttribute("aria-label",label);
    }
    renderPalette();
    if(!keyPanel.hidden)renderKeys(activeKeyGroup);
    refreshCount();
    if(!dirty&&!feedback.className)report(t.ready);
  }

  createView();
  initRichTools();
  const savedLang=storageGet(STORAGE_LANG);
  applyLang(savedLang==="en"?"en":"it");

  setPageMode(storageGet(STORAGE_PAGE_MODE));
  document.getElementById("page-mode").addEventListener("change",e=>setPageMode(e.target.value));

  const savedTheme=storageGet(STORAGE_THEME);
  if(savedTheme&&["white","dark","notepad"].includes(savedTheme)){
    const ts=document.getElementById("theme");
    if(ts)ts.value=savedTheme;
    setTheme(savedTheme);
    if(savedTheme==="notepad")window.chrome?.webview?.postMessage("theme|1");
  }
  const savedZoom=storageGet(STORAGE_ZOOM);
  if(savedZoom&&[".6",".8","1","1.25"].includes(savedZoom)){
    const zs=document.getElementById("zoom");
    if(zs)zs.value=savedZoom;
    document.querySelector(".paper").style.zoom=savedZoom;
    refreshPagination();
  }

  for(const [id,kind] of [["title","heading"],["exercise","exercise"],["line","rule"],["paragraph","paragraph"],["mathblock","math-block"],["mathinline","symbol"]]){
    const el=document.getElementById(id);
    const spec={kind,...(kind==="symbol"?{latex:""}:{})};
    el.draggable=true;
    el.addEventListener("dragstart",e=>{e.dataTransfer.setData(mime,JSON.stringify(spec));e.dataTransfer.effectAllowed="copy";});
    el.addEventListener("click",()=>insertTool(spec));
  }
  for(const [id,cmd] of [["bold",toggleMark(schema.marks.strong)],["italic",toggleMark(schema.marks.em)],["underline",toggleMark(schema.marks.underline)],["bullets",wrapInList(schema.nodes.bullet_list)],["numbers",wrapInList(schema.nodes.ordered_list)],["undo",undo],["redo",redo]]){
    const el=document.getElementById(id);
    el.addEventListener("pointerdown",e=>e.preventDefault());
    el.addEventListener("click",()=>run(cmd));
  }

  for(const id of ["polish","spellcheck","autocorrect"])document.getElementById(id).addEventListener("pointerdown",e=>e.preventDefault());
  document.getElementById("polish").addEventListener("click",()=>{
    activeMath=null;
    const changed=polishWorksheet(view.state,view.dispatch);
    view.focus();report(lang==="it"?(changed?"Foglio riordinato. Ctrl+Z per annullare.":"Il foglio è già ordinato."):(changed?"Worksheet tidied. Ctrl+Z to undo.":"Worksheet is already tidy."));
  });
  document.getElementById("spellcheck").addEventListener("click",()=>{
    spellingEnabled=!spellingEnabled;storageSet(STORAGE_SPELL,spellingEnabled?"on":"off");writingPreferences();
  });
  document.getElementById("autocorrect").addEventListener("click",()=>{
    autocorrectEnabled=!autocorrectEnabled;storageSet(STORAGE_AUTOCORRECT,autocorrectEnabled?"on":"off");writingPreferences();
  });
  keyToggle.addEventListener("click",()=>showKeys(keyPanel.hidden));
  document.getElementById("closekeys").addEventListener("click",()=>showKeys(false));
  for(const id of ["newproject","saveproject","saveas","loadproject","pickdraft","save","pdf","pdfpreview","sheet","expand"])document.getElementById(id).addEventListener("click",()=>native(id));
  document.getElementById("theme").addEventListener("change",e=>{
    storageSet(STORAGE_THEME,e.target.value);
    setTheme(e.target.value);
    if(e.target.value==="notepad")window.chrome?.webview?.postMessage("theme|1");
  });
  document.getElementById("zoom").addEventListener("change",e=>{
    storageSet(STORAGE_ZOOM,e.target.value);
    document.querySelector(".paper").style.zoom=e.target.value;
    refreshPagination();
  });
  document.getElementById("lang").addEventListener("change",e=>applyLang(e.target.value));

  document.getElementById("recovery-restore")?.addEventListener("click",async()=>{
    if(!pendingDraft)return;
    if(dirty&&!(await confirmAction(T().confirmOpen)))return;
    const raw=pendingDraft;
    if(!importProject(raw,true))return;
    recoveredDraftName=pendingDraftName;pendingDraftName="";pendingDraft=null;setDocumentName("");
    if(window.chrome?.webview)sendHost("newproject","1");
    if(recoveryBanner)recoveryBanner.hidden=true;
    dirty=true;updateDocumentName();
    scheduleAutosave();
    report(T().draftRestored,"success");
  });
  document.getElementById("recovery-discard")?.addEventListener("click",()=>{
    if(pendingDraftName&&window.chrome?.webview)sendHost("discarddraft",pendingDraftName);
    clearDraft();
    if(dirty)scheduleAutosave();
    report(T().draftDiscarded);
  });

  // Global keyboard shortcuts (work whether focus is in text or a math field)
  document.addEventListener("keydown",e=>{
    const mod=e.ctrlKey||e.metaKey;
    if(mod&&!e.altKey){
      const k=e.key.toLowerCase();
      if(k==="n"&&!e.shiftKey){e.preventDefault();native("newproject");return;}
      if(k==="s"&&e.shiftKey){e.preventDefault();native("saveas");return;}
      if(k==="s"&&!e.shiftKey){e.preventDefault();native("saveproject");return;}
      if(k==="o"&&!e.shiftKey){e.preventDefault();native("loadproject");return;}
      if(k==="p"&&!e.shiftKey){e.preventDefault();native("pdf");return;}
      if(k==="m"&&!e.shiftKey){e.preventDefault();insertTool({kind:"symbol",latex:""});return;}
      if(k==="m"&&e.shiftKey){e.preventDefault();insertTool({kind:"math-block"});return;}
      if(k==="k"&&e.shiftKey){e.preventDefault();showKeys(keyPanel.hidden);return;}
      if(k==="e"&&e.shiftKey){e.preventDefault();insertTool({kind:"exercise"});return;}
    }
    if(e.key==="Escape"&&!keyPanel.hidden&&!activeMath){
      e.preventDefault();showKeys(false);
    }
  });

  if(window.chrome?.webview){
    window.chrome.webview.addEventListener("message",e=>{
      const text=String(e.data),i=text.indexOf("|"),state=text.slice(0,i),msg=text.slice(i+1);
      if(state==="projectname"){setDocumentName(msg);return;}
      if(state==="load"){
        const stale=pendingOpen!==null?pendingOpen!==JSON.stringify(project()):dirty;pendingOpen=null;
        if(stale){sendHost("loadrejected","1");report(lang==="it"?"Foglio modificato durante l'apertura: salva e riprova.":"Worksheet changed while opening; save and retry.","error");return;}
        if(importProject(msg)){recoveredDraftName="";sendHost("loadaccepted","1");clearDraft();}
        else sendHost("loadrejected","1");
        return;
      }
      if(state==="restore"){const sep=msg.indexOf("|");const name=sep>0?msg.slice(0,sep):"";if(/^draft-[0-9]+-[0-9]+\.nmath$/.test(name))offerNamedRecovery(msg.slice(sep+1),name);else offerRecovery(msg);return;}
      if(state==="norestore"){
        const local=storageGet(STORAGE_DRAFT);
        if(local)offerRecovery(local);
        return;
      }
      if(state==="autosaved"){if(autosaveEl)autosaveEl.textContent=T().draftSaved;return;}
      if(state==="theme"){const [bg,fg]=msg.split("|");if(document.getElementById("theme").value==="notepad")setTheme("notepad",bg,fg);return;}
      if(state==="ok"&&msg==="Foglio modificabile salvato."){
        const snapshot=pendingSave;pendingSave=null;
        if((snapshot===null&&dirty)||(snapshot!==null&&snapshot!==JSON.stringify(project()))){
          dirty=true;updateDocumentName();runAutosave();
          report(lang==="it"?"File salvato; le modifiche successive restano da salvare.":"File saved; later edits remain unsaved.","success");return;
        }
        dirty=false;updateDocumentName();
        if(recoveredDraftName){sendHost("discarddraft",recoveredDraftName);recoveredDraftName="";}
        clearDraft();
      }
      if(state==="downloaded"){pendingSave=null;report(msg,"success");return;}
      if(state==="cancelled"){pendingSave=null;if(pendingOpen!==null){pendingOpen=null;sendHost("loadrejected","1");}report(msg);return;}
      if(state==="error"){
        if(pendingOpen!==null){pendingOpen=null;sendHost("loadrejected","1");}
        pendingSave=null;
      }
      const localized=(T().hostMap&&T().hostMap[msg])||msg;
      report(localized,state==="ok"?"success":"error");
    });
    window.chrome.webview.postMessage("restore|1");
  }else{
    const local=storageGet(STORAGE_DRAFT);
    if(local)offerRecovery(local);
  }

  window.addEventListener("resize",refreshPagination);
  document.fonts?.ready.then(()=>scheduleMetrics());
  view.dom.addEventListener("load",scheduleMetrics,true);
  if(typeof ResizeObserver!=="undefined"){const observer=new ResizeObserver(()=>scheduleMetrics());observer.observe(view.dom);}
  window.addEventListener("pagehide",runAutosave);
  window.NeroMathQA={project,markdown,preparePrint,importProject,runAutosave,clearDraft,applyLang,refreshPagination};
}).catch(e=>report(T().startErr+e.message,"error"));
