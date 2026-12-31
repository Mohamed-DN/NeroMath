export const mime="application/x-neromath-tool";
export const moveMime="application/x-neromath-move";

export function parseTool(dt){
  try{
    let obj=JSON.parse(dt.getData(mime)||"null");
    if(!obj||!["symbol","math-block","heading","exercise","rule","paragraph"].includes(obj.kind))return null;
    if(obj.kind==="symbol"&&typeof obj.latex!=="string")return null;
    if(obj.latex&&obj.latex.length>16000)return null;
    return obj;
  }catch{return null;}
}

