const {chromium}=require("playwright-core");
const assert=require("node:assert/strict"),http=require("node:http"),fs=require("node:fs"),path=require("node:path");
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
  try{
    const page=await browser.newPage({viewport:{width:1300,height:1000}});
    const errors=[],remote=[];
    page.on("pageerror",err=>errors.push(err.message));
    page.on("request",r=>{if(!r.url().startsWith("http://127.0.0.1:")&&!r.url().startsWith("data:")&&!r.url().startsWith("blob:"))remote.push(r.url());});
    await page.addInitScript(()=>{window.__messages=[];const listeners=[];window.chrome=window.chrome||{};window.chrome.webview={postMessage:s=>window.__messages.push(s),addEventListener:(name,fn)=>listeners.push(fn)};window.__nativeReply=s=>listeners.forEach(fn=>fn({data:s}));});
    await page.goto("http://127.0.0.1:"+server.address().port+"/index.html");
    await page.waitForFunction(()=>!!window.NeroMathQA);
    await page.locator(".ProseMirror").click();await page.keyboard.type("Graph of a function");
    await page.keyboard.press("Enter");
    await page.locator("#graph").click();
    assert.ok(await page.locator("#graph-dialog").isVisible());
    await page.locator("#graph-expr").fill("sin(x)");
    await page.locator("#graph-ymin").fill("-2");await page.locator("#graph-ymax").fill("2");
    await page.locator("#graph-render").click();
    assert.ok(await page.locator("#graph-preview-image").isVisible());
    assert.match(await page.locator("#graph-preview-image").getAttribute("src"),/^data:image\/png;base64,/);
    await page.locator("#graph-insert").click();
    let model=await page.evaluate(()=>window.NeroMathQA.project());
    assert.equal(model.version,3);
    const graph=model.doc.content.find(n=>n.type==="graph");
    assert.equal(graph.attrs.expr,"sin(x)");
    assert.equal(graph.attrs.yMin,-2);
    assert.ok((await page.locator(".worksheet-graph img").first().getAttribute("src")).startsWith("data:image/png;base64,"));
    // Selected graph is editable, never an irreversible pasted bitmap.
    await page.locator(".ProseMirror .worksheet-graph img").click();
    await page.locator("#graph-edit").waitFor({state:"visible"});
    await page.locator("#graph-edit").click();await page.locator("#graph-expr").fill("cos(x)");
    await page.locator("#graph-insert").click();
    model=await page.evaluate(()=>window.NeroMathQA.project());
    assert.equal(model.doc.content.find(n=>n.type==="graph").attrs.expr,"cos(x)");
    assert.equal(await page.evaluate(data=>window.NeroMathQA.importProject(JSON.stringify(data)),model),true);
    assert.equal(await page.locator(".ProseMirror .worksheet-graph").count(),1);
    // Invalid expression cannot introduce script, network or change the model.
    const tampered=JSON.parse(JSON.stringify(model));
    tampered.doc.content.find(n=>n.type==="graph").attrs.expr="window.location='https://example.invalid'";
    assert.equal(await page.evaluate(data=>window.NeroMathQA.importProject(JSON.stringify(data)),tampered),false);
    assert.deepEqual(await page.evaluate(()=>window.NeroMathQA.project()),model);
    await page.evaluate(()=>window.NeroMathQA.preparePrint());
    assert.match(await page.locator("#printDocument .worksheet-graph img").getAttribute("src"),/^data:image\/png;base64,/);
    assert.ok((await page.evaluate(()=>window.NeroMathQA.markdown())).includes("cos(x)"));
    await page.pdf({path:path.join(__dirname,"graph-worksheet.pdf"),preferCSSPageSize:true,printBackground:false});
    assert.ok(fs.statSync(path.join(__dirname,"graph-worksheet.pdf")).size>1000);
    await page.screenshot({path:path.join(__dirname,"graph-worksheet.png")});
    assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
    console.log("Graph UI: insert, preview, update, v3 reload, malicious expression rejection, PNG print/Markdown and offline PDF: OK");
  }finally{await browser.close();server.close();}
})().catch(err=>{console.error(err);server.close();process.exitCode=1;});
