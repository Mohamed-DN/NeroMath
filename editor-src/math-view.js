import {Selection,TextSelection} from "prosemirror-state";
import {isRtl} from "./direction.js";
import {mime,moveMime,parseTool} from "./transfer.js";

export class MathView {
  constructor(node,v,getPos,actions){
    this.node=node;this.view=v;this.getPos=getPos;this.actions=actions;
    this.dom=document.createElement(node.type.name==="math_inline"?"span":"div");
    this.dom.className="math-node "+(node.type.name==="math_inline"?"inline-math":"block-math");
    this.dom.dir="ltr";this.dom.contentEditable="false";this.dom.dataset.mathid=node.attrs.id;this.dom.dataset.empty=String(!node.attrs.latex.trim());
    this.field=document.createElement("math-field");
    this.field.mathVirtualKeyboardPolicy="manual";
    this.field.setAttribute("aria-label",actions.translate().mathAria);
    this.field.value=node.attrs.latex||"";
    this.grip=document.createElement("span");
    this.grip.className="math-grip";this.grip.textContent="⠿";this.grip.title=actions.translate().dragGrip;this.grip.draggable=true;
    this.dom.append(this.grip,this.field);
    this.field.addEventListener("focusin",()=>{this.actions.activate(this);});
    this.field.addEventListener("input",()=>this.commit());
    this.field.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();this.leave();}});
    this.field.addEventListener("move-out",e=>{
      const direction=e.detail?.direction;
      if(["forward","right","backward","left"].includes(direction)){
        e.preventDefault();
        const left=direction==="backward"||direction==="left";
        this.leave(left!==this.inRtlText()?"backward":"forward");
      }
    });
    this.grip.addEventListener("dragstart",e=>{let p;try{p=this.getPos();}catch{return;}e.dataTransfer.setData(moveMime,JSON.stringify({id:this.node.attrs.id,pos:p}));e.dataTransfer.effectAllowed="move";e.stopPropagation();});
    this.dom.addEventListener("dragover",e=>{if([...e.dataTransfer.types].includes(mime)){e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect="copy";}});
    this.dom.addEventListener("drop",e=>{const x=parseTool(e.dataTransfer);if(x?.kind==="symbol"){e.preventDefault();e.stopPropagation();this.field.focus();this.field.insert(x.latex,{selectionMode:"placeholder"});}});
  }
  // Put what the field shows into the document. MathLive announces an edit a
  // moment after the key, so leaving and saving must not wait for it.
  commit(){
    let p;try{p=this.getPos();}catch{return;}
    if(typeof p!=="number")return;
    const v=this.view,current=v.state.doc.nodeAt(p);
    if(!current||current.type!==this.node.type)return;
    const value=this.field.value;
    if(current.attrs.latex!==value&&value.length<=16000)v.dispatch(v.state.tr.setNodeMarkup(p,null,{...current.attrs,latex:value}));
  }
  update(node){
    if(node.type!==this.node.type)return false;
    this.node=node;this.dom.dataset.mathid=node.attrs.id;this.dom.dataset.empty=String(!node.attrs.latex.trim());
    if(this.field.value!==node.attrs.latex)this.field.setValue(node.attrs.latex,{silenceNotifications:true});
    return true;
  }
  selectNode(){this.dom.classList.add("ProseMirror-selectednode");}
  deselectNode(){this.dom.classList.remove("ProseMirror-selectednode");}
  stopEvent(e){return e.target===this.field||this.field.contains(e.target)||e.composedPath?.().includes(this.field)||e.target===this.grip;}
  ignoreMutation(){return true;}
  destroy(){this.actions.deactivate(this);}
  inRtlText(){
    try{const parent=this.view.state.doc.resolve(this.getPos()).parent;return parent.inlineContent&&isRtl(parent);}catch{return false;}
  }
  // Move to an actual text cursor at either equation boundary. An inline equation
  // occupies exactly one ProseMirror atom; its internal MathLive caret is separate.
  leave(direction="forward"){
    this.commit();
    let pos;
    try{pos=this.getPos();}catch{return;}
    if(typeof pos!=="number")return;
    this.actions.deactivate(this);
    const tr=this.view.state.tr;
    const backward=direction==="backward";
    const boundary=backward?pos:pos+this.node.nodeSize;
    const $boundary=tr.doc.resolve(boundary);
    if($boundary.parent.inlineContent){
      tr.setSelection(TextSelection.create(tr.doc,boundary));
    }else{
      const adjacent=backward?$boundary.nodeBefore:$boundary.nodeAfter;
      if(adjacent?.isTextblock){
        tr.setSelection(Selection.near($boundary,backward?-1:1));
      }else if($boundary.parent.canReplaceWith($boundary.index(),$boundary.index(),tr.doc.type.schema.nodes.paragraph)){
        tr.insert(boundary,tr.doc.type.schema.nodes.paragraph.create());
        tr.setSelection(TextSelection.create(tr.doc,boundary+1));
      }else{
        tr.setSelection(Selection.near($boundary,backward?-1:1));
      }
    }
    this.view.dispatch(tr.scrollIntoView());
    this.view.focus();
  }
}
