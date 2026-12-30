import {Schema,DOMParser as PMParser} from "prosemirror-model";
import {EditorState,Selection,TextSelection,NodeSelection} from "prosemirror-state";
import {EditorView} from "prosemirror-view";
import {schema as basic} from "prosemirror-schema-basic";
import {addListNodes,wrapInList,splitListItem,liftListItem,sinkListItem} from "prosemirror-schema-list";
import {baseKeymap,toggleMark,setBlockType,wrapIn,chainCommands,exitCode} from "prosemirror-commands";
import {keymap} from "prosemirror-keymap";
import {history,undo,redo} from "prosemirror-history";

const groups={"Base":[["frac","\\frac{#?}{#?}","Frazione"],["√","\\sqrt{#?}","Radice quadrata"],["ⁿ√","\\sqrt[#?]{#?}","Radice n-esima"],["xⁿ","#?^{#?}","Potenza"],["xₙ","#?_{#?}","Pedice"],["±","\\pm","Più o meno"],["×","\\times","Moltiplicazione"],["÷","\\div","Divisione"],["·","\\cdot","Prodotto"],["( )","\\left(#?\\right)","Parentesi"],["[ ]","\\left[#?\\right]","Quadre"],["|x|","\\left|#?\\right|","Valore assoluto"],["∞","\\infty","Infinito"],["π","\\pi","Pi greco"],["≤","\\le","Minore uguale"],["≥","\\ge","Maggiore uguale"],["≠","\\ne","Diverso"],["≈","\\approx","Approssimativamente"],["…","\\ldots","Puntini"]],"Analisi":[["lim","\\lim_{#?\\to #?}#?","Limite"],["lim⁺","\\lim_{#?\\to #?^+}#?","Limite destro"],["lim⁻","\\lim_{#?\\to #?^-}#?","Limite sinistro"],["x→∞","\\lim_{x\\to\\infty}#?","Limite infinito"],["f′","f'\\left(#?\\right)","Derivata prima"],["f″","f''\\left(#?\\right)","Derivata seconda"],["d/dx","\\frac{d}{dx}#?","Derivata"],["dy/dx","\\frac{dy}{dx}","Derivata di y"],["∂","\\frac{\\partial #?}{\\partial #?}","Derivata parziale"],["∫","\\int #?\\,dx","Integrale"],["∫ᵇₐ","\\int_{#?}^{#?}#?\\,dx","Integrale definito"],["∬","\\iint #?\\,dA","Integrale doppio"],["[F]","\\left[#?\\right]_{#?}^{#?}","Estremi primitiva"],["Σ","\\sum_{#?}^{#?}#?","Sommatoria"],["Π","\\prod_{#?}^{#?}#?","Prodotto"],["aₙ","a_{#?}","Successione"],["Δ","\\Delta","Delta"],["→","\\to","Tende a"],["ε","\\varepsilon","Epsilon"]],"Funzioni":[["sin","\\sin\\left(#?\\right)","Seno"],["cos","\\cos\\left(#?\\right)","Coseno"],["tan","\\tan\\left(#?\\right)","Tangente"],["arcsin","\\arcsin\\left(#?\\right)","Arcoseno"],["arccos","\\arccos\\left(#?\\right)","Arcocoseno"],["arctan","\\arctan\\left(#?\\right)","Arcotangente"],["ln","\\ln\\left(#?\\right)","Logaritmo naturale"],["log","\\log_{#?}\\left(#?\\right)","Logaritmo"],["eˣ","e^{#?}","Esponenziale"],["f(x)","f\\left(#?\\right)","Funzione"],["f∘g","f\\circ g","Composizione"],["max","\\max\\left(#?\\right)","Massimo"],["min","\\min\\left(#?\\right)","Minimo"],["sup","\\sup #?","Estremo superiore"],["inf","\\inf #?","Estremo inferiore"],["⌊x⌋","\\lfloor#?\\rfloor","Parte intera"],["⌈x⌉","\\lceil#?\\rceil","Arrotondamento superiore"]],"Insiemi e logica":[["ℕ","\\mathbb{N}","Naturali"],["ℤ","\\mathbb{Z}","Interi"],["ℚ","\\mathbb{Q}","Razionali"],["ℝ","\\mathbb{R}","Reali"],["ℂ","\\mathbb{C}","Complessi"],["∈","\\in","Appartiene"],["∉","\\notin","Non appartiene"],["⊂","\\subset","Sottoinsieme"],["⊆","\\subseteq","Sottoinsieme uguale"],["∪","\\cup","Unione"],["∩","\\cap","Intersezione"],["∅","\\varnothing","Insieme vuoto"],["\\","\\setminus","Differenza"],["∀","\\forall","Per ogni"],["∃","\\exists","Esiste"],["¬","\\neg","Negazione"],["∧","\\land","AND"],["∨","\\lor","OR"],["⇒","\\Rightarrow","Implica"],["⇔","\\Leftrightarrow","Se e solo se"],["↔","\\leftrightarrow","Doppia freccia"],["⊕","\\oplus","XOR"],["{ }","\\left\\{#?\\right\\}","Insieme"]],"Matrici e sistemi":[["2×2","\\begin{pmatrix}#?&#?\\\\#?&#?\\end{pmatrix}","Matrice 2 × 2"],["3×3","\\begin{pmatrix}#?&#?&#?\\\\#?&#?&#?\\\\#?&#?&#?\\end{pmatrix}","Matrice 3 × 3"],["det","\\begin{vmatrix}#?&#?\\\\#?&#?\\end{vmatrix}","Determinante"],["casi","\\begin{cases}#?&#?\\\\#?&#?\\end{cases}","Funzione a tratti / sistema"],["v⃗","\\vec{#?}","Vettore"],["‖v‖","\\left\\|#?\\right\\|","Norma"],["Aᵀ","#?^{T}","Trasposta"],["A⁻¹","#?^{-1}","Inversa"],["n!","#?!","Fattoriale"],["n k","\\binom{#?}{#?}","Coefficiente binomiale"],["mod","\\bmod","Modulo"],["O(n)","O\\left(#?\\right)","Complessità"]],"Greco":[["α","\\alpha","Alfa"],["β","\\beta","Beta"],["γ","\\gamma","Gamma"],["δ","\\delta","Delta"],["ε","\\epsilon","Epsilon"],["ζ","\\zeta","Zeta"],["η","\\eta","Eta"],["θ","\\theta","Theta"],["ι","\\iota","Iota"],["κ","\\kappa","Kappa"],["λ","\\lambda","Lambda"],["μ","\\mu","Mu"],["ν","\\nu","Nu"],["ξ","\\xi","Xi"],["π","\\pi","Pi"],["ρ","\\rho","Rho"],["σ","\\sigma","Sigma"],["τ","\\tau","Tau"],["φ","\\phi","Phi"],["χ","\\chi","Chi"],["ψ","\\psi","Psi"],["ω","\\omega","Omega"],["Γ","\\Gamma","Gamma maiuscola"],["Δ","\\Delta","Delta maiuscola"],["Θ","\\Theta","Theta maiuscola"],["Λ","\\Lambda","Lambda maiuscola"],["Σ","\\Sigma","Sigma maiuscola"],["Φ","\\Phi","Phi maiuscola"],["Ω","\\Omega","Omega maiuscola"]],"Probabilità":[["P(A)","P\\left(#?\\right)","Probabilità"],["P(A|B)","P\\left(#?\\mid#?\\right)","Probabilità condizionata"],["E[X]","\\mathbb{E}\\left[#?\\right]","Valore atteso"],["Var","\\operatorname{Var}\\left(#?\\right)","Varianza"],["Cov","\\operatorname{Cov}\\left(#?,#?\\right)","Covarianza"],["x̄","\\bar{x}","Media campionaria"],["σ²","\\sigma^2","Varianza"],["n k","\\binom{#?}{#?}","Combinazioni"],["n!","#?!","Fattoriale"],["∼","\\sim","Distribuito come"],["N","\\mathcal{N}\\left(#?,#?\\right)","Distribuzione normale"],["P","\\operatorname{Poisson}\\left(#?\\right)","Distribuzione di Poisson"]],"Geometria e vettori":[["∠","\\angle","Angolo"],["⊥","\\perp","Perpendicolare"],["∥","\\parallel","Parallelo"],["°","^{\\circ}","Gradi"],["∆","\\triangle","Triangolo"],["v⃗","\\vec{#?}","Vettore"],["‖v‖","\\left\\|#?\\right\\|","Norma"],["·","\\cdot","Prodotto scalare"],["×","\\times","Prodotto vettoriale"],["∇","\\nabla","Gradiente"],["∇²","\\nabla^2","Laplaciano"],["∂","\\partial","Derivata parziale"],["[a,b]","\\left[#?,#?\\right]","Intervallo chiuso"],["(a,b)","\\left(#?,#?\\right)","Intervallo aperto"]]};

const ns="http://www.w3.org/1998/Math/MathML",mime="application/x-neromath-tool", moveMime="application/x-neromath-move";
const mathSpec=inline=>({
 inline,group:inline?"inline":"block",atom:true,selectable:true,draggable:true,
 attrs:{latex:{default:""},id:{default:""}},
 toDOM(node){return [inline?"span":"div",{"data-neromath":inline?"inline":"block","data-latex":node.attrs.latex,"data-mathid":node.attrs.id},node.attrs.latex];},
 parseDOM:[{tag:(inline?"span":"div")+"[data-neromath='"+(inline?"inline":"block")+"']",getAttrs:el=>({latex:String(el.getAttribute("data-latex")||"").slice(0,16000),id:uid()})}]
});
let nodes=addListNodes(basic.spec.nodes.remove("image"),"paragraph block*","block").addBefore("text","math_inline",mathSpec(true)).append({math_block:mathSpec(false)});
let marks=basic.spec.marks.remove("link").append({underline:{parseDOM:[{tag:"u"}],toDOM(){return ["u",0];}}});
const schema=new Schema({nodes,marks});
let view,activeMath=null,dirty=false,seq=0,category="Base";
const feedback=document.getElementById("feedback"),counter=document.getElementById("count");
const report=(message,type="")=>{feedback.textContent=message;feedback.className=type;};
function uid(){return "eq-"+Date.now().toString(36)+"-"+(++seq);}
function safeLatex(s){return typeof s==="string"&&s.length<=16000?s:"";}
function refreshCount(){if(!view)return;let formulas=0;view.state.doc.descendants(n=>{if(n.type.name.startsWith("math_"))formulas++;});counter.textContent=formulas+" formule";}
class MathView {
 constructor(node,v,getPos){
  this.node=node;this.view=v;this.getPos=getPos;
  this.dom=document.createElement(node.type.name==="math_inline"?"span":"div");this.dom.className="math-node "+(node.type.name==="math_inline"?"inline-math":"block-math");
  this.dom.contentEditable="false";this.dom.dataset.mathid=node.attrs.id;
  this.field=document.createElement("math-field");this.field.mathVirtualKeyboardPolicy="manual";this.field.setAttribute("aria-label","Formula matematica");this.field.value=node.attrs.latex||"";
  this.grip=document.createElement("span");this.grip.className="math-grip";this.grip.textContent="⠿";this.grip.title="Trascina formula";this.grip.draggable=true;
  this.dom.append(this.grip,this.field);
  this.field.addEventListener("focusin",()=>{activeMath=this;});
  this.field.addEventListener("input",()=>{let p;try{p=this.getPos();}catch{return;}if(typeof p!=="number")return;const current=v.state.doc.nodeAt(p);if(!current||current.type!==this.node.type)return;const value=this.field.value;if(current.attrs.latex!==value&&value.length<=16000)v.dispatch(v.state.tr.setNodeMarkup(p,null,{...current.attrs,latex:value}));});
  this.field.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();this.leave();}});
  this.field.addEventListener("move-out",e=>{if(e.detail?.direction==="forward"||e.detail?.direction==="right"){e.preventDefault();this.leave();}});
  this.grip.addEventListener("dragstart",e=>{let p;try{p=this.getPos();}catch{return;}e.dataTransfer.setData(moveMime,JSON.stringify({id:this.node.attrs.id,pos:p}));e.dataTransfer.effectAllowed="move";e.stopPropagation();});
  this.dom.addEventListener("dragover",e=>{if([...e.dataTransfer.types].includes(mime)){e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect="copy";}});
  this.dom.addEventListener("drop",e=>{const x=parseTool(e.dataTransfer);if(x?.kind==="symbol"){e.preventDefault();e.stopPropagation();this.field.focus();this.field.insert(x.latex,{selectionMode:"placeholder"});}});
 }
 update(node){if(node.type!==this.node.type)return false;this.node=node;this.dom.dataset.mathid=node.attrs.id;if(this.field.value!==node.attrs.latex)this.field.setValue(node.attrs.latex,{silenceNotifications:true});return true;}
 selectNode(){this.dom.classList.add("ProseMirror-selectednode");}
 deselectNode(){this.dom.classList.remove("ProseMirror-selectednode");}
 stopEvent(e){return e.target===this.field||this.field.contains(e.target)||e.composedPath?.().includes(this.field)||e.target===this.grip;}
 ignoreMutation(){return true;}
 destroy(){if(activeMath===this)activeMath=null;}
 leave(){let p;try{p=this.getPos();}catch{return;}if(typeof p!=="number")return;activeMath=null;let tr=this.view.state.tr;let end=p+this.node.nodeSize;if(end===tr.doc.content.size||!tr.doc.resolve(end).parent.inlineContent){if(this.node.type.name==="math_block"&&end===tr.doc.content.size){tr.insert(end,schema.nodes.paragraph.create());end++;}}tr.setSelection(Selection.near(tr.doc.resolve(Math.min(end,tr.doc.content.size)),1));this.view.dispatch(tr);this.view.focus();}
}
function parseTool(dt){try{let obj=JSON.parse(dt.getData(mime)||"null");if(!obj||!["symbol","math-block","heading","exercise","rule","paragraph"].includes(obj.kind))return null;if(obj.kind==="symbol"&&typeof obj.latex!=="string")return null;if(obj.latex&&obj.latex.length>16000)return null;return obj;}catch{return null;}}
function insertTool(spec,pos=null){
 if(!view||!spec)return;
 if(spec.kind==="symbol"&&pos===null&&activeMath&&activeMath.dom.isConnected){activeMath.field.focus();activeMath.field.insert(spec.latex,{selectionMode:"placeholder"});return;}
 const s=view.state;let tr=s.tr;if(pos!==null){activeMath=null;tr.setSelection(Selection.near(tr.doc.resolve(Math.min(Math.max(0,pos),tr.doc.content.size)),1));}
 let node,id;
 if(spec.kind==="symbol"||spec.kind==="math-block"){id=uid();node=schema.nodes[spec.kind==="symbol"?"math_inline":"math_block"].create({id,latex:spec.kind==="symbol"?safeLatex(spec.latex):""});}
 else if(spec.kind==="heading"||spec.kind==="exercise"){let text="Titolo";if(spec.kind==="exercise"){let n=0;s.doc.descendants(x=>{if(x.type.name==="heading"&&x.textContent.startsWith("Esercizio "))n++;});text="Esercizio "+(n+1);}node=schema.nodes.heading.create({level:spec.kind==="heading"?1:2},schema.text(text));}
 else if(spec.kind==="rule")node=schema.nodes.horizontal_rule.create();
 else node=schema.nodes.paragraph.create();
 tr.replaceSelectionWith(node,false);
 if(tr.doc.lastChild&&!tr.doc.lastChild.isTextblock)tr.insert(tr.doc.content.size,schema.nodes.paragraph.create());
 view.dispatch(tr.scrollIntoView());
 if(id){const el=view.dom.querySelector('[data-mathid="'+CSS.escape(id)+'"] math-field');if(el){el.focus();if(spec.kind==="symbol"&&safeLatex(spec.latex).includes("#?")){el.value="";el.insert(spec.latex,{selectionMode:"placeholder"});}return;}}
 activeMath=null;view.focus();
}
function handleDrop(v,e,slice,moved){
 const obj=parseTool(e.dataTransfer),moving=e.dataTransfer.getData(moveMime);
 if(!obj&&!moving){if(e.dataTransfer.files.length){e.preventDefault();report("Trascina un elemento della barra, non un file.","error");return true;}return false;}
 e.preventDefault();const p=v.posAtCoords({left:e.clientX,top:e.clientY});if(!p)return true;
 if(obj){insertTool(obj,p.pos);return true;}
 try{const source=JSON.parse(moving),n=v.state.doc.nodeAt(source.pos);if(!n||!n.type.name.startsWith("math_")||n.attrs.id!==source.id)return true;
 if(p.pos>=source.pos&&p.pos<=source.pos+n.nodeSize)return true;
 let tr=v.state.tr.delete(source.pos,source.pos+n.nodeSize);let newPos=tr.mapping.map(p.pos);tr.setSelection(Selection.near(tr.doc.resolve(newPos),1));tr.replaceSelectionWith(n,false);if(tr.doc.lastChild&&!tr.doc.lastChild.isTextblock)tr.insert(tr.doc.content.size,schema.nodes.paragraph.create());v.dispatch(tr.scrollIntoView());report("Formula spostata.");return true;
 }catch{return true;}
}
function createView(doc){
 if(view){view.updateState(makeState(doc));activeMath=null;refreshCount();return;}
 view=new EditorView(document.getElementById("editor"),{state:makeState(doc),nodeViews:{math_inline:(n,v,p)=>new MathView(n,v,p),math_block:(n,v,p)=>new MathView(n,v,p)},
  dispatchTransaction(tr){view.updateState(view.state.apply(tr));if(tr.docChanged)dirty=true;refreshCount();},
  handleDrop,handleDOMEvents:{pointerdown:(v,e)=>{if(!e.target.closest?.(".math-node"))activeMath=null;return false;},dragover:(v,e)=>{if([...e.dataTransfer.types].includes(mime)||[...e.dataTransfer.types].includes(moveMime)){e.preventDefault();e.dataTransfer.dropEffect=[...e.dataTransfer.types].includes(moveMime)?"move":"copy";return true;}return false;}}
 });
 refreshCount();
}
function makeState(doc){return EditorState.create({schema,doc:doc||schema.nodes.doc.create(null,[schema.nodes.paragraph.create()]),plugins:[history(),keymap({"Mod-z":undo,"Mod-y":redo,"Mod-Shift-z":redo,"Mod-b":toggleMark(schema.marks.strong),"Mod-i":toggleMark(schema.marks.em),"Mod-u":toggleMark(schema.marks.underline),"Enter":chainCommands(splitListItem(schema.nodes.list_item),baseKeymap.Enter),"Tab":sinkListItem(schema.nodes.list_item),"Shift-Tab":liftListItem(schema.nodes.list_item)}),keymap(baseKeymap)]});}
function button(caption,title,fn,spec=null){const b=document.createElement("button");b.type="button";b.textContent=caption;b.title=title;b.setAttribute("aria-label",title);b.addEventListener("pointerdown",e=>{if(!spec)e.preventDefault();});b.addEventListener("click",fn);if(spec){b.draggable=true;b.addEventListener("dragstart",e=>{e.dataTransfer.setData(mime,JSON.stringify(spec));e.dataTransfer.effectAllowed="copy";});}return b;}
function renderPalette(){document.getElementById("tabs").replaceChildren(...Object.keys(groups).map(k=>{const b=button(k,k,()=>{category=k;renderPalette();});b.setAttribute("aria-selected",String(k===category));return b;}));
 document.getElementById("palette").replaceChildren(...groups[category].map(([label,latex,tip])=>{const spec={kind:"symbol",latex};const b=button(label,tip,()=>insertTool(spec),spec);if(label==="frac"){const f=document.createElement("span");f.className="fraction";for(const x of ["a","b"]){const s=document.createElement("span");s.textContent=x;f.append(s);}b.replaceChildren(f);}return b;}));}
function run(cmd){activeMath=null;if(cmd(view.state,view.dispatch,view))view.focus();}
function withMarks(n){let out=n.text||"";for(const m of n.marks){if(m.type.name==="strong")out="**"+out+"**";if(m.type.name==="em")out="*"+out+"*";if(m.type.name==="underline")out="<u>"+out+"</u>";if(m.type.name==="code")out="`"+out+"`";}return out;}
function inlineText(n){let text="";n.forEach(x=>{if(x.isText)text+=withMarks(x);else if(x.type.name==="math_inline"){if(x.attrs.latex.includes("\\placeholder")||x.attrs.latex.includes("#?"))throw new Error("Completa la formula prima di esportare.");text+="$"+x.attrs.latex+"$";}else if(x.type.name==="hard_break")text+="  \n";});return text;}
function markdownNode(n){const name=n.type.name;if(name==="heading")return "#".repeat(n.attrs.level)+" "+inlineText(n);if(name==="paragraph")return inlineText(n);if(name==="math_block"){if(n.attrs.latex.includes("\\placeholder")||n.attrs.latex.includes("#?"))throw new Error("Completa la formula prima di esportare.");return "$$\n"+n.attrs.latex+"\n$$";}if(name==="horizontal_rule")return "---";if(name==="code_block")return "~~~\n"+n.textContent+"\n~~~";if(name==="blockquote")return [...Array(n.childCount)].map((_,i)=>markdownNode(n.child(i))).join("\n").split("\n").map(l=>"> "+l).join("\n");if(name==="bullet_list"||name==="ordered_list"){let lines=[];n.forEach((li,off,i)=>lines.push((name==="ordered_list"?(n.attrs.order+i)+". ":"- ")+[...Array(li.childCount)].map((_,j)=>markdownNode(li.child(j))).join("\n").replace(/\n/g,"\n  ")));return lines.join("\n");}return n.textContent;}
function markdown(){let blocks=[];view.state.doc.forEach(n=>blocks.push(markdownNode(n)));return blocks.join("\n\n")+"\n";}
function project(){return {version:2,doc:view.state.doc.toJSON()};}
function oldInline(pieces){return pieces.map(p=>p.kind==="math"?schema.nodes.math_inline.create({id:uid(),latex:safeLatex(p.value)}):p.value?schema.text(String(p.value)):null).filter(Boolean);}
function importProject(raw){
 try{const data=JSON.parse(raw.replace(/^\uFEFF/,""));let doc;
 if(data.version===2){doc=schema.nodeFromJSON(data.doc);doc.check();}
 else if(data.version===1&&Array.isArray(data.rows)){const blocks=[];if(data.title)blocks.push(schema.nodes.heading.create({level:1},schema.text(String(data.title))));for(const r of data.rows){if(r.kind==="math")blocks.push(schema.nodes.math_block.create({id:uid(),latex:safeLatex(r.value)}));else if(r.kind==="mixed")blocks.push(schema.nodes.paragraph.create(null,oldInline(r.pieces||[])));else if(r.kind==="section")blocks.push(schema.nodes.heading.create({level:2},r.value?schema.text(String(r.value)):null));else blocks.push(schema.nodes.paragraph.create(null,r.value?schema.text(String(r.value)):null));}doc=schema.nodes.doc.create(null,blocks.length?blocks:[schema.nodes.paragraph.create()]);}
 else throw new Error("Formato progetto non valido.");
 let count=0;doc.descendants(n=>{count++;if(n.type.name.startsWith("math_")&&(!n.attrs.id||n.attrs.latex.length>16000))throw new Error("Formula non valida.");});if(count>10000)throw new Error("Foglio troppo grande.");createView(doc);dirty=false;report("Foglio aperto.","success");preparePrint();
 }catch(e){report(e.message,"error");}
}
const allowedMath=new Set(["math","mrow","mi","mn","mo","mtext","mspace","mfrac","msqrt","mroot","msup","msub","msubsup","mover","munder","munderover","mtable","mtr","mtd","mfenced","menclose","mstyle","mpadded","mphantom","mmultiscripts","mprescripts","none","semantics","merror"]);
const attrs=new Set(["mathvariant","stretchy","accent","accentunder","mathsize","columnalign","rowalign","displaystyle","scriptlevel","linethickness","fence","separator","form","lspace","rspace","notation","align","columnspacing","rowspacing","width","height","depth","movablelimits"]);
function cleanMath(n){if(n.nodeType===3)return document.createTextNode(n.nodeValue);if(n.nodeType!==1||!allowedMath.has(n.localName))return null;const el=document.createElementNS(ns,n.localName);for(const a of n.attributes)if(attrs.has(a.localName))el.setAttribute(a.localName,a.value);for(const child of n.childNodes){const x=cleanMath(child);if(x)el.append(x);}return el;}
function staticMath(n){const out=document.createElement(n.type.name==="math_inline"?"span":"div");out.className="static-math "+(n.type.name==="math_inline"?"static-inline":"static-block");
 try{const f=view.dom.querySelector('[data-mathid="'+CSS.escape(n.attrs.id)+'"] math-field');if(!f)throw new Error("Formula assente");let m=f.getValue("math-ml");if(!m.trim().startsWith("<math"))m='<math xmlns="'+ns+'">'+m+'</math>';const p=new DOMParser().parseFromString(m,"application/xml"),math=cleanMath(p.documentElement);if(!math||math.localName!=="math")throw new Error("MathML");math.setAttribute("display",n.type.name==="math_inline"?"inline":"block");out.append(math);}catch{out.textContent=n.attrs.latex;}
 return out;}
function printNode(n){if(n.isText){let e=document.createTextNode(n.text);for(const m of n.marks){const wrap=document.createElement({strong:"strong",em:"em",underline:"u",code:"code"}[m.type.name]||"span");wrap.append(e);e=wrap;}return e;}
 if(n.type.name.startsWith("math_"))return staticMath(n);
 const tags={paragraph:"p",heading:"h"+n.attrs.level,horizontal_rule:"hr",hard_break:"br",ordered_list:"ol",bullet_list:"ul",list_item:"li",blockquote:"blockquote",code_block:"pre",doc:"div"};
 const el=document.createElement(tags[n.type.name]||"div");if(n.type.name==="ordered_list")el.start=n.attrs.order; n.forEach(child=>el.append(printNode(child)));if(n.type.name==="paragraph"&&!n.childCount)el.append(document.createElement("br"));return el;
}
function preparePrint(){if(!view)return;const dest=document.getElementById("printDocument");dest.replaceChildren(printNode(view.state.doc));}
function setTheme(mode,bg,fg){document.body.dataset.theme=mode;if(mode==="notepad"&&bg&&fg){document.documentElement.style.setProperty("--sheet-bg",bg);document.documentElement.style.setProperty("--sheet-ink",fg);}else{document.documentElement.style.removeProperty("--sheet-bg");document.documentElement.style.removeProperty("--sheet-ink");}}
function native(kind){
 try{if(!window.chrome?.webview){report("Apri l'editor dentro Notepad++.","error");return;}
 if(kind==="expand"){window.chrome.webview.postMessage("expand|1");return;}
 if(kind==="loadproject"){if(dirty&&!confirm("Aprire un altro foglio? Salva prima le modifiche."))return;window.chrome.webview.postMessage("loadproject|1");return;}
 if(kind==="saveproject"){window.chrome.webview.postMessage("saveproject|"+JSON.stringify(project()));return;}
 const text=markdown();if(!text.trim()){report("Il foglio è vuoto.","error");return;}
 if(kind==="pdf")preparePrint();window.mathVirtualKeyboard?.hide();
 window.chrome.webview.postMessage(kind+"|"+(kind==="pdf"?"1":text));
 }catch(e){report(e.message,"error");}
}
window.loadProject=importProject;
window.addEventListener("beforeprint",preparePrint);
customElements.whenDefined("math-field").then(()=>{
 createView();renderPalette();
 for(const [id,kind] of [["title","heading"],["exercise","exercise"],["line","rule"],["paragraph","paragraph"],["mathblock","math-block"],["mathinline","symbol"]]){
  const el=document.getElementById(id);const spec={kind,...(kind==="symbol"?{latex:""}:{})};el.draggable=true;el.addEventListener("dragstart",e=>{e.dataTransfer.setData(mime,JSON.stringify(spec));e.dataTransfer.effectAllowed="copy";});el.addEventListener("click",()=>insertTool(spec));
 }
 for(const [id,cmd] of [["bold",toggleMark(schema.marks.strong)],["italic",toggleMark(schema.marks.em)],["underline",toggleMark(schema.marks.underline)],["bullets",wrapInList(schema.nodes.bullet_list)],["numbers",wrapInList(schema.nodes.ordered_list)],["undo",undo],["redo",redo]]){const el=document.getElementById(id);el.addEventListener("pointerdown",e=>e.preventDefault());el.addEventListener("click",()=>run(cmd));}
 const keyPanel=document.getElementById("keypanel"),workarea=document.getElementById("workarea"),keyToggle=document.getElementById("keyboard"),keyGrid=document.getElementById("keygrid"),keyGroups=document.getElementById("keygroups");
 const numbers=[["7","7","Sette"],["8","8","Otto"],["9","9","Nove"],["÷","\\div","Divisione"],["4","4","Quattro"],["5","5","Cinque"],["6","6","Sei"],["×","\\times","Moltiplicazione"],["1","1","Uno"],["2","2","Due"],["3","3","Tre"],["−","-","Meno"],["0","0","Zero"],["."," .".trim(),"Punto"],["=","=","Uguale"],["+","+","Più"],["frac","\\frac{#?}{#?}","Frazione"],["√","\\sqrt{#?}","Radice"],["x²","#?^{2}","Quadrato"],["xⁿ","#?^{#?}","Potenza"],["(","(","Parentesi aperta"],[")",")","Parentesi chiusa"],["π","\\pi","Pi greco"],["∞","\\infty","Infinito"]];
 const keyboardGroups={"123":numbers,"Analisi":groups.Analisi,"Funzioni":groups.Funzioni,"Simboli":groups["Insiemi e logica"],"Greco":groups.Greco,"Matrici":groups["Matrici e sistemi"]};
 function keyCommand(command){if(activeMath?.dom.isConnected){activeMath.field.focus();activeMath.field.executeCommand(command);}}
 function renderKeys(name){keyGroups.replaceChildren(...Object.keys(keyboardGroups).map(k=>{const b=button(k,k,()=>renderKeys(k));b.setAttribute("aria-pressed",String(k===name));return b;}));keyGrid.replaceChildren(...keyboardGroups[name].map(([label,latex,tip])=>{const spec={kind:"symbol",latex};return button(label==="frac"?"a/b":label,tip,()=>insertTool(spec),spec);}),button("←","Sposta a sinistra",()=>keyCommand("moveToPreviousChar")),button("→","Sposta a destra",()=>keyCommand("moveToNextChar")),button("⌫","Cancella",()=>keyCommand("deleteBackward")),button("↵","Torna al testo",()=>activeMath?.leave()));}
 function showKeys(on){keyPanel.hidden=!on;workarea.classList.toggle("keys-open",on);keyToggle.setAttribute("aria-pressed",String(on));if(on)renderKeys("123");window.mathVirtualKeyboard?.hide();}
 keyToggle.setAttribute("aria-pressed","false");keyToggle.addEventListener("click",()=>showKeys(keyPanel.hidden));document.getElementById("closekeys").addEventListener("click",()=>showKeys(false));
 for(const id of ["saveproject","loadproject","save","pdf","sheet","expand"])document.getElementById(id).addEventListener("click",()=>native(id));
 document.getElementById("theme").addEventListener("change",e=>{setTheme(e.target.value);if(e.target.value==="notepad")window.chrome?.webview?.postMessage("theme|1");});
 document.getElementById("zoom").addEventListener("change",e=>document.querySelector(".paper").style.zoom=e.target.value);
 if(window.chrome?.webview)window.chrome.webview.addEventListener("message",e=>{const text=String(e.data),i=text.indexOf("|"),state=text.slice(0,i),msg=text.slice(i+1);if(state==="load"){importProject(msg);return;}if(state==="theme"){const [bg,fg]=msg.split("|");if(document.getElementById("theme").value==="notepad")setTheme("notepad",bg,fg);return;}if(state==="ok"&&msg==="Foglio modificabile salvato.")dirty=false;report(msg,state==="ok"?"success":"error");});
 window.NeroMathQA={project,markdown,preparePrint,importProject};
}).catch(e=>report("Errore di avvio: "+e.message,"error"));

