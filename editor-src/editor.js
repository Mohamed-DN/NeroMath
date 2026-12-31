import {Schema} from "prosemirror-model";
import {EditorState,Plugin,Selection} from "prosemirror-state";
import {EditorView} from "prosemirror-view";
import {schema as basic} from "prosemirror-schema-basic";
import {addListNodes,wrapInList,splitListItem,liftListItem,sinkListItem} from "prosemirror-schema-list";
import {baseKeymap,toggleMark,setBlockType,chainCommands} from "prosemirror-commands";
import {keymap} from "prosemirror-keymap";
import {history,undo,redo} from "prosemirror-history";

const groups={
  "Base":[["frac","\\frac{#?}{#?}","Frazione","Fraction"],["√","\\sqrt{#?}","Radice quadrata","Square root"],["ⁿ√","\\sqrt[#?]{#?}","Radice n-esima","n-th root"],["xⁿ","#?^{#?}","Potenza","Power"],["xₙ","#?_{#?}","Pedice","Subscript"],["±","\\pm","Più o meno","Plus-minus"],["×","\\times","Moltiplicazione","Multiply"],["÷","\\div","Divisione","Divide"],["·","\\cdot","Prodotto","Dot product"],["( )","\\left(#?\\right)","Parentesi","Parentheses"],["[ ]","\\left[#?\\right]","Quadre","Brackets"],["|x|","\\left|#?\\right|","Valore assoluto","Absolute value"],["∞","\\infty","Infinito","Infinity"],["π","\\pi","Pi greco","Pi"],["≤","\\le","Minore uguale","Less or equal"],["≥","\\ge","Maggiore uguale","Greater or equal"],["≠","\\ne","Diverso","Not equal"],["≈","\\approx","Approssimativamente","Approximately"],["…","\\ldots","Puntini","Ellipsis"]],
  "Analisi":[["lim","\\lim_{#?\\to #?}#?","Limite","Limit"],["lim⁺","\\lim_{#?\\to #?^+}#?","Limite destro","Right limit"],["lim⁻","\\lim_{#?\\to #?^-}#?","Limite sinistro","Left limit"],["x→∞","\\lim_{x\\to\\infty}#?","Limite infinito","Limit to infinity"],["f′","f'\\left(#?\\right)","Derivata prima","First derivative"],["f″","f''\\left(#?\\right)","Derivata seconda","Second derivative"],["d/dx","\\frac{d}{dx}#?","Derivata","Derivative"],["dy/dx","\\frac{dy}{dx}","Derivata di y","Derivative of y"],["∂","\\frac{\\partial #?}{\\partial #?}","Derivata parziale","Partial derivative"],["∫","\\int #?\\,dx","Integrale","Integral"],["∫ᵇₐ","\\int_{#?}^{#?}#?\\,dx","Integrale definito","Definite integral"],["∬","\\iint #?\\,dA","Integrale doppio","Double integral"],["[F]","\\left[#?\\right]_{#?}^{#?}","Estremi primitiva","Evaluation bar"],["Σ","\\sum_{#?}^{#?}#?","Sommatoria","Summation"],["Π","\\prod_{#?}^{#?}#?","Prodotto","Product"],["aₙ","a_{#?}","Successione","Sequence"],["Δ","\\Delta","Delta","Delta"],["→","\\to","Tende a","Approaches"],["ε","\\varepsilon","Epsilon","Epsilon"]],
  "Funzioni":[["sin","\\sin\\left(#?\\right)","Seno","Sine"],["cos","\\cos\\left(#?\\right)","Coseno","Cosine"],["tan","\\tan\\left(#?\\right)","Tangente","Tangent"],["arcsin","\\arcsin\\left(#?\\right)","Arcoseno","Arcsine"],["arccos","\\arccos\\left(#?\\right)","Arcocoseno","Arccosine"],["arctan","\\arctan\\left(#?\\right)","Arcotangente","Arctangent"],["ln","\\ln\\left(#?\\right)","Logaritmo naturale","Natural log"],["log","\\log_{#?}\\left(#?\\right)","Logaritmo","Logarithm"],["eˣ","e^{#?}","Esponenziale","Exponential"],["f(x)","f\\left(#?\\right)","Funzione","Function"],["f∘g","f\\circ g","Composizione","Composition"],["max","\\max\\left(#?\\right)","Massimo","Maximum"],["min","\\min\\left(#?\\right)","Minimo","Minimum"],["sup","\\sup #?","Estremo superiore","Supremum"],["inf","\\inf #?","Estremo inferiore","Infimum"],["⌊x⌋","\\lfloor#?\\rfloor","Parte intera","Floor"],["⌈x⌉","\\lceil#?\\rceil","Arrotondamento superiore","Ceiling"]],
  "Insiemi e logica":[["ℕ","\\mathbb{N}","Naturali","Naturals"],["ℤ","\\mathbb{Z}","Interi","Integers"],["ℚ","\\mathbb{Q}","Razionali","Rationals"],["ℝ","\\mathbb{R}","Reali","Reals"],["ℂ","\\mathbb{C}","Complessi","Complex"],["∈","\\in","Appartiene","Element of"],["∉","\\notin","Non appartiene","Not element of"],["⊂","\\subset","Sottoinsieme","Subset"],["⊆","\\subseteq","Sottoinsieme uguale","Subset or equal"],["∪","\\cup","Unione","Union"],["∩","\\cap","Intersezione","Intersection"],["∅","\\varnothing","Insieme vuoto","Empty set"],["\\","\\setminus","Differenza","Set difference"],["∀","\\forall","Per ogni","For all"],["∃","\\exists","Esiste","Exists"],["¬","\\neg","Negazione","Not"],["∧","\\land","AND","AND"],["∨","\\lor","OR","OR"],["⇒","\\Rightarrow","Implica","Implies"],["⇔","\\Leftrightarrow","Se e solo se","If and only if"],["↔","\\leftrightarrow","Doppia freccia","Double arrow"],["⊕","\\oplus","XOR","XOR"],["{ }","\\left\\{#?\\right\\}","Insieme","Set braces"]],
  "Matrici e sistemi":[["2×2","\\begin{pmatrix}#?&#?\\\\#?&#?\\end{pmatrix}","Matrice 2 × 2","2 × 2 Matrix"],["3×3","\\begin{pmatrix}#?&#?&#?\\\\#?&#?&#?\\\\#?&#?&#?\\end{pmatrix}","Matrice 3 × 3","3 × 3 Matrix"],["det","\\begin{vmatrix}#?&#?\\\\#?&#?\\end{vmatrix}","Determinante","Determinant"],["casi","\\begin{cases}#?&#?\\\\#?&#?\\end{cases}","Funzione a tratti / sistema","Piecewise / system"],["v⃗","\\vec{#?}","Vettore","Vector"],["‖v‖","\\left\\|#?\\right\\|","Norma","Norm"],["Aᵀ","#?^{T}","Trasposta","Transpose"],["A⁻¹","#?^{-1}","Inversa","Inverse"],["n!","#?!","Fattoriale","Factorial"],["n k","\\binom{#?}{#?}","Coefficiente binomiale","Binomial"],["mod","\\bmod","Modulo","Modulo"],["O(n)","O\\left(#?\\right)","Complessità","Big-O"]],
  "Greco":[["α","\\alpha","Alfa","Alpha"],["β","\\beta","Beta","Beta"],["γ","\\gamma","Gamma","Gamma"],["δ","\\delta","Delta","Delta"],["ε","\\epsilon","Epsilon","Epsilon"],["ζ","\\zeta","Zeta","Zeta"],["η","\\eta","Eta","Eta"],["θ","\\theta","Theta","Theta"],["ι","\\iota","Iota","Iota"],["κ","\\kappa","Kappa","Kappa"],["λ","\\lambda","Lambda","Lambda"],["μ","\\mu","Mu","Mu"],["ν","\\nu","Nu","Nu"],["ξ","\\xi","Xi","Xi"],["π","\\pi","Pi","Pi"],["ρ","\\rho","Rho","Rho"],["σ","\\sigma","Sigma","Sigma"],["τ","\\tau","Tau","Tau"],["φ","\\phi","Phi","Phi"],["χ","\\chi","Chi","Chi"],["ψ","\\psi","Psi","Psi"],["ω","\\omega","Omega","Omega"],["Γ","\\Gamma","Gamma maiuscola","Capital Gamma"],["Δ","\\Delta","Delta maiuscola","Capital Delta"],["Θ","\\Theta","Theta maiuscola","Capital Theta"],["Λ","\\Lambda","Lambda maiuscola","Capital Lambda"],["Σ","\\Sigma","Sigma maiuscola","Capital Sigma"],["Φ","\\Phi","Phi maiuscola","Capital Phi"],["Ω","\\Omega","Omega maiuscola","Capital Omega"]],
  "Probabilità":[["P(A)","P\\left(#?\\right)","Probabilità","Probability"],["P(A|B)","P\\left(#?\\mid#?\\right)","Probabilità condizionata","Conditional probability"],["E[X]","\\mathbb{E}\\left[#?\\right]","Valore atteso","Expected value"],["Var","\\operatorname{Var}\\left(#?\\right)","Varianza","Variance"],["Cov","\\operatorname{Cov}\\left(#?,#?\\right)","Covarianza","Covariance"],["x̄","\\bar{x}","Media campionaria","Sample mean"],["σ²","\\sigma^2","Varianza","Variance"],["n k","\\binom{#?}{#?}","Combinazioni","Combinations"],["n!","#?!","Fattoriale","Factorial"],["∼","\\sim","Distribuito come","Distributed as"],["N","\\mathcal{N}\\left(#?,#?\\right)","Distribuzione normale","Normal distribution"],["P","\\operatorname{Poisson}\\left(#?\\right)","Distribuzione di Poisson","Poisson distribution"]],
  "Geometria e vettori":[["∠","\\angle","Angolo","Angle"],["⊥","\\perp","Perpendicolare","Perpendicular"],["∥","\\parallel","Parallelo","Parallel"],["°","^{\\circ}","Gradi","Degrees"],["∆","\\triangle","Triangolo","Triangle"],["v⃗","\\vec{#?}","Vettore","Vector"],["‖v‖","\\left\\|#?\\right\\|","Norma","Norm"],["·","\\cdot","Prodotto scalare","Dot product"],["×","\\times","Prodotto vettoriale","Cross product"],["∇","\\nabla","Gradiente","Gradient"],["∇²","\\nabla^2","Laplaciano","Laplacian"],["∂","\\partial","Derivata parziale","Partial derivative"],["[a,b]","\\left[#?,#?\\right]","Intervallo chiuso","Closed interval"],["(a,b)","\\left(#?,#?\\right)","Intervallo aperto","Open interval"]]
};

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
    ready:"Scrivi nel foglio o trascina un elemento nel punto desiderato.",
    recoveryText:"Trovata una bozza salvata automaticamente.",
    recoveryRestore:"Ripristina",recoveryDiscard:"Scarta",
    draftSaved:"Bozza salvata",draftRestored:"Bozza ripristinata.",draftDiscarded:"Bozza eliminata.",
    formulas:n=>n+" formule",pages:n=>n+" pag.",pageBreak:n=>"Pagina "+n,
    headingDefault:"Titolo",exercisePrefix:"Esercizio ",
    mathAria:"Formula matematica",dragGrip:"Trascina formula",
    dropFileErr:"Trascina un elemento della barra, non un file.",
    moved:"Formula spostata.",incompleteErr:"Completa la formula prima di esportare.",
    invalidFmt:"Formato progetto non valido.",invalidFormula:"Formula non valida.",tooLarge:"Foglio troppo grande.",
    opened:"Foglio aperto.",needNpp:"Apri l'editor dentro Notepad++.",
    confirmOpen:"Aprire un altro foglio? Salva prima le modifiche.",emptySheet:"Il foglio è vuoto.",
    startErr:"Errore di avvio: ",
    keyLeft:"Sposta a sinistra",keyRight:"Sposta a destra",keyBack:"Cancella",keyEnter:"Torna al testo",
    tabs:{"Base":"Base","Analisi":"Analisi","Funzioni":"Funzioni","Insiemi e logica":"Insiemi e logica","Matrici e sistemi":"Matrici e sistemi","Greco":"Greco","Probabilità":"Probabilità","Geometria e vettori":"Geometria e vettori"},
    keyGroups:{"123":"123","Analisi":"Analisi","Funzioni":"Funzioni","Simboli":"Simboli","Greco":"Greco","Matrici":"Matrici"},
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
    ready:"Type on the sheet or drag an element into position.",
    recoveryText:"An autosaved draft was found.",
    recoveryRestore:"Restore",recoveryDiscard:"Discard",
    draftSaved:"Draft saved",draftRestored:"Draft restored.",draftDiscarded:"Draft discarded.",
    formulas:n=>n+(n===1?" formula":" formulas"),pages:n=>n+(n===1?" pg.":" pgs."),pageBreak:n=>"Page "+n,
    headingDefault:"Heading",exercisePrefix:"Exercise ",
    mathAria:"Math formula",dragGrip:"Drag formula",
    dropFileErr:"Drag an element from the toolbar, not a file.",
    moved:"Formula moved.",incompleteErr:"Complete the formula before exporting.",
    invalidFmt:"Invalid project format.",invalidFormula:"Invalid formula.",tooLarge:"Worksheet too large.",
    opened:"Worksheet opened.",needNpp:"Open the editor inside Notepad++.",
    confirmOpen:"Open another worksheet? Save your changes first.",emptySheet:"The worksheet is empty.",
    startErr:"Startup error: ",
    keyLeft:"Move left",keyRight:"Move right",keyBack:"Delete",keyEnter:"Return to text",
    tabs:{"Base":"Basic","Analisi":"Calculus","Funzioni":"Functions","Insiemi e logica":"Sets & Logic","Matrici e sistemi":"Matrices","Greco":"Greek","Probabilità":"Probability","Geometria e vettori":"Geometry & Vectors"},
    keyGroups:{"123":"123","Analisi":"Calculus","Funzioni":"Functions","Simboli":"Symbols","Greco":"Greek","Matrici":"Matrices"},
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

const ns="http://www.w3.org/1998/Math/MathML",mime="application/x-neromath-tool",moveMime="application/x-neromath-move";
const STORAGE_DRAFT="neromath.autosave.v2",STORAGE_LANG="neromath.lang",STORAGE_THEME="neromath.theme",STORAGE_ZOOM="neromath.zoom";
const A4_HEIGHT_PX=297*96/25.4, MAX_HOST_BYTES=1048576;

const mathSpec=inline=>({
  inline,group:inline?"inline":"block",atom:true,selectable:true,draggable:true,
  attrs:{latex:{default:""},id:{default:""}},
  toDOM(node){return [inline?"span":"div",{"data-neromath":inline?"inline":"block","data-latex":node.attrs.latex,"data-mathid":node.attrs.id},node.attrs.latex];},
  parseDOM:[{tag:(inline?"span":"div")+"[data-neromath='"+(inline?"inline":"block")+"']",getAttrs:el=>({latex:String(el.getAttribute("data-latex")||"").slice(0,16000),id:uid()})}]
});
let nodes=addListNodes(basic.spec.nodes.remove("image"),"paragraph block*","block").addBefore("text","math_inline",mathSpec(true)).append({math_block:mathSpec(false)});
let marks=basic.spec.marks.remove("link").append({underline:{parseDOM:[{tag:"u"}],toDOM(){return ["u",0];}}});
const schema=new Schema({nodes,marks});

let view,activeMath=null,dirty=false,seq=0,category="Base",activeKeyGroup="123",lang="it",autosaveTimer=null,pendingDraft=null;
const feedback=document.getElementById("feedback"),counter=document.getElementById("count"),pagesEl=document.getElementById("pages"),autosaveEl=document.getElementById("autosave-state"),pageGuides=document.getElementById("page-guides");
const recoveryBanner=document.getElementById("recovery-banner"),recoveryText=document.getElementById("recovery-text");
const T=()=>i18n[lang]||i18n.it;
const report=(message,type="")=>{feedback.textContent=message;feedback.className=type;};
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
    else if(n.type.name==="horizontal_rule")found=true;
  });
  return found;
}

function refreshPagination(){
  if(!view||!pageGuides||!pagesEl)return;
  const paper=document.querySelector(".paper");
  const ed=view.dom;
  if(!paper||!ed)return;
  const paddingPx=36*96/25.4;
  const contentHeight=ed.scrollHeight+paddingPx;
  const pages=Math.max(1,Math.ceil((contentHeight-2)/A4_HEIGHT_PX));
  paper.style.minHeight=(pages*297)+"mm";
  pagesEl.textContent=T().pages(pages);
  const guides=[];
  for(let p=2;p<=pages;p++){
    const g=document.createElement("div");
    g.className="a4-page-break";
    g.style.top=((p-1)*297)+"mm";
    const lbl=document.createElement("span");
    lbl.textContent=T().pageBreak(p);
    g.append(lbl);
    guides.push(g);
  }
  pageGuides.replaceChildren(...guides);
}

function refreshCount(){
  if(!view)return;
  let formulas=0;
  view.state.doc.descendants(n=>{if(n.type.name.startsWith("math_"))formulas++;});
  counter.textContent=T().formulas(formulas);
  refreshPagination();
}

function sendHost(kind,payload){
  const message=kind+"|"+payload;
  if(new TextEncoder().encode(message).length>MAX_HOST_BYTES){
    report(lang==="it"?"Documento troppo grande per il salvataggio (limite 1 MiB).":"Document exceeds the 1 MiB save limit.","error");
    return false;
  }
  window.chrome.webview.postMessage(message);
  return true;
}
function scheduleAutosave(){
  if(autosaveTimer)clearTimeout(autosaveTimer);
  autosaveTimer=setTimeout(runAutosave,1200);
}

function runAutosave(){
  autosaveTimer=null;
  if(!view||!dirty||pendingDraft)return;
  if(!hasContent(view.state.doc)){clearDraft();return;}
  const payload=JSON.stringify(project());
  if(new TextEncoder().encode(payload).length>MAX_HOST_BYTES){report(lang==="it"?"Bozza troppo grande (limite 1 MiB).":"Draft too large for autosave.","error");return;}
  storageSet(STORAGE_DRAFT,payload);
  if(window.chrome?.webview){
    sendHost("autosave",payload);
  }else if(autosaveEl){
    autosaveEl.textContent=T().draftSaved;
  }
}

function clearDraft(){
  if(autosaveTimer){clearTimeout(autosaveTimer);autosaveTimer=null;}
  pendingDraft=null;
  storageDel(STORAGE_DRAFT);
  if(recoveryBanner)recoveryBanner.hidden=true;
  if(autosaveEl)autosaveEl.textContent="";
  if(window.chrome?.webview)window.chrome.webview.postMessage("clearautosave|1");
}

function offerRecovery(raw){
  if(!raw||typeof raw!=="string")return;
  try{
    const parsed=JSON.parse(raw.replace(/^\uFEFF/,""));
    if(parsed.version!==2||!parsed.doc)return;
    const doc=schema.nodeFromJSON(parsed.doc);
    doc.check();
    if(!hasContent(doc))return;
    pendingDraft=raw;
    if(recoveryText)recoveryText.textContent=T().recoveryText;
    if(recoveryBanner)recoveryBanner.hidden=false;
  }catch{}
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

class MathView {
  constructor(node,v,getPos){
    this.node=node;this.view=v;this.getPos=getPos;
    this.dom=document.createElement(node.type.name==="math_inline"?"span":"div");
    this.dom.className="math-node "+(node.type.name==="math_inline"?"inline-math":"block-math");
    this.dom.contentEditable="false";this.dom.dataset.mathid=node.attrs.id;
    this.field=document.createElement("math-field");
    this.field.mathVirtualKeyboardPolicy="manual";
    this.field.setAttribute("aria-label",T().mathAria);
    this.field.value=node.attrs.latex||"";
    this.grip=document.createElement("span");
    this.grip.className="math-grip";this.grip.textContent="⠿";this.grip.title=T().dragGrip;this.grip.draggable=true;
    this.dom.append(this.grip,this.field);
    this.field.addEventListener("focusin",()=>{activeMath=this;});
    this.field.addEventListener("input",()=>{
      let p;try{p=this.getPos();}catch{return;}
      if(typeof p!=="number")return;
      const current=v.state.doc.nodeAt(p);
      if(!current||current.type!==this.node.type)return;
      const value=this.field.value;
      if(current.attrs.latex!==value&&value.length<=16000)v.dispatch(v.state.tr.setNodeMarkup(p,null,{...current.attrs,latex:value}));
    });
    this.field.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();this.leave();}});
    this.field.addEventListener("move-out",e=>{if(e.detail?.direction==="forward"||e.detail?.direction==="right"){e.preventDefault();this.leave();}});
    this.grip.addEventListener("dragstart",e=>{let p;try{p=this.getPos();}catch{return;}e.dataTransfer.setData(moveMime,JSON.stringify({id:this.node.attrs.id,pos:p}));e.dataTransfer.effectAllowed="move";e.stopPropagation();});
    this.dom.addEventListener("dragover",e=>{if([...e.dataTransfer.types].includes(mime)){e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect="copy";}});
    this.dom.addEventListener("drop",e=>{const x=parseTool(e.dataTransfer);if(x?.kind==="symbol"){e.preventDefault();e.stopPropagation();this.field.focus();this.field.insert(x.latex,{selectionMode:"placeholder"});}});
  }
  update(node){
    if(node.type!==this.node.type)return false;
    this.node=node;this.dom.dataset.mathid=node.attrs.id;
    if(this.field.value!==node.attrs.latex)this.field.setValue(node.attrs.latex,{silenceNotifications:true});
    return true;
  }
  selectNode(){this.dom.classList.add("ProseMirror-selectednode");}
  deselectNode(){this.dom.classList.remove("ProseMirror-selectednode");}
  stopEvent(e){return e.target===this.field||this.field.contains(e.target)||e.composedPath?.().includes(this.field)||e.target===this.grip;}
  ignoreMutation(){return true;}
  destroy(){if(activeMath===this)activeMath=null;}
  leave(){
    let p;try{p=this.getPos();}catch{return;}
    if(typeof p!=="number")return;
    activeMath=null;
    let tr=this.view.state.tr;let end=p+this.node.nodeSize;
    if(end===tr.doc.content.size||!tr.doc.resolve(end).parent.inlineContent){
      if(this.node.type.name==="math_block"&&end===tr.doc.content.size){tr.insert(end,schema.nodes.paragraph.create());end++;}
    }
    tr.setSelection(Selection.near(tr.doc.resolve(Math.min(end,tr.doc.content.size)),1));
    this.view.dispatch(tr);this.view.focus();
  }
}

function parseTool(dt){
  try{
    let obj=JSON.parse(dt.getData(mime)||"null");
    if(!obj||!["symbol","math-block","heading","exercise","rule","paragraph"].includes(obj.kind))return null;
    if(obj.kind==="symbol"&&typeof obj.latex!=="string")return null;
    if(obj.latex&&obj.latex.length>16000)return null;
    return obj;
  }catch{return null;}
}

function insertTool(spec,pos=null){
  if(!view||!spec)return;
  if(spec.kind==="symbol"&&pos===null&&activeMath&&activeMath.dom.isConnected){
    activeMath.field.focus();activeMath.field.insert(spec.latex,{selectionMode:"placeholder"});return;
  }
  const s=view.state;let tr=s.tr;
  if(pos!==null){activeMath=null;tr.setSelection(Selection.near(tr.doc.resolve(Math.min(Math.max(0,pos),tr.doc.content.size)),1));}
  let node,id;
  if(spec.kind==="symbol"||spec.kind==="math-block"){
    id=uid();
    node=schema.nodes[spec.kind==="symbol"?"math_inline":"math_block"].create({id,latex:spec.kind==="symbol"?safeLatex(spec.latex):""});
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
      if(spec.kind==="symbol"&&safeLatex(spec.latex).includes("#?")){el.value="";el.insert(spec.latex,{selectionMode:"placeholder"});}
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

function makeState(doc){
  return EditorState.create({
    schema,
    doc:doc||schema.nodes.doc.create(null,[schema.nodes.paragraph.create()]),
    plugins:[
      uniqueMathIdPlugin,
      history(),
      keymap({
        "Mod-z":undo,"Mod-y":redo,"Mod-Shift-z":redo,
        "Mod-b":toggleMark(schema.marks.strong),
        "Mod-i":toggleMark(schema.marks.em),
        "Mod-u":toggleMark(schema.marks.underline),
        "Mod-Alt-1":setBlockType(schema.nodes.heading,{level:1}),
        "Mod-Alt-2":setBlockType(schema.nodes.heading,{level:2}),
        "Enter":chainCommands(splitListItem(schema.nodes.list_item),baseKeymap.Enter),
        "Tab":sinkListItem(schema.nodes.list_item),
        "Shift-Tab":liftListItem(schema.nodes.list_item)
      }),
      keymap(baseKeymap)
    ]
  });
}

function createView(doc){
  if(view){view.updateState(makeState(doc));activeMath=null;refreshCount();return;}
  view=new EditorView(document.getElementById("editor"),{
    state:makeState(doc),
    nodeViews:{math_inline:(n,v,p)=>new MathView(n,v,p),math_block:(n,v,p)=>new MathView(n,v,p)},
    dispatchTransaction(tr){
      view.updateState(view.state.apply(tr));
      if(tr.docChanged){
        dirty=true;
        if(autosaveEl)autosaveEl.textContent="";
        scheduleAutosave();
      }
      refreshCount();
    },
    handleDrop,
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

function renderPalette(){
  const keys=Object.keys(groups);
  const tabsEl=document.getElementById("tabs");
  tabsEl.replaceChildren(...keys.map((k,idx)=>{
    const label=T().tabs[k]||k;
    const b=button(label,label,()=>{category=k;renderPalette();});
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
        category=keys[next];
        renderPalette();
        tabsEl.children[next]?.focus();
      }
    });
    return b;
  }));
  document.getElementById("palette").replaceChildren(...groups[category].map(item=>{
    const [label,latex]=item,tip=tipOf(item),spec={kind:"symbol",latex};
    const b=button(label,tip,()=>insertTool(spec),spec);
    if(label==="frac"){
      const f=document.createElement("span");f.className="fraction";
      for(const x of ["a","b"]){const s=document.createElement("span");s.textContent=x;f.append(s);}
      b.replaceChildren(f);
    }
    return b;
  }));
}

function run(cmd){activeMath=null;if(cmd(view.state,view.dispatch,view))view.focus();}

function withMarks(n){
  let out=n.text||"";
  for(const m of n.marks){
    if(m.type.name==="strong")out="**"+out+"**";
    if(m.type.name==="em")out="*"+out+"*";
    if(m.type.name==="underline")out="<u>"+out+"</u>";
    if(m.type.name==="code")out="`"+out+"`";
  }
  return out;
}

function inlineText(n){
  let text="";
  n.forEach(x=>{
    if(x.isText)text+=withMarks(x);
    else if(x.type.name==="math_inline"){
      const l=x.attrs.latex;
      if(l.includes("\\placeholder")||l.includes("#?"))throw new Error(T().incompleteErr);
      if(l.trim())text+="$"+l+"$";
    }else if(x.type.name==="hard_break")text+="  \n";
  });
  return text;
}

function markdownNode(n){
  const name=n.type.name;
  if(name==="heading")return "#".repeat(n.attrs.level)+" "+inlineText(n);
  if(name==="paragraph")return inlineText(n);
  if(name==="math_block"){
    const l=n.attrs.latex;
    if(l.includes("\\placeholder")||l.includes("#?"))throw new Error(T().incompleteErr);
    return l.trim()?"$$\n"+l+"\n$$":"";
  }
  if(name==="horizontal_rule")return "---";
  if(name==="code_block")return "~~~\n"+n.textContent+"\n~~~";
  if(name==="blockquote")return [...Array(n.childCount)].map((_,i)=>markdownNode(n.child(i))).join("\n").split("\n").map(l=>"> "+l).join("\n");
  if(name==="bullet_list"||name==="ordered_list"){
    let lines=[];
    n.forEach((li,_off,i)=>lines.push((name==="ordered_list"?(n.attrs.order+i)+". ":"- ")+[...Array(li.childCount)].map((_,j)=>markdownNode(li.child(j))).join("\n").replace(/\n/g,"\n  ")));
    return lines.join("\n");
  }
  return n.textContent;
}

function markdown(){
  let blocks=[];
  view.state.doc.forEach(n=>{const m=markdownNode(n);if(m!==""||n.type.name==="paragraph")blocks.push(m);});
  return blocks.join("\n\n")+"\n";
}

function project(){return {version:2,doc:view.state.doc.toJSON()};}
function oldInline(pieces){return pieces.map(p=>p.kind==="math"?schema.nodes.math_inline.create({id:uid(),latex:safeLatex(p.value)}):p.value?schema.text(String(p.value)):null).filter(Boolean);}

function importProject(raw,silent=false){
  try{
    const data=JSON.parse(raw.replace(/^\uFEFF/,""));
    let doc;
    if(data.version===2){doc=schema.nodeFromJSON(data.doc);doc.check();}
    else if(data.version===1&&Array.isArray(data.rows)){
      const blocks=[];
      if(data.title)blocks.push(schema.nodes.heading.create({level:1},schema.text(String(data.title))));
      for(const r of data.rows){
        if(r.kind==="math")blocks.push(schema.nodes.math_block.create({id:uid(),latex:safeLatex(r.value)}));
        else if(r.kind==="mixed")blocks.push(schema.nodes.paragraph.create(null,oldInline(r.pieces||[])));
        else if(r.kind==="section")blocks.push(schema.nodes.heading.create({level:2},r.value?schema.text(String(r.value)):null));
        else blocks.push(schema.nodes.paragraph.create(null,r.value?schema.text(String(r.value)):null));
      }
      doc=schema.nodes.doc.create(null,blocks.length?blocks:[schema.nodes.paragraph.create()]);
    }else throw new Error(T().invalidFmt);
    let count=0;
    doc.descendants(n=>{count++;if(n.type.name.startsWith("math_")&&(typeof n.attrs.id!=="string"||!n.attrs.id||typeof n.attrs.latex!=="string"||n.attrs.latex.length>16000))throw new Error(T().invalidFormula);});
    if(count>10000)throw new Error(T().tooLarge);
    createView(doc);
    // Deduplicate any repeated math IDs inside imported JSON
    const seen=new Set();let fixTr=null;
    view.state.doc.descendants((n,pos)=>{
      if(!n.type.name.startsWith("math_"))return;
      if(seen.has(n.attrs.id)){if(!fixTr)fixTr=view.state.tr;const f=uid();seen.add(f);fixTr.setNodeMarkup(pos,null,{...n.attrs,id:f});}
      else seen.add(n.attrs.id);
    });
    if(fixTr)view.updateState(view.state.apply(fixTr));
    dirty=false;
    if(!silent)report(T().opened,"success");
    preparePrint();
    return true;
  }catch(e){report(e.message,"error");return false;}
}

const allowedMath=new Set(["math","mrow","mi","mn","mo","mtext","mspace","mfrac","msqrt","mroot","msup","msub","msubsup","mover","munder","munderover","mtable","mtr","mtd","mfenced","menclose","mstyle","mpadded","mphantom","mmultiscripts","mprescripts","none","semantics","merror"]);
const attrs=new Set(["mathvariant","stretchy","accent","accentunder","mathsize","columnalign","rowalign","displaystyle","scriptlevel","linethickness","fence","separator","form","lspace","rspace","notation","align","columnspacing","rowspacing","width","height","depth","movablelimits"]);
function cleanMath(n){if(n.nodeType===3)return document.createTextNode(n.nodeValue);if(n.nodeType!==1||!allowedMath.has(n.localName))return null;const el=document.createElementNS(ns,n.localName);for(const a of n.attributes)if(attrs.has(a.localName))el.setAttribute(a.localName,a.value);for(const child of n.childNodes){const x=cleanMath(child);if(x)el.append(x);}return el;}
function staticMath(n){
  const out=document.createElement(n.type.name==="math_inline"?"span":"div");
  out.className="static-math "+(n.type.name==="math_inline"?"static-inline":"static-block");
  try{
    const f=view.dom.querySelector('[data-mathid="'+CSS.escape(n.attrs.id)+'"] math-field');
    if(!f)throw new Error("missing");
    let m=f.getValue("math-ml");
    if(!m.trim().startsWith("<math"))m='<math xmlns="'+ns+'">'+m+'</math>';
    const p=new DOMParser().parseFromString(m,"application/xml"),math=cleanMath(p.documentElement);
    if(!math||math.localName!=="math")throw new Error("MathML");
    math.setAttribute("display",n.type.name==="math_inline"?"inline":"block");
    out.append(math);
  }catch{out.textContent=n.attrs.latex;}
  return out;
}
function printNode(n){
  if(n.isText){
    let e=document.createTextNode(n.text);
    for(const m of n.marks){const wrap=document.createElement({strong:"strong",em:"em",underline:"u",code:"code"}[m.type.name]||"span");wrap.append(e);e=wrap;}
    return e;
  }
  if(n.type.name.startsWith("math_"))return staticMath(n);
  const tags={paragraph:"p",heading:"h"+n.attrs.level,horizontal_rule:"hr",hard_break:"br",ordered_list:"ol",bullet_list:"ul",list_item:"li",blockquote:"blockquote",code_block:"pre",doc:"div"};
  const el=document.createElement(tags[n.type.name]||"div");
  if(n.type.name==="ordered_list")el.start=n.attrs.order;
  n.forEach(child=>el.append(printNode(child)));
  if(n.type.name==="paragraph"&&!n.childCount)el.append(document.createElement("br"));
  return el;
}
function preparePrint(){if(!view)return;const dest=document.getElementById("printDocument");dest.replaceChildren(printNode(view.state.doc));}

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

function native(kind){
  try{
    if(!window.chrome?.webview){report(T().needNpp,"error");return;}
    if(kind==="expand"){window.chrome.webview.postMessage("expand|1");return;}
    if(kind==="loadproject"){if((dirty||pendingDraft)&&!confirm(T().confirmOpen))return;window.chrome.webview.postMessage("loadproject|1");return;}
    if(kind==="saveproject"){if(pendingDraft&&!confirm(T().confirmOpen))return;sendHost("saveproject",JSON.stringify(project()));return;}
    const text=markdown();
    if(!text.trim()){report(T().emptySheet,"error");return;}
    if(kind==="pdf")preparePrint();
    window.mathVirtualKeyboard?.hide();
    sendHost(kind,kind==="pdf"?"1":text);
  }catch(e){report(e.message,"error");}
}

window.loadProject=importProject;
window.addEventListener("beforeprint",preparePrint);

customElements.whenDefined("math-field").then(()=>{
  const keyPanel=document.getElementById("keypanel"),workarea=document.getElementById("workarea"),keyToggle=document.getElementById("keyboard"),keyGrid=document.getElementById("keygrid"),keyGroups=document.getElementById("keygroups");
  const numbers=[["7","7","Sette","Seven"],["8","8","Otto","Eight"],["9","9","Nove","Nine"],["÷","\\div","Divisione","Divide"],["4","4","Quattro","Four"],["5","5","Cinque","Five"],["6","6","Sei","Six"],["×","\\times","Moltiplicazione","Multiply"],["1","1","Uno","One"],["2","2","Due","Two"],["3","3","Tre","Three"],["−","-","Meno","Minus"],["0","0","Zero","Zero"],[".",".","Punto","Decimal point"],["=","=","Uguale","Equals"],["+","+","Più","Plus"],["frac","\\frac{#?}{#?}","Frazione","Fraction"],["√","\\sqrt{#?}","Radice","Square root"],["x²","#?^{2}","Quadrato","Square"],["xⁿ","#?^{#?}","Potenza","Power"],["(","(","Parentesi aperta","Left parenthesis"],[")",")","Parentesi chiusa","Right parenthesis"],["π","\\pi","Pi greco","Pi"],["∞","\\infty","Infinito","Infinity"]];
  const keyboardGroups={"123":numbers,"Analisi":groups.Analisi,"Funzioni":groups.Funzioni,"Simboli":groups["Insiemi e logica"],"Greco":groups.Greco,"Matrici":groups["Matrici e sistemi"]};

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
    const textMap={
      loadproject:t.loadproject,saveproject:t.saveproject,save:t.save,pdf:t.pdf,sheet:t.sheet,expand:t.expand,
      "lbl-theme":t.lblTheme,"lbl-zoom":t.lblZoom,"lbl-lang":t.lblLang,
      bullets:t.bullets,numbers:t.numbers,title:t.title,exercise:t.exercise,line:t.line,paragraph:t.paragraph,
      mathinline:t.mathinline,mathblock:t.mathblock,keyboard:t.keyboard,
      "keyhead-title":t.keyheadTitle,
      "recovery-text":t.recoveryText,"recovery-restore":t.recoveryRestore,"recovery-discard":t.recoveryDiscard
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
    renderPalette();
    if(!keyPanel.hidden)renderKeys(activeKeyGroup);
    refreshCount();
    if(!dirty&&!feedback.className)report(t.ready);
  }

  createView();
  const savedLang=storageGet(STORAGE_LANG);
  applyLang(savedLang==="en"?"en":"it");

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

  keyToggle.addEventListener("click",()=>showKeys(keyPanel.hidden));
  document.getElementById("closekeys").addEventListener("click",()=>showKeys(false));
  for(const id of ["saveproject","loadproject","save","pdf","sheet","expand"])document.getElementById(id).addEventListener("click",()=>native(id));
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

  document.getElementById("recovery-restore")?.addEventListener("click",()=>{
    if(!pendingDraft)return;
    if(dirty&&!confirm(T().confirmOpen))return;
    const raw=pendingDraft;
    if(!importProject(raw,true))return;
    pendingDraft=null;
    if(recoveryBanner)recoveryBanner.hidden=true;
    dirty=true;
    scheduleAutosave();
    report(T().draftRestored,"success");
  });
  document.getElementById("recovery-discard")?.addEventListener("click",()=>{
    clearDraft();
    if(dirty)scheduleAutosave();
    report(T().draftDiscarded);
  });

  // Global keyboard shortcuts (work whether focus is in text or a math field)
  document.addEventListener("keydown",e=>{
    const mod=e.ctrlKey||e.metaKey;
    if(mod&&!e.altKey){
      const k=e.key.toLowerCase();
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
      if(state==="load"){if(importProject(msg))clearDraft();return;}
      if(state==="restore"){offerRecovery(msg);return;}
      if(state==="norestore"){
        const local=storageGet(STORAGE_DRAFT);
        if(local)offerRecovery(local);
        return;
      }
      if(state==="autosaved"){if(autosaveEl)autosaveEl.textContent=T().draftSaved;return;}
      if(state==="theme"){const [bg,fg]=msg.split("|");if(document.getElementById("theme").value==="notepad")setTheme("notepad",bg,fg);return;}
      if(state==="ok"&&msg==="Foglio modificabile salvato."){dirty=false;clearDraft();}
      const localized=(T().hostMap&&T().hostMap[msg])||msg;
      report(localized,state==="ok"?"success":"error");
    });
    window.chrome.webview.postMessage("restore|1");
  }else{
    const local=storageGet(STORAGE_DRAFT);
    if(local)offerRecovery(local);
  }

  window.addEventListener("resize",refreshPagination);
  window.addEventListener("pagehide",runAutosave);
  window.NeroMathQA={project,markdown,preparePrint,importProject,runAutosave,clearDraft,applyLang,refreshPagination};
}).catch(e=>report(T().startErr+e.message,"error"));
