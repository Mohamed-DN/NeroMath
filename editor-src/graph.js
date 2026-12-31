import {validatePlot,renderPlotDataUrl} from "./plot.js";
export const MAX_GRAPHS=12;
const cache=new Map();

/** Cache only bounded, deterministic raster output. Never use user SVG or eval. */
export function graphRaster(attrs){
  const cfg=validatePlot(attrs),key=JSON.stringify(cfg);
  if(cache.has(key)){
    const value=cache.get(key);cache.delete(key);cache.set(key,value);return value;
  }
  const value=renderPlotDataUrl(cfg);
  cache.set(key,value);
  if(cache.size>24)cache.delete(cache.keys().next().value);
  return value;
}
export function graphCaption(attrs){return "f(x) = "+attrs.expr;}
export const graphSpec={
  group:"block",atom:true,selectable:true,draggable:true,
  attrs:{expr:{},xMin:{},xMax:{},yMin:{},yMax:{}},
  toDOM(node){
    const attrs=validatePlot(node.attrs);
    return ["figure",{class:"worksheet-graph","data-neromath-graph":JSON.stringify(attrs)},
      ["img",{src:graphRaster(attrs),alt:graphCaption(attrs),width:800,height:480}],
      ["figcaption",graphCaption(attrs)]];
  },
  parseDOM:[{tag:"figure[data-neromath-graph]",getAttrs:el=>{
    try{
      const data=el.getAttribute("data-neromath-graph");
      if(!data||data.length>2048)return false;
      return validatePlot(JSON.parse(data));
    }catch{return false;}
  }}]
};
