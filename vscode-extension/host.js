"use strict";

const MAX_BYTES = 16 * 1024 * 1024;
const DRAFT_NAME = /^draft-[0-9]+-[0-9]+\.nmath$/;
const COMMANDS = new Set(["autosave","clearautosave","discarddraft","restore","pickdraft","newproject","loadproject","loadaccepted","loadrejected","saveproject","saveas","save","sheet","pdf","pdfpreview","expand","theme","confirm"]);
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

const MAX_RASTER_BYTES=4*1024*1024;
const MAX_RASTER_TOTAL=12*1024*1024;
const MAX_NODES=50_000;
const MAX_DEPTH=64;
const record=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
const IMAGE_MIME=new Set(["png","jpeg","webp"]);

// Strict, canonical base64 and matching raster signature. SVG, external URLs,
// percent encoding, and data URI parameters are intentionally rejected.
function rasterDimensions(bytes,mime){
  if(mime==="png")return [bytes.readUInt32BE(16),bytes.readUInt32BE(20)];
  if(mime==="jpeg"){
    let offset=2;
    const sof=new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);
    while(offset+4<=bytes.length&&bytes[offset]===0xff){
      while(offset<bytes.length&&bytes[offset]===0xff)offset++;
      if(offset>=bytes.length)break;
      const marker=bytes[offset++];
      if(marker===0xda||marker===0xd9)break;
      if(marker===0xd8||marker===0x01||(marker>=0xd0&&marker<=0xd7))continue;
      if(offset+2>bytes.length)break;
      const length=bytes.readUInt16BE(offset);
      if(length<2||offset+length>bytes.length)break;
      if(sof.has(marker)&&length>=8)return [bytes.readUInt16BE(offset+5),bytes.readUInt16BE(offset+3)];
      offset+=length;
    }
  }else if(mime==="webp"){
    const chunk=bytes.toString("ascii",12,16);
    if(chunk==="VP8X"&&bytes.length>=30&&(bytes[20]&2)===0)return [bytes.readUIntLE(24,3)+1,bytes.readUIntLE(27,3)+1];
    if(chunk==="VP8 "&&bytes.length>=30&&bytes[23]===0x9d&&bytes[24]===1&&bytes[25]===0x2a)
      return [bytes.readUInt16LE(26)&0x3fff,bytes.readUInt16LE(28)&0x3fff];
    if(chunk==="VP8L"&&bytes.length>=25&&bytes[20]===0x2f){
      const size=bytes.readUInt32LE(21);return [(size&0x3fff)+1,((size>>>14)&0x3fff)+1];
    }
  }
  throw new Error("Raster image dimensions are invalid or unsupported");
}
function rasterStructure(bytes,mime){
  if(mime==="png"){
    let offset=8,header=false,data=false;
    while(offset+12<=bytes.length){
      const size=bytes.readUInt32BE(offset);
      if(size>bytes.length-offset-12)return false;
      const name=bytes.toString("ascii",offset+4,offset+8);
      if(!header){if(size!==13||name!=="IHDR")return false;header=true;}
      if(name==="IDAT")data=true;
      if(name==="IEND")return size===0&&data&&offset+12===bytes.length;
      offset+=size+12;
    }
  }else if(mime==="jpeg")return bytes[bytes.length-2]===0xff&&bytes[bytes.length-1]===0xd9;
  else if(mime==="webp"){
    let offset=12,data=false;
    while(offset+8<=bytes.length){
      const name=bytes.toString("ascii",offset,offset+4),size=bytes.readUInt32LE(offset+4);
      if(size>bytes.length-offset-8)return false;
      if(name==="VP8 "||name==="VP8L")data=true;
      offset+=8+size+(size&1);
    }
    return data&&offset===bytes.length;
  }
  return false;
}
function rasterData(value,{maxBytes=MAX_RASTER_BYTES,maxSide=4096,width,height}={}){
  if(typeof value!=="string"||value.length>Math.ceil(maxBytes/3)*4+64)throw new Error("Raster image exceeds size limit");
  const match=/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if(!match||!IMAGE_MIME.has(match[1])||match[2].length%4!==0)throw new Error("Invalid embedded raster image");
  const bytes=Buffer.from(match[2],"base64");
  if(!bytes.length||bytes.length>maxBytes||bytes.toString("base64")!==match[2])throw new Error("Invalid or oversized embedded raster image");
  const png=bytes.length>=24&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&bytes.toString("ascii",12,16)==="IHDR";
  const jpeg=bytes.length>=4&&bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff;
  const webp=bytes.length>=16&&bytes.toString("ascii",0,4)==="RIFF"&&bytes.toString("ascii",8,12)==="WEBP"&&bytes.readUInt32LE(4)===bytes.length-8;
  if((match[1]==="png"&&!png)||(match[1]==="jpeg"&&!jpeg)||(match[1]==="webp"&&!webp))throw new Error("Raster MIME and file signature do not match");
  if(!rasterStructure(bytes,match[1]))throw new Error("Malformed embedded raster image");
  const dimensions=rasterDimensions(bytes,match[1]);
  if(!dimensions.every(size=>size>=1&&size<=maxSide))throw new Error("Raster dimension exceeds limit");
  if((width!==undefined&&dimensions[0]!==width)||(height!==undefined&&dimensions[1]!==height))throw new Error("Raster dimensions do not match worksheet attributes");
  return bytes.length;
}

const BASE_NODES=new Set(["doc","paragraph","text","heading","blockquote","code_block","horizontal_rule","hard_break","ordered_list","bullet_list","list_item","math_inline","math_block"]);
const V3_NODES=new Set(["table","table_row","table_cell","table_header","image","graph"]);
const MARKS=new Set(["strong","em","code","underline"]);
function validateTree(doc,version){
  if(!record(doc)||doc.type!=="doc")throw new Error("Invalid NeroMath worksheet");
  const stack=[{node:doc,depth:0,inTable:false}];let count=0,rasterBytes=0,images=0,graphs=0;
  while(stack.length){
    const {node,depth,inTable}=stack.pop();
    if(++count>MAX_NODES||depth>MAX_DEPTH)throw new Error("Worksheet exceeds node or nesting limit");
    if(!record(node)||!(BASE_NODES.has(node.type)||(version===3&&V3_NODES.has(node.type)))||(depth&&node.type==="doc"))throw new Error("Unsupported worksheet node");
    if(node.attrs!==undefined&&!record(node.attrs))throw new Error("Invalid worksheet attributes");
    if(node.type==="text"&&(typeof node.text!=="string"||!node.text))throw new Error("Invalid worksheet text");
    if(node.type!=="text"&&node.text!==undefined)throw new Error("Invalid worksheet text");
    if(node.type==="math_inline"||node.type==="math_block"){
      if(typeof node.attrs?.id!=="string"||!node.attrs.id||node.attrs.id.length>256||/[\u0000-\u001f\u007f]/.test(node.attrs.id)||typeof node.attrs.latex!=="string"||node.attrs.latex.length>16000)throw new Error("Invalid worksheet formula");
    }
    if(node.attrs?.src!==undefined){
      if(node.type!=="image")throw new Error("Unexpected image source");
      rasterBytes+=rasterData(node.attrs.src,{maxBytes:2*1024*1024,maxSide:1600,width:node.attrs.width,height:node.attrs.height});
      if(rasterBytes>MAX_RASTER_TOTAL)throw new Error("Total embedded raster limit exceeded");
    }
    if(node.type==="image"){
      if(++images>5)throw new Error("Embedded image count exceeds five");
      if(typeof node.attrs?.src!=="string")throw new Error("Missing embedded image source");
      if(typeof node.attrs.alt!=="string"||node.attrs.alt.length>256||/[\u0000-\u001f\u007f]/.test(node.attrs.alt))throw new Error("Invalid image alt text");
      for(const size of ["width","height"])if(!Number.isInteger(node.attrs[size])||node.attrs[size]<1||node.attrs[size]>1600)throw new Error("Invalid image dimensions");
    }
    if(node.type==="graph"){
      if(++graphs>12)throw new Error("Graph count exceeds twelve");
      const a=node.attrs;
      if(typeof a?.expr!=="string"||!a.expr.trim()||a.expr.length>256||
        !["xMin","xMax","yMin","yMax"].every(key=>Number.isFinite(a[key])&&Math.abs(a[key])<=1_000_000_000)||
        a.xMax-a.xMin<1e-8||a.yMax-a.yMin<1e-8)throw new Error("Invalid graph");
    }
    if(node.type==="table"&&(inTable||!Array.isArray(node.content)||node.content.length>40))throw new Error("Invalid table size or nested table");
    if(node.type==="table_row"){
      if(!Array.isArray(node.content)||!node.content.every(cell=>record(cell)&&["table_cell","table_header"].includes(cell.type)))throw new Error("Invalid table row");
      const width=node.content.reduce((sum,cell)=>sum+(cell.attrs?.colspan??1),0);
      if(!Number.isInteger(width)||width<1||width>12)throw new Error("Invalid table width");
    }
    if(node.type==="table_cell"||node.type==="table_header"){
      const {colspan=1,rowspan=1,colwidth=null}=node.attrs||{};
      if(!Number.isInteger(colspan)||colspan<1||colspan>12||!Number.isInteger(rowspan)||rowspan<1||rowspan>40||
         (colwidth!==null&&(!Array.isArray(colwidth)||colwidth.length!==colspan||colwidth.some(w=>!Number.isInteger(w)||w<0||w>2048))))throw new Error("Invalid table span");
    }
    if(node.marks!==undefined){
      if(!Array.isArray(node.marks)||node.marks.length>8||node.marks.some(mark=>!record(mark)||!MARKS.has(mark.type)))throw new Error("Invalid worksheet marks");
    }
    if(node.content!==undefined){
      if(!Array.isArray(node.content)||node.content.length+count+stack.length>MAX_NODES)throw new Error("Invalid or oversized worksheet content");
      for(let i=node.content.length-1;i>=0;i--)stack.push({node:node.content[i],depth:depth+1,inTable:inTable||node.type==="table"});
    }
  }
}

function validateV1(data){
  if(!Array.isArray(data.rows)||data.rows.length>MAX_NODES)throw new Error("Invalid legacy worksheet");
  if(data.title!==undefined&&typeof data.title!=="string")throw new Error("Invalid legacy title");
  let count=0;
  const text=(value)=>{if(value!==undefined&&value!==null&&typeof value!=="string")throw new Error("Invalid legacy text");};
  const math=(value)=>{if(typeof value!=="string"||value.length>16000)throw new Error("Invalid legacy formula");};
  for(const row of data.rows){
    if(++count>MAX_NODES||!record(row))throw new Error("Invalid legacy worksheet");
    if(row.kind==="math")math(row.value);
    else if(row.kind==="mixed"){
      if(!Array.isArray(row.pieces)||row.pieces.length+count>MAX_NODES)throw new Error("Invalid legacy pieces");
      for(const piece of row.pieces){
        count++;
        if(!record(piece))throw new Error("Invalid legacy piece");
        if(piece.kind==="math")math(piece.value);else if(piece.kind==="text")text(piece.value);else throw new Error("Unknown legacy piece");
      }
    }else if(["section","text","paragraph",undefined].includes(row.kind))text(row.value);
    else throw new Error("Unknown legacy row");
  }
}

function worksheetText(bytes) {
  if(bytes.byteLength>MAX_BYTES)throw new Error("Worksheet exceeds 16 MiB");
  const text=decoder.decode(bytes);
  const object=JSON.parse(text.replace(/^\uFEFF/,""));
  // The actual ProseMirror worksheet parser remains authoritative for node schema.
  if(!record(object))throw new Error("Invalid NeroMath worksheet");
  if(object.version===1)validateV1(object);
  else if(object.version===2||object.version===3)validateTree(object.doc,object.version);
  else throw new Error("Unsupported NeroMath worksheet version");
  return text;
}

function validateWorksheet(text){
  if(typeof text!=="string")throw new Error("Invalid worksheet payload");
  const bytes=encoder.encode(text);
  worksheetText(bytes);
  return bytes;
}
const HTML_TAGS=new Set(["article","div","span","p","h1","h2","h3","h4","h5","h6","hr","br","ol","ul","li","blockquote","pre","strong","em","u","code","wbr","table","thead","tbody","tfoot","tr","th","td","caption","img","figure","figcaption"]);
const MATH_TAGS=new Set(["math","mrow","mi","mn","mo","mtext","mspace","mfrac","msqrt","mroot","msup","msub","msubsup","mover","munder","munderover","mtable","mtr","mtd","mfenced","menclose","mstyle","mpadded","mphantom","mmultiscripts","mprescripts","none","semantics","merror"]);
const MATH_ATTRS=new Set(["mathvariant","stretchy","accent","accentunder","mathsize","columnalign","rowalign","displaystyle","scriptlevel","linethickness","fence","separator","form","lspace","rspace","notation","align","columnspacing","rowspacing","width","height","depth","movablelimits","display"]);
const ESCAPE={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"};
function escape(value){return String(value).replace(/[&<>"']/g,ch=>ESCAPE[ch]);}

// Rebuild a print tree from a constrained JSON representation. Do not copy
// arbitrary webview HTML, scripts, styles, external URIs or event handlers.
function printableHtml(json) {
  if(typeof json!=="string"||encoder.encode(json).length>MAX_BYTES)throw new Error("Printable document exceeds 16 MiB");
  const tree=JSON.parse(json);
  let count=0,rasterBytes=0;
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
    let imageSource=false;
    for(const [key,val] of Object.entries(node.attrs||{})) {
      if(!math&&tag==="img"&&key==="src"){
        rasterBytes+=rasterData(val);
        if(rasterBytes>MAX_RASTER_TOTAL)throw new Error("Total embedded raster limit exceeded");
        attrs.push('src="'+escape(val)+'"');imageSource=true;continue;
      }
      if(typeof val!=="string"||val.length>4096)throw new Error("Invalid print attribute");
      if(math&&MATH_ATTRS.has(key))attrs.push(key+'="'+escape(val)+'"');
      else if(!math&&key==="class"&&val.split(/\s+/).every(v=>["static-math","static-inline","static-block","static-image","static-plot","worksheet-table","static-table","worksheet-graph","graph-caption"].includes(v))){
        attrs.push('class="'+escape(val)+'"');
      }else if(!math&&key==="dir"&&(val==="ltr"||val==="auto")){
        attrs.push('dir="'+val+'"');
      }else if(!math&&tag==="ol"&&key==="start"&&/^-?\d{1,9}$/.test(val)){
        attrs.push('start="'+val+'"');
      }else if(!math&&(tag==="th"||tag==="td")&&(key==="rowspan"||key==="colspan")&&/^\d{1,3}$/.test(val)&&Number(val)>=1&&Number(val)<=100){
        attrs.push(key+'="'+val+'"');
      }else if(!math&&tag==="img"){
        if(key==="alt")attrs.push('alt="'+escape(val)+'"');
        else if((key==="width"||key==="height")&&/^\d{1,4}$/.test(val)&&Number(val)>=1&&Number(val)<=4096)attrs.push(key+'="'+val+'"');
      }
    }
    const start="<"+tag+(attrs.length?" "+attrs.join(" "):"")+">";
    if(tag==="img"){if(!imageSource||node.children.length)throw new Error("Invalid print raster image");return start;}
    if(tag==="br"||tag==="hr"||tag==="wbr")return start;
    return start+node.children.map(child=>render(child,depth+1,math)).join("")+"</"+tag+">";
  }
  const body=render(tree);
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:; base-uri \'none\'; form-action \'none\'"><title>NeroMath worksheet</title><style>@page{size:A4;margin:18mm}body{font:16px/1.55 Cambria,Georgia,"Times New Roman",serif;color:#111;background:white;margin:0}p{margin:0 0 8px;white-space:pre-wrap;overflow-wrap:anywhere;min-height:1.5em}h1{font-size:24px;margin:12px 0 8px}h2{font-size:19.5px;margin:12px 0 6px}p,h1,h2,h3,h4,h5,h6{unicode-bidi:plaintext;text-align:start}h1,h2{break-after:avoid}hr{border:0;border-top:.7pt solid #222;margin:12pt 0}.static-inline{display:inline;vertical-align:baseline}.static-block{display:block;text-align:center;margin:10pt 0;break-inside:avoid;font-size:16pt}pre{white-space:pre-wrap;font:10pt Consolas,monospace}li p{margin:0}table{border-collapse:collapse;width:100%;margin:8pt 0;table-layout:auto}td,th{border:.7pt solid #222;padding:4pt;vertical-align:top;overflow-wrap:anywhere}th{text-align:start;font-weight:bold;background:#f1f1f1}thead{display:table-header-group}tr{break-inside:avoid}img{display:block;max-width:100%;height:auto;break-inside:avoid;margin:6pt auto}.worksheet-graph{break-inside:avoid}p.graph-caption,figcaption{text-align:center;font-size:.875em;margin:4px 0 8px}menclose[notation~="updiagonalstrike"]{background-image:linear-gradient(to bottom right,transparent calc(50% - .5px),currentColor 50%,transparent calc(50% + .5px));print-color-adjust:exact;-webkit-print-color-adjust:exact}menclose[notation~="downdiagonalstrike"]{background-image:linear-gradient(to top right,transparent calc(50% - .5px),currentColor 50%,transparent calc(50% + .5px));print-color-adjust:exact;-webkit-print-color-adjust:exact}menclose[notation~="updiagonalstrike"][notation~="downdiagonalstrike"]{background-image:linear-gradient(to bottom right,transparent calc(50% - .5px),currentColor 50%,transparent calc(50% + .5px)),linear-gradient(to top right,transparent calc(50% - .5px),currentColor 50%,transparent calc(50% + .5px))}@media screen{body{max-width:174mm;margin:18mm auto;padding:0 6mm}}</style></head><body>'+body+'</body></html>';
}

// A load is provisional until the shared editor confirms its full schema
// import succeeded. The existing bound worksheet survives failed/cancelled opens.
class ProjectBinding{
  constructor(){this.bound=null;this.pending=null;}
  assertSettled(){if(this.pending)throw new Error("Wait for the pending worksheet import to finish");}
  stage(uri,stamp=null){this.assertSettled();this.pending={uri,stamp};}
  accept(){if(!this.pending)return false;this.bound=this.pending;this.pending=null;return true;}
  reject(){this.pending=null;}
  reset(){this.bound=null;this.pending=null;}
  target(forceDialog=false){this.assertSettled();return forceDialog?null:this.bound;}
  saved(uri,stamp=null){this.assertSettled();this.bound={uri,stamp};}
}
function displayName(uriPath){
  if(typeof uriPath!=="string")return "";
  return uriPath.split(/[\\/]/).pop().replace(/[\u0000-\u001f\u007f]/g," ").slice(0,255);
}
module.exports={MAX_BYTES,DRAFT_NAME,decodeMessage,worksheetText,validateWorksheet,printableHtml,rasterData,ProjectBinding,displayName};
