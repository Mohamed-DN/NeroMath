import {TableMap,isInTable,tableNodes} from "prosemirror-tables";
import {Selection} from "prosemirror-state";
export const MAX_TABLE_ROWS=40,MAX_TABLE_COLS=12;
export const createTable=schema=>{
  const row=header=>schema.nodes.table_row.create(null,Array.from({length:3},()=>schema.nodes[header?"table_header":"table_cell"].createAndFill()));
  return schema.nodes.table.create(null,[row(true),row(false),row(false)]);
};
export function tableAncestor(state){
  const $pos=state.selection.$from;
  for(let d=$pos.depth;d>0;d--)if($pos.node(d).type.name==="table")return $pos.node(d);
  return null;
}
export function tableInsert(state,dispatch){
  if(isInTable(state))return false;
  const node=createTable(state.schema);
  const tr=state.tr.replaceSelectionWith(node,false);
  // Add a normal text paragraph after the table to keep typing accessible.
  if(!tr.doc.lastChild.isTextblock)tr.insert(tr.doc.content.size,state.schema.nodes.paragraph.create());
  let pos;
  tr.doc.descendants((n,p)=>{if(n===node)pos=p;});
  if(pos!==undefined)tr.setSelection(Selection.near(tr.doc.resolve(pos+2),1));
  if(dispatch)dispatch(tr.scrollIntoView());
  return true;
}
export function boundedTableCommand(command,axis){
  return (state,dispatch,view)=>{
    const table=tableAncestor(state);
    if(!table)return false;
    const map=TableMap.get(table);
    if(axis==="row"&&map.height>=MAX_TABLE_ROWS||axis==="column"&&map.width>=MAX_TABLE_COLS)return false;
    return command(state,dispatch,view);
  };
}
export function validateTableCell(node){
  const a=node.attrs||{};
  const {colspan=1,rowspan=1,colwidth=null}=a;
  if(!Number.isInteger(colspan)||colspan<1||colspan>MAX_TABLE_COLS||!Number.isInteger(rowspan)||rowspan<1||rowspan>MAX_TABLE_ROWS||
     (colwidth!==null&&(!Array.isArray(colwidth)||colwidth.length!==colspan||colwidth.some(w=>!Number.isInteger(w)||w<0||w>2048))))throw new Error("Invalid cell");
}
export function checkTableLayout(doc){
  const check=node=>{
    if(node.type.name!=="table")return;
    if(node.childCount>MAX_TABLE_ROWS)throw new Error("Too many rows");
    // Bound computed width before TableMap allocates its occupancy array.
    node.forEach(row=>{let width=0;row.forEach(cell=>{width+=cell.attrs.colspan;});if(width>MAX_TABLE_COLS)throw new Error("Too many columns");});
    const map=TableMap.get(node);
    if(map.width>MAX_TABLE_COLS||map.height>MAX_TABLE_ROWS||map.problems?.length)throw new Error("Invalid table layout");
    node.descendants(child=>{if(child.type.name==="table")throw new Error("Nested table");});
  };
  check(doc);doc.descendants(check);
}

export function safeTableNodes(){
  const nodes=tableNodes({tableGroup:"block",cellContent:"(paragraph | math_block)+"});
  // Clipboard HTML may contain arbitrary span attributes. Clamp before the
  // table plugin can construct an occupancy map.
  for(const name of ["table_cell","table_header"]){
    nodes[name].parseDOM=nodes[name].parseDOM.map(rule=>({...rule,getAttrs:el=>{
      const attrs=rule.getAttrs(el);
      try{validateTableCell({attrs});return attrs;}catch{return {colspan:1,rowspan:1,colwidth:null};}
    }}));
  }
  return nodes;
}
export function checkPastedTables(slice){
  let rows=0,cols=0,invalid=false;
  slice.content.descendants(node=>{
    if(node.type.name==="table_row"){rows++;let width=0;node.forEach(cell=>{width+=cell.attrs.colspan;});cols=Math.max(cols,width);}
    if(node.type.name==="table"){
      try{checkTableLayout(node);}catch{invalid=true;}
    }
  });
  return !invalid&&rows<=MAX_TABLE_ROWS&&cols<=MAX_TABLE_COLS;
}