import {validatePlot} from "./plot.js";
import {MAX_GRAPHS} from "./graph.js";
import {validateImage,MAX_IMAGE_COUNT} from "./image.js";
import {validateTableCell,MAX_TABLE_ROWS,checkTableLayout} from "./tables.js";
/** Shared .nmath decoder. Validate and normalize before touching the current view.
 * The same schema is used by every host; all limits are deliberately bounded.
 */
export const MAX_WORKSHEET_BYTES = 16_777_200;
export const MAX_NODES = 50_000;
export const MAX_DEPTH = 64;
export const MAX_FORMULA_LENGTH = 16_000;

const record = value => value !== null && typeof value === "object" && !Array.isArray(value);
const own = (obj,key) => Object.prototype.hasOwnProperty.call(obj,key);

function migrateV1(data,uid,err) {
  if (!Array.isArray(data.rows) || data.rows.length > MAX_NODES) throw new Error(err.invalidFmt);
  const blocks = [];
  let count=0;
  const text = value => {
    if (value === undefined || value === null || value === "") return [];
    if (typeof value !== "string") throw new Error(err.invalidFmt);
    return [{type:"text",text:value}];
  };
  const math = (type,value) => {
    if (typeof value !== "string" || value.length > MAX_FORMULA_LENGTH) throw new Error(err.invalidFormula);
    return {type,attrs:{id:uid(),latex:value}};
  };
  if (data.title) blocks.push({type:"heading",attrs:{level:1},content:text(data.title)});
  for (const row of data.rows) {
    if(++count>MAX_NODES)throw new Error(err.tooLarge);
    if (!record(row)) throw new Error(err.invalidFmt);
    if (row.kind === "math") blocks.push(math("math_block",row.value));
    else if (row.kind === "mixed") {
      if (!Array.isArray(row.pieces) || row.pieces.length > MAX_NODES) throw new Error(err.invalidFmt);
      const content = [];
      for (const piece of row.pieces) {
        if(++count>MAX_NODES)throw new Error(err.tooLarge);
        if (!record(piece)) throw new Error(err.invalidFmt);
        if (piece.kind === "math") content.push(math("math_inline",piece.value));
        else if (piece.kind === "text") content.push(...text(piece.value));
        else throw new Error(err.invalidFmt);
      }
      blocks.push({type:"paragraph",content});
    } else if (row.kind === "section") blocks.push({type:"heading",attrs:{level:2},content:text(row.value)});
    else if (row.kind === "text" || row.kind === "paragraph" || row.kind === undefined) blocks.push({type:"paragraph",content:text(row.value)});
    else throw new Error(err.invalidFmt);
  }
  return {type:"doc",content:blocks.length?blocks:[{type:"paragraph"}]};
}

function validateTree(root,schema,uid,err,version) {
  if (!record(root) || root.type !== "doc") throw new Error(err.invalidFmt);
  const stack = [{node:root,depth:0,inTable:false}];
  let count = 0,images=0,graphs=0;
  const formulaAttrs = [];
  const reservedIds = new Set();
  while (stack.length) {
    const {node,depth,inTable} = stack.pop();
    if (++count > MAX_NODES || depth > MAX_DEPTH) throw new Error(err.tooLarge);
    if (!record(node) || typeof node.type !== "string" || !own(schema.nodes,node.type)) throw new Error(err.invalidFmt);
    if (["table","table_row","table_header","table_cell","image","graph"].includes(node.type)&&version!==3)throw new Error(err.invalidFmt);
    if(node.type==="table"&&(inTable||!Array.isArray(node.content)||node.content.length>MAX_TABLE_ROWS))throw new Error(err.invalidFmt);
    if(node.type==="table_cell"||node.type==="table_header"){try{validateTableCell(node);}catch{throw new Error(err.invalidFmt);}}
    if(node.type==="graph"){
      if(++graphs>MAX_GRAPHS)throw new Error(err.tooLarge);
      try{node.attrs=validatePlot(node.attrs);}catch{throw new Error(err.invalidFmt);}
    }
    if(node.type==="image"){
      if(++images>MAX_IMAGE_COUNT)throw new Error(err.tooLarge);
      try{validateImage(node.attrs);}catch{throw new Error(err.invalidFmt);}
    }
    if (depth && node.type === "doc") throw new Error(err.invalidFmt);
    if (node.attrs !== undefined && !record(node.attrs)) throw new Error(err.invalidFmt);
    if (node.type === "heading") {
      const level=node.attrs?.level??1;
      if (!Number.isInteger(level)||level<1||level>6) throw new Error(err.invalidFmt);
    }
    if (node.type === "ordered_list") {
      const order=node.attrs?.order??1;
      if (!Number.isInteger(order)||order<1||order>1_000_000) throw new Error(err.invalidFmt);
    }
    if (node.type === "text" && (typeof node.text !== "string" || !node.text)) throw new Error(err.invalidFmt);
    if (node.type !== "text" && node.text !== undefined) throw new Error(err.invalidFmt);
    if (node.type === "math_inline" || node.type === "math_block") {
      const attrs=node.attrs;
      if (!attrs||typeof attrs.id!=="string"||!attrs.id||attrs.id.length>256||/[\u0000-\u001f\u007f]/.test(attrs.id)||
          typeof attrs.latex!=="string"||attrs.latex.length>MAX_FORMULA_LENGTH) throw new Error(err.invalidFormula);
      reservedIds.add(attrs.id);formulaAttrs.push(attrs);
    }
    if (node.marks !== undefined) {
      if (!Array.isArray(node.marks)||node.marks.length>8) throw new Error(err.invalidFmt);
      for(const mark of node.marks) {
        if(!record(mark)||typeof mark.type!=="string"||!own(schema.marks,mark.type))throw new Error(err.invalidFmt);
        if(mark.attrs!==undefined&&!record(mark.attrs))throw new Error(err.invalidFmt);
      }
    }
    if (node.content !== undefined) {
      if (!Array.isArray(node.content)||node.content.length>MAX_NODES||stack.length+count+node.content.length>MAX_NODES)throw new Error(err.tooLarge);
      for(let i=node.content.length-1;i>=0;i--)stack.push({node:node.content[i],depth:depth+1,inTable:inTable||node.type==="table"});
    }
  }
  const seen=new Set();
  for(const attrs of formulaAttrs) {
    if(seen.has(attrs.id)) {
      let id=uid();
      while(reservedIds.has(id))id=uid();
      attrs.id=id;reservedIds.add(id);
    }
    seen.add(attrs.id);
  }
}

export function decodeWorksheet(raw,schema,uid,err) {
  if(typeof raw!=="string")throw new Error(err.invalidFmt);
  if(raw.length>MAX_WORKSHEET_BYTES||new TextEncoder().encode(raw).length>MAX_WORKSHEET_BYTES)throw new Error(err.tooLarge);
  let data;
  try {data=JSON.parse(raw.replace(/^\uFEFF/,""));} catch {throw new Error(err.invalidFmt);}
  if(!record(data))throw new Error(err.invalidFmt);
  const root=(data.version===2||data.version===3)?data.doc:data.version===1?migrateV1(data,uid,err):null;
  validateTree(root,schema,uid,err,data.version);
  let doc;
  try {doc=schema.nodeFromJSON(root);doc.check();checkTableLayout(doc);} catch {throw new Error(err.invalidFmt);}
  return doc;
}
