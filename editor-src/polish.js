import {closeHistory} from "prosemirror-history";

// A deliberately conservative local dictionary. Never guess ambiguous words
// (e.g. "e" could be e or è), variable names, or mathematical notation.
const accents=new Map(Object.entries({
  perche:"perché",poiche:"poiché",affinche:"affinché",cosi:"così",cioe:"cioè",
  piu:"più",gia:"già",puo:"può",pero:"però",finche:"finché",
  anziche:"anziché",nonche:"nonché",benche:"benché",purche:"purché"
}));
const prose=node=>node&&["paragraph","heading"].includes(node.type.name);
const codeMarked=marks=>marks.some(mark=>mark.type.name==="code");
export function correctedItalianWord(word){
  const correction=accents.get(word.toLowerCase());
  if(!correction)return null;
  if(word===word.toLowerCase())return correction;
  if(word[0]===word[0].toUpperCase()&&word.slice(1)===word.slice(1).toLowerCase())
    return correction[0].toUpperCase()+correction.slice(1);
  return null;
}
export function correctTypedSpace(view,from,to,text){
  if(text!==" "||from!==to||view.composing)return false;
  const state=view.state,$from=state.doc.resolve(from);
  if(!prose($from.parent)||codeMarked($from.marks())||codeMarked(state.storedMarks||[]))return false;
  const before=$from.parent.textBetween(0,$from.parentOffset,"\n","\uFFFC");
  const match=before.match(/(?:^|[\s([{])([A-Za-z]+)$/);
  if(!match)return false;
  const word=match[1],nodeBefore=$from.nodeBefore;
  if(!nodeBefore?.isText||codeMarked(nodeBefore.marks)||!nodeBefore.text.endsWith(word))return false;
  const corrected=correctedItalianWord(word);
  if(!corrected)return false;
  view.dispatch(closeHistory(state.tr.insertText(corrected+" ",from-word.length,to)));
  return true;
}

const labelPattern=/^(?:risposta|soluzione|motivazione|interpretazione|risultato|svolgimento|answer|solution|reasoning|interpretation|result)\s*:/iu;
function cleanText(text,index,count){
  // Do not touch non-breaking spaces, manual line breaks or code spans.
  let cleaned=text.replace(/[ \t]{2,}/g," ").replace(/[ \t]+([,;:!?.])/g,"$1");
  if(index===0){
    cleaned=cleaned.replace(/^[ \t]+/,"")
      .replace(/^([A-Za-z])\)(?=\p{L})/u,"$1) ")
      .replace(labelPattern,m=>m.replace(/[ \t]+:/,":"));
    if(labelPattern.test(cleaned))cleaned=cleaned.replace(/^((?:risposta|soluzione|motivazione|interpretazione|risultato|svolgimento|answer|solution|reasoning|interpretation|result):)(?=\p{L})/iu,"$1 ");
  }
  if(index===count-1)cleaned=cleaned.replace(/[ \t]+$/,"");
  return cleaned;
}

// Preserve every non-text node, formula ID/LaTeX, mark and document structure.
// Apply one undoable transaction, and leave the document untouched if already tidy.
export function polishWorksheet(state,dispatch){
  const edits=[];
  state.doc.descendants((node,pos,parent,index)=>{
    if(!node.isText||!prose(parent)||codeMarked(node.marks))return;
    const value=cleanText(node.text,index,parent.childCount);
    if(value!==node.text)edits.push({pos,node,value});
  });
  const tr=state.tr;
  for(let i=edits.length-1;i>=0;i--){
    const {pos,node,value}=edits[i];
    if(value)tr.replaceWith(pos,pos+node.nodeSize,state.schema.text(value,node.marks));
    else tr.delete(pos,pos+node.nodeSize);
  }
  const strong=state.schema.marks.strong;
  if(strong)tr.doc.descendants((node,pos)=>{
    if(!prose(node))return;
    const first=node.firstChild;
    if(!first?.isText||codeMarked(first.marks)||strong.isInSet(first.marks))return;
    const match=first.text.match(labelPattern);
    if(match)tr.addMark(pos+1,pos+1+match[0].length,strong.create());
  });
  if(!tr.docChanged)return false;
  if(dispatch)dispatch(closeHistory(tr));
  return true;
}
