"use strict";

const MAX_BYTES = 16 * 1024 * 1024;
const DRAFT_NAME = /^draft-[0-9]+-[0-9]+\.nmath$/;
const COMMANDS = new Set(["autosave","clearautosave","discarddraft","restore","pickdraft","loadproject","saveproject","save","sheet","pdf","expand","theme","confirm"]);
const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8",{fatal:true});

function decodeMessage(message) {
  if (!message || typeof message !== "object" || typeof message.payload !== "string" ||
      !Number.isSafeInteger(message.id) || message.id < 1) throw new Error("Invalid bridge request");
  const separator=message.payload.indexOf("|");
  const kind=message.payload.slice(0,separator);
  if(separator<1||!COMMANDS.has(kind)||encoder.encode(message.payload).length>MAX_BYTES) {
    throw new Error("Unsupported or oversized bridge request");
  }
  return {id:message.id,kind,payload:message.payload.slice(separator+1)};
}

function worksheetText(bytes) {
  if(bytes.byteLength>MAX_BYTES)throw new Error("Worksheet exceeds 16 MiB");
  const text=decoder.decode(bytes);
  const object=JSON.parse(text.replace(/^\uFEFF/,""));
  // The actual ProseMirror worksheet parser remains authoritative for node schema.
  if(!object||typeof object!=="object"||!((object.version===2&&object.doc?.type==="doc")||
       (object.version===1&&Array.isArray(object.rows))))throw new Error("Invalid NeroMath worksheet");
  return text;
}

function validateWorksheet(text){
  if(typeof text!=="string")throw new Error("Invalid worksheet payload");
  const bytes=encoder.encode(text);
  worksheetText(bytes);
  return bytes;
}

const HTML_TAGS=new Set(["article","div","span","p","h1","h2","h3","h4","h5","h6","hr","br","ol","ul","li","blockquote","pre","strong","em","u","code"]);
const MATH_TAGS=new Set(["math","mrow","mi","mn","mo","mtext","mspace","mfrac","msqrt","mroot","msup","msub","msubsup","mover","munder","munderover","mtable","mtr","mtd","mfenced","menclose","mstyle","mpadded","mphantom","mmultiscripts","mprescripts","none","semantics","merror"]);
const MATH_ATTRS=new Set(["mathvariant","stretchy","accent","accentunder","mathsize","columnalign","rowalign","displaystyle","scriptlevel","linethickness","fence","separator","form","lspace","rspace","notation","align","columnspacing","rowspacing","width","height","depth","movablelimits","display"]);
const ESCAPE={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"};
function escape(value){return String(value).replace(/[&<>"']/g,ch=>ESCAPE[ch]);}

// Rebuild a print tree from a constrained JSON representation. Do not copy
// arbitrary webview HTML, scripts, styles, external URIs or event handlers.
function printableHtml(json) {
  const tree=JSON.parse(json);
  let count=0;
  function render(node,depth=0,mathParent=false) {
    if(++count>100000||depth>128)throw new Error("Print tree exceeds safe limits");
    if(typeof node==="string")return escape(node);
    if(!node||typeof node!=="object"||typeof node.tag!=="string"||!Array.isArray(node.children)){
      throw new Error("Invalid print node");
    }
    const tag=node.tag;
    const math=mathParent||tag==="math";
    if(!(math?MATH_TAGS:HTML_TAGS).has(tag))throw new Error("Unsupported print element");
    const attrs=[];
    for(const [key,val] of Object.entries(node.attrs||{})) {
      if(typeof val!=="string"||val.length>4096)throw new Error("Invalid print attribute");
      if(math&&MATH_ATTRS.has(key))attrs.push(key+'="'+escape(val)+'"');
      else if(!math&&key==="class"&&val.split(/\s+/).every(v=>["static-math","static-inline","static-block"].includes(v))){
        attrs.push('class="'+escape(val)+'"');
      }else if(!math&&tag==="ol"&&key==="start"&&/^-?\d{1,9}$/.test(val)){
        attrs.push('start="'+val+'"');
      }
    }
    const start="<"+tag+(attrs.length?" "+attrs.join(" "):"")+">";
    if(tag==="br"||tag==="hr")return start;
    return start+node.children.map(child=>render(child,depth+1,math)).join("")+"</"+tag+">";
  }
  const body=render(tree);
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><title>NeroMath worksheet</title><style>@page{size:A4;margin:18mm}body{font:12pt/1.45 "Times New Roman",serif;color:#111;background:white;margin:0}p{margin:0 0 7pt;white-space:pre-wrap;overflow-wrap:anywhere;min-height:1em}h1{font-size:19pt;margin:0 0 10pt}h2{font-size:15pt;margin:12pt 0 6pt}hr{border:0;border-top:.7pt solid #222;margin:12pt 0}.static-inline{display:inline;vertical-align:middle}.static-block{display:block;text-align:center;margin:10pt 0;break-inside:avoid;font-size:16pt}pre{white-space:pre-wrap;font:10pt Consolas,monospace}li p{margin:0}@media screen{body{max-width:174mm;margin:18mm auto;padding:0 6mm}}</style></head><body>'+body+'</body></html>';
}

module.exports={MAX_BYTES,DRAFT_NAME,decodeMessage,worksheetText,validateWorksheet,printableHtml};
