/** Browser-level adversarial project and long-document roundtrip QA. */
const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
const http=require("node:http");
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"../assets");
const mime={".html":"text/html",".css":"text/css",".js":"application/javascript",".woff2":"font/woff2",".wav":"audio/wav",".woff":"font/woff"};
const server=http.createServer((req,res)=>{
  const p=path.resolve(root,"."+new URL(req.url,"http://127.0.0.1").pathname);
  if(!p.startsWith(root+path.sep)||!fs.existsSync(p)){res.writeHead(404);res.end();return;}
  res.setHeader("Content-Type",mime[path.extname(p)]||"application/octet-stream");fs.createReadStream(p).pipe(res);
});
(async()=>{
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const browser=await chromium.launch({channel:"msedge",headless:true});
  try {
    const page=await browser.newPage({viewport:{width:1300,height:1000}});
    const errors=[],remote=[];
    page.on("pageerror",err=>errors.push(err.message));
    page.on("request",r=>{if(!r.url().startsWith("http://127.0.0.1:")&&!r.url().startsWith("data:")&&!r.url().startsWith("blob:"))remote.push(r.url());});
    await page.addInitScript(()=>{window.__messages=[];const listeners=[];window.chrome=window.chrome||{};window.chrome.webview={postMessage:s=>window.__messages.push(s),addEventListener:(name,fn)=>listeners.push(fn)};window.__nativeReply=s=>listeners.forEach(fn=>fn({data:s}));});
    await page.goto("http://127.0.0.1:"+server.address().port+"/index.html");
    await page.waitForFunction(()=>!!window.NeroMathQA);
    await page.locator("#lang").selectOption("en");
    await page.locator("#table").click();
    assert.equal(await page.locator(".ProseMirror table tr").count(),3);
    await page.locator(".ProseMirror th").first().click();
    await page.keyboard.insertText("Time");
    await page.keyboard.press("Tab");
    await page.keyboard.insertText("Requests");
    assert.equal(await page.locator(".ProseMirror th").nth(1).innerText(),"Requests");
    await page.keyboard.press("Shift+Tab");
    assert.equal(await page.evaluate(()=>getSelection().anchorNode.parentElement.closest("th").innerText),"Time");
    await page.locator("#addrow").click();
    assert.equal(await page.locator(".ProseMirror tr").count(),4);
    await page.locator("#addcol").click();
    assert.equal(await page.locator(".ProseMirror tr").first().locator("th,td").count(),4);
    await page.locator("#delcol").click();
    assert.equal(await page.locator(".ProseMirror tr").first().locator("th,td").count(),3);
    await page.locator("#delrow").click();
    assert.equal(await page.locator(".ProseMirror tr").count(),3);
    await page.locator(".ProseMirror td").first().click();
    await page.keyboard.insertText("sample");
    await page.locator("#mathinline").click();
    const field=page.locator(".ProseMirror math-field");
    await field.evaluate(el=>{el.value="x+1";el.dispatchEvent(new Event("input",{bubbles:true}));});
    await page.locator(".ProseMirror > p").last().click();
    const png=await page.evaluate(()=>{
      const c=document.createElement("canvas");c.width=32;c.height=24;
      const ctx=c.getContext("2d");ctx.fillStyle="#115588";ctx.fillRect(0,0,32,24);ctx.fillStyle="#fff";ctx.fillRect(8,8,16,8);
      return c.toDataURL("image/png").split(",")[1];
    });
    await page.locator("#image-file").setInputFiles({name:"synthetic-chart.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});
    await page.locator(".ProseMirror .worksheet-image").waitFor();
    assert.equal(await page.locator(".ProseMirror .worksheet-image").getAttribute("alt"),"synthetic-chart");
    await page.locator(".ProseMirror .worksheet-image").click();
    await page.locator("#image-alt").fill("Blue chart with white rectangle");
    await page.locator("#image-alt").press("Tab");
    assert.equal(await page.locator(".ProseMirror .worksheet-image").getAttribute("alt"),"Blue chart with white rectangle");
    const saved=await page.evaluate(()=>window.NeroMathQA.project());
    assert.equal(saved.version,3);
    const load=data=>page.evaluate(data=>window.NeroMathQA.importProject(JSON.stringify(data)),data);
    assert.equal(await load(saved),true);
    assert.deepEqual(await page.evaluate(()=>window.NeroMathQA.project()),saved);
    // More than a MIME label: forged data, source URLs, unsafe alt, huge span,
    // a table with holes, and a v2 rich document all fail before mutation.
    const mutate=fn=>{const x=JSON.parse(JSON.stringify(saved));fn(x);return x;};
    const image=x=>x.doc.content.find(n=>n.type==="image");
    const table=x=>x.doc.content.find(n=>n.type==="table");
    const invalid=[
      mutate(x=>x.version=2),
      mutate(x=>image(x).attrs.src="https://example.invalid/x.png"),
      mutate(x=>image(x).attrs.src="data:image/svg+xml;base64,PHN2Zz4="),
      mutate(x=>image(x).attrs.src="data:image/png;base64,PHN2Zz4="),
      mutate(x=>image(x).attrs.width=1000000),
      mutate(x=>image(x).attrs.src="data:image/png;base64,"+Buffer.from(png,"base64").subarray(0,24).toString("base64")),
      mutate(x=>image(x).attrs.alt="bad\0text"),
      mutate(x=>table(x).content[0].content[0].attrs.colspan=999999999),
      mutate(x=>table(x).content[1].content.pop())
    ];
    for(const bad of invalid){
      assert.equal(await load(bad),false);
      assert.deepEqual(await page.evaluate(()=>window.NeroMathQA.project()),saved);
    }
    await page.locator("#image-file").setInputFiles({name:"fake.png",mimeType:"image/png",buffer:Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>")});
    await page.waitForFunction(()=>document.querySelector("#feedback").textContent.includes("Invalid or oversized"));
    assert.deepEqual(await page.evaluate(()=>window.NeroMathQA.project()),saved);
    await page.evaluate(()=>window.NeroMathQA.preparePrint());
    assert.equal(await page.locator("#printDocument table tbody > tr").count(),3);
    assert.equal(await page.locator("#printDocument img").getAttribute("alt"),"Blue chart with white rectangle");
    const md=await page.evaluate(()=>window.NeroMathQA.markdown());
    assert.match(md,/<table><tbody>/);assert.match(md,/data:image\/png;base64,/);assert.match(md,/Blue chart with white rectangle/);
    const pdf=await page.pdf({preferCSSPageSize:true,printBackground:true});
    assert.equal(pdf.subarray(0,4).toString(),"%PDF");
    assert.match(pdf.toString("latin1"),/\/Subtype \/Image/);
    assert.deepEqual(remote,[]);assert.deepEqual(errors,[]);
    await page.locator(".ProseMirror td").first().click();
    await page.locator("#deltable").click();
    assert.equal(await page.locator(".ProseMirror table").count(),0);
    console.log("Table editing, tab order, formulas, row/column controls, raster image/alt, v3 roundtrip, malicious import safety, local-only PDF/Markdown and table deletion: OK");
  } finally {await browser.close();server.close();}
})().catch(err=>{console.error(err);server.close();process.exitCode=1;});