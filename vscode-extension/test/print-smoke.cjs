"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {chromium}=require("../../qa/node_modules/playwright-core");
const {printableHtml}=require("../host");
(async()=>{
  const text=(tag,children,attrs={})=>({tag,children,attrs});
  const tree=text("div",[
    text("p",["Before ",text("span",[text("math",[text("mfrac",[text("mn",["1"]),text("mn",["2"])])],{display:"inline"})],{class:"static-math static-inline"})," after."]),
    ...Array.from({length:100},(_,i)=>text("p",["Printable line "+(i+1)]))
  ]);
  const html=printableHtml(JSON.stringify(tree));
  const browser=await chromium.launch({channel:"msedge",headless:true});
  try{
    const page=await browser.newPage();
    const remote=[];page.on("request",r=>remote.push(r.url()));
    await page.setContent(html);
    assert.deepEqual(remote,[]);
    const outfile=path.resolve(__dirname,"../../dist-vscode/print-smoke.pdf");
    await page.pdf({path:outfile,preferCSSPageSize:true,printBackground:false});
    assert.ok((await fs.stat(outfile)).size>5000);
    console.log("Printable HTML generated actual multipage Edge PDF:",outfile);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
