/** Raster-only local images. Re-encode chosen files before persisting. */
export const MAX_IMAGE_BYTES=2*1024*1024, MAX_IMAGE_SIDE=1600, MAX_IMAGE_COUNT=5;
const inputLimit=8*1024*1024;
const eq=(a,o,signature)=>signature.every((v,i)=>a[o+i]===v);
const pngMagic=[137,80,78,71,13,10,26,10];
const ascii=(a,o,s)=>eq(a,o,[...s].map(x=>x.charCodeAt(0)));
export function rasterInfo(a) {
  const d=new DataView(a.buffer,a.byteOffset,a.byteLength);
  if(a.length>=24&&eq(a,0,pngMagic)&&ascii(a,12,"IHDR"))return {mime:"image/png",width:d.getUint32(16),height:d.getUint32(20)};
  if(a.length>=4&&eq(a,0,[255,216,255])) {
    let i=2;
    while(i+4<a.length) {
      if(a[i++]!==255)break;
      while(a[i]===255)i++;
      const m=a[i++];
      if(m===216||m===1||(m>=208&&m<=215))continue;
      if(m===217||m===218)break;
      if(i+2>a.length)break;
      const len=d.getUint16(i);
      if(len<2||i+len>a.length)break;
      if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(m)&&len>=7)return {mime:"image/jpeg",width:d.getUint16(i+5),height:d.getUint16(i+3)};
      i+=len;
    }
  }
  if(a.length>=30&&ascii(a,0,"RIFF")&&ascii(a,8,"WEBP")) {
    if(ascii(a,12,"VP8X"))return {mime:"image/webp",width:1+a[24]+256*a[25]+65536*a[26],height:1+a[27]+256*a[28]+65536*a[29]};
    if(ascii(a,12,"VP8 ")&&eq(a,23,[157,1,42]))return {mime:"image/webp",width:d.getUint16(26,true)&16383,height:d.getUint16(28,true)&16383};
    if(ascii(a,12,"VP8L")&&a[20]===47) {
      const flags=d.getUint32(21,true);
      return {mime:"image/webp",width:1+(flags&16383),height:1+((flags>>>14)&16383)};
    }
  }
  throw new Error("Unsupported raster image");
}
function rasterStructure(a,mime) {
  const d=new DataView(a.buffer,a.byteOffset,a.byteLength);
  if(mime==="image/png"){
    let i=8,header=false,data=false;
    while(i+12<=a.length){
      const size=d.getUint32(i);
      if(size>a.length-i-12)break;
      if(!header){if(size!==13||!ascii(a,i+4,"IHDR"))break;header=true;}
      if(ascii(a,i+4,"IDAT"))data=true;
      if(ascii(a,i+4,"IEND"))return size===0&&data&&i+12===a.length;
      i+=size+12;
    }
  }else if(mime==="image/jpeg"){
    return a.length>=4&&eq(a,a.length-2,[255,217]);
  }else if(mime==="image/webp"){
    if(a.length<30||d.getUint32(4,true)!==a.length-8)return false;
    let i=12,data=false;
    while(i+8<=a.length){
      const size=d.getUint32(i+4,true);
      if(size>a.length-i-8)return false;
      if(ascii(a,i,"VP8 ")||ascii(a,i,"VP8L"))data=true;
      i+=8+size+(size&1);
    }
    return data&&i===a.length;
  }
  return false;
}
export function validateImage(attrs) {
  if(!attrs||typeof attrs.src!=="string"||attrs.src.length>Math.ceil(MAX_IMAGE_BYTES/3)*4+32||
     typeof attrs.alt!=="string"||attrs.alt.length>256||/[\u0000-\u001f\u007f]/.test(attrs.alt)||
     !Number.isInteger(attrs.width)||!Number.isInteger(attrs.height)||attrs.width<1||attrs.height<1||
     attrs.width>MAX_IMAGE_SIDE||attrs.height>MAX_IMAGE_SIDE)throw new Error("Invalid image");
  const m=/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(attrs.src);
  if(!m||m[2].length%4)throw new Error("Invalid raster data");
  const decoded=atob(m[2]);
  if(decoded.length>MAX_IMAGE_BYTES||btoa(decoded)!==m[2])throw new Error("Invalid raster payload");
  const bytes=Uint8Array.from(decoded,c=>c.charCodeAt(0));
  const info=rasterInfo(bytes);
  if(!rasterStructure(bytes,info.mime))throw new Error("Truncated raster");
  if(info.mime!==m[1]||info.width!==attrs.width||info.height!==attrs.height)throw new Error("Invalid raster dimensions");
  return true;
}
export async function localImage(file) {
  if(!file||file.size<1||file.size>inputLimit)throw new Error("File size");
  const info=rasterInfo(new Uint8Array(await file.arrayBuffer()));
  if(info.mime!==file.type&&file.type!=="")throw new Error("File type");
  if(info.width<1||info.height<1||info.width>8192||info.height>8192||info.width*info.height>24_000_000)throw new Error("Image dimensions");
  const bmp=await createImageBitmap(file);
  try {
    const ratio=Math.min(1,MAX_IMAGE_SIDE/Math.max(bmp.width,bmp.height));
    const canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.round(bmp.width*ratio));canvas.height=Math.max(1,Math.round(bmp.height*ratio));
    const ctx=canvas.getContext("2d");ctx.drawImage(bmp,0,0,canvas.width,canvas.height);
    let src=canvas.toDataURL("image/png");
    if(src.length>Math.ceil(MAX_IMAGE_BYTES/3)*4) {
      ctx.globalCompositeOperation="destination-over";ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);
      src=canvas.toDataURL("image/jpeg",0.85);
    }
    const attrs={src,alt:file.name.replace(/\.[^.]+$/,"").replace(/[\u0000-\u001f\u007f]/g," ").slice(0,256),width:canvas.width,height:canvas.height};
    validateImage(attrs);return attrs;
  } finally {bmp.close();}
}
export const imageSpec={
  group:"block",atom:true,selectable:true,draggable:true,
  attrs:{src:{},alt:{default:""},width:{},height:{}},
  // Do not import image URLs from clipboard HTML. Only the local-file action
  // or a validated .nmath project may introduce a raster image.
  toDOM(node){const a=node.attrs;return ["img",{class:"worksheet-image",src:a.src,alt:a.alt,width:a.width,height:a.height}];}
};
