/** Right-to-left text. Each paragraph takes its direction from its own first
 * letter (CSS "plaintext"); lists, quotes and tables from the whole block
 * (dir="auto"), so Arabic lists have their markers and columns on the right.
 * Equations always read left to right and never decide the direction. */
const letter=/\p{L}/u, rtlLetter=/[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}]/u;
export function isRtl(textblock){
  let first="";
  textblock.descendants(node=>{
    if(first)return false;
    if(node.isText)first=letter.exec(node.text)?.[0]||"";
  });
  return !!first&&rtlLetter.test(first);
}
export const AUTO_BLOCKS=new Set(["ordered_list","bullet_list","blockquote","table"]);

/** Add dir="auto" to the DOM of the containers that own markers or columns. */
export function withDirection(nodes){
  for(const name of AUTO_BLOCKS){
    const spec=nodes.get(name),draw=spec.toDOM;
    nodes=nodes.update(name,{...spec,toDOM(node){
      const out=draw(node).slice();
      const attrs=out[1]&&typeof out[1]==="object"&&!Array.isArray(out[1])&&!out[1].nodeType;
      if(attrs)out[1]={...out[1],dir:"auto"};else out.splice(1,0,{dir:"auto"});
      return out;
    }});
  }
  return nodes;
}
