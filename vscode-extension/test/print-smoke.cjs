"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {chromium}=require("../../qa/node_modules/playwright-core");
const {printableHtml}=require("../host");
(async()=>{
  const text=(tag,children,attrs={})=>({tag,children,attrs});
  const browser=await chromium.launch({channel:"msedge",headless:true});
  try{
    const page=await browser.newPage();
    const raster=await page.evaluate(()=>{const canvas=document.createElement("canvas");canvas.width=160;canvas.height=90;const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,160,90);ctx.strokeStyle="#225c99";ctx.beginPath();ctx.moveTo(4,86);ctx.lineTo(156,4);ctx.stroke();return canvas.toDataURL("image/png");});
    const tree=text("div",[
    text("p",["Before ",text("span",[text("math",[text("mfrac",[text("mn",["1"]),text("mn",["2"])])],{display:"inline"})],{class:"static-math static-inline"})," after."]),
    text("table",[text("tbody",[text("tr",[text("th",["A4 table cell"]),text("td",["Raster plot"])])])]),
    text("img",[],{src:raster,alt:"Synthetic plot",width:"160",height:"90"}),
    ...Array.from({length:100},(_,i)=>text("p",["Printable line "+(i+1)]))
  ]);
    const html=printableHtml(JSON.stringify(tree));
    const remote=[];page.on("request",r=>{if(/^https?:/.test(r.url()))remote.push(r.url());});
    await page.setContent(html);
    assert.deepEqual(remote,[]);
    assert.equal(await page.locator("table th").textContent(),"A4 table cell");
    assert.deepEqual(await page.locator("img").evaluate(img=>[img.complete,img.naturalWidth,img.naturalHeight]),[true,160,90]);
    const outfile=path.resolve(__dirname,"../../dist-vscode/print-smoke.pdf");
    await page.pdf({path:outfile,preferCSSPageSize:true,printBackground:false});
    assert.ok((await fs.stat(outfile)).size>5000);
    console.log("Printable HTML generated actual multipage Edge PDF:",outfile);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
