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
    const seed={version:2,doc:{type:"doc",content:[{type:"paragraph",content:[{type:"text",text:"Keep current worksheet"},{type:"math_inline",attrs:{id:"keep",latex:"x+1"}}]}]}};
    const load=data=>page.evaluate(data=>window.NeroMathQA.importProject(JSON.stringify(data)),data);
    assert.equal(await load(seed),true);
    const snapshot=await page.evaluate(()=>JSON.stringify(window.NeroMathQA.project()));
    const asDoc=content=>({version:2,doc:{type:"doc",content}});
    const text={type:"text",text:"x"};
    let deep={type:"paragraph",content:[text]};
    for(let i=0;i<70;i++)deep={type:"blockquote",content:[deep]};
    const invalid=[
      null, {version:99,doc:seed.doc},
      {version:2,doc:{type:"paragraph",content:[text]}},
      asDoc([{type:"paragraph",content:[{type:"doc",content:[]}]}]),
      asDoc([{type:"heading",attrs:{level:99},content:[text]}]),
      asDoc([{type:"heading",attrs:{level:"script"},content:[text]}]),
      asDoc([{type:"paragraph",content:[{type:"math_inline",attrs:{id:"x",latex:[]}}]}]),
      asDoc([{type:"paragraph",content:[{type:"math_inline",attrs:{id:"x".repeat(257),latex:"1"}}]}]),
      asDoc([{type:"paragraph",content:[{type:"math_inline",attrs:{id:"bad\0id",latex:"1"}}]}]),
      asDoc([{type:"paragraph",content:[{type:"math_inline",attrs:{id:"x",latex:"x".repeat(16001)}}]}]),
      asDoc([{type:"paragraph",content:[{type:"text",text:""}]}]),
      asDoc([{type:"paragraph",content:[{type:"text",text:"x",marks:[{type:"link",attrs:{href:"https://example.invalid"}}]}]}]),
      asDoc([{type:"image",attrs:{src:"https://example.invalid/a.png"}}]),
      asDoc([{type:"ordered_list",attrs:{order:-1},content:[]}]),
      asDoc([deep]),
      asDoc(Array.from({length:50001},()=>({type:"paragraph"}))),
      {version:1,rows:[{kind:"mixed",pieces:[null]}]},
      {version:1,rows:[{kind:"math",value:{not:"latex"}}]}
    ];
    for(const [index,bad] of invalid.entries()){
      assert.equal(await load(bad),false,"invalid case "+index+" accepted");
      assert.equal(await page.evaluate(()=>JSON.stringify(window.NeroMathQA.project())),snapshot,"invalid load replaced worksheet: "+index);
    }
    assert.equal(await page.evaluate(()=>window.NeroMathQA.importProject("x".repeat(16777201))),false);
    assert.equal(await page.evaluate(()=>JSON.stringify(window.NeroMathQA.project())),snapshot);
    console.log("Invalid documents rejected without replacing the open worksheet:",invalid.length+1);

    // Known v1 migration and Unicode both ways through the shared model.
    const legacy={version:1,title:"Elaborato – عربي",rows:[{kind:"mixed",pieces:[{kind:"text",value:"prima "},{kind:"math",value:"x+1"},{kind:"text",value:" بعد"}]},{kind:"math",value:"\\frac{1}{2}"}]};
    assert.equal(await load(legacy),true);
    const migrated=await page.evaluate(()=>window.NeroMathQA.project());
    assert.equal(migrated.version,2);
    assert.equal(migrated.doc.content[1].content[2].text," بعد");
    assert.equal(migrated.doc.content[2].attrs.latex,"\\frac{1}{2}");

    const large=asDoc(Array.from({length:160},(_,i)=>({type:"paragraph",content:[{type:"text",text:"Riga "+i+" — اختبار "},...(i%4===0?[{type:"math_inline",attrs:{id:"eq-"+i,latex:"x^2+"+i}},{type:"text",text:" fine"}]:[])]})));
    const start=Date.now();
    assert.equal(await load(large),true);
    assert.equal(await page.locator(".math-node").count(),40);
    // End-of-document typing without deleting any inline formula.
    await page.locator(".ProseMirror p").last().scrollIntoViewIfNeeded();
    await page.locator(".ProseMirror p").last().click();
    await page.keyboard.press("Control+End");
    await page.keyboard.insertText(" – ultimo testo محفوظ");
    assert.equal(await page.locator(".math-node").count(),40);
    const saved=await page.evaluate(()=>window.NeroMathQA.project());
    await page.evaluate(()=>window.NeroMathQA.runAutosave());
    const wire=await page.evaluate(()=>window.__messages.filter(m=>m.startsWith("autosave|")).at(-1));
    assert.deepEqual(JSON.parse(wire.slice("autosave|".length)),saved);
    assert.equal(await load(saved),true);
    assert.deepEqual(await page.evaluate(()=>window.NeroMathQA.project()),saved);
    console.log("160 paragraphs / 40 editable equations / Unicode autosave and reload:",Date.now()-start,"ms");

    // New worksheet must preserve dirty content if the user declines.
    await page.locator(".ProseMirror p").last().click();
    await page.keyboard.press("Control+End");await page.keyboard.insertText(" dirty");
    const beforeNew=await page.evaluate(()=>window.NeroMathQA.project());
    page.once("dialog",d=>d.dismiss());
    await page.locator("#newproject").click();
    assert.deepEqual(await page.evaluate(()=>window.NeroMathQA.project()),beforeNew);
    page.once("dialog",d=>d.accept());
    await page.locator("#newproject").click();
    assert.equal(await page.locator(".math-node").count(),0);
    assert.deepEqual(await page.evaluate(()=>window.NeroMathQA.project()),{version:2,doc:{type:"doc",content:[{type:"paragraph"}]}});
    console.log("New worksheet: cancellation preserves dirty document; explicit discard resets it");
    // Hosts that sandbox browser modals supply an asynchronous confirmation.
    await page.locator(".ProseMirror").click();await page.keyboard.insertText("Host confirmation test");
    const asyncOriginal=await page.evaluate(()=>window.NeroMathQA.project());
    await page.evaluate(()=>{window.NeroMathHost={confirm:async()=>false};});
    await page.locator("#newproject").click();
    assert.deepEqual(await page.evaluate(()=>window.NeroMathQA.project()),asyncOriginal);
    await page.evaluate(()=>{window.NeroMathHost={confirm:async()=>true};});
    await page.locator("#newproject").click();
    await page.waitForFunction(()=>window.NeroMathQA.project().doc.content[0].content===undefined);
    assert.deepEqual(await page.evaluate(()=>window.NeroMathQA.project()),{version:2,doc:{type:"doc",content:[{type:"paragraph"}]}});
    console.log("Sandboxed host asynchronous confirmation: cancel and accept");
    // Continuous typing without a 1.2 second idle gap must still persist a draft.
    await page.evaluate(()=>window.__messages.length=0);
    await page.locator(".ProseMirror").click();
    await page.keyboard.type("abcdefghijklmn",{delay:300});
    const periodic=await page.evaluate(()=>window.__messages.filter(m=>m.startsWith("autosave|")));
    assert.ok(periodic.length>0,"continuous typing never autosaved");
    assert.ok(JSON.parse(periodic[0].slice(9)).doc.content[0].content[0].text.length>=5);
    console.log("Bounded autosave during uninterrupted typing: OK");
    // Save snapshots must not clear edits made while an async dialog is open.
    await page.locator("#saveproject").click();
    const saveWire=await page.evaluate(()=>window.__messages.filter(m=>m.startsWith("saveproject|")).at(-1));
    assert.ok(saveWire);
    // Clicking the toolbar transfers focus out of the editor. Explicitly return
    // to the worksheet, then prove a real document edit happened before the ack.
    await page.locator(".ProseMirror p").last().click();
    await page.keyboard.press("Control+End");await page.keyboard.insertText(" later edits");
    const editedSnapshot=await page.evaluate(()=>window.NeroMathQA.project());
    assert.notDeepEqual(editedSnapshot,JSON.parse(saveWire.slice("saveproject|".length)));
    assert.ok((await page.locator(".ProseMirror").textContent()).includes("later edits"));
    await page.evaluate(()=>window.__nativeReply("ok|Foglio modificabile salvato."));
    assert.equal(await page.locator("#document-name").getAttribute("data-dirty"),"true");
    assert.ok((await page.locator(".ProseMirror").textContent()).includes("later edits"));
    assert.ok((await page.evaluate(()=>window.__messages.filter(m=>m.startsWith("autosave|")).at(-1))).includes("later edits"));
    await page.locator("#saveas").click();
    assert.ok(await page.evaluate(()=>window.__messages.some(m=>m.startsWith("saveas|"))));
    await page.evaluate(()=>{window.__nativeReply("projectname|C:\\private\\fixture.nmath");window.__nativeReply("ok|Foglio modificabile salvato.");});
    assert.equal(await page.locator("#document-name").textContent(),"fixture.nmath");
    assert.equal(await page.locator("#document-name").getAttribute("data-dirty"),"false");

    // A late open response must never replace newer typing.
    await page.locator("#loadproject").click();
    await page.locator(".ProseMirror").click();await page.keyboard.press("Control+End");await page.keyboard.insertText(" newer");
    const newer=await page.evaluate(()=>window.NeroMathQA.project());
    await page.evaluate(d=>window.__nativeReply("load|"+JSON.stringify(d)),seed);
    assert.deepEqual(await page.evaluate(()=>window.NeroMathQA.project()),newer);
    assert.ok(await page.evaluate(()=>window.__messages.includes("loadrejected|1")));
    // Valid load with no intervening edits acknowledges native path binding.
    await page.locator("#loadproject").click();
    await page.evaluate(d=>window.__nativeReply("load|"+JSON.stringify(d)),seed);
    assert.ok(await page.evaluate(()=>window.__messages.includes("loadaccepted|1")));
    await page.locator("#pdfpreview").click();
    assert.ok(await page.evaluate(()=>window.__messages.includes("pdfpreview|1")));
    assert.ok(await page.locator("#printDocument .static-math").count());
    // New resets native bound path and the visible filename.
    await page.locator("#newproject").click();
    assert.equal(await page.locator("#document-name").textContent(),"Senza titolo");
    assert.ok(await page.evaluate(()=>window.__messages.includes("newproject|1")));
    console.log("Save As, stale save/open protection, filename, PDF preview and New identity: OK");
    assert.deepEqual(errors,[]);
    assert.deepEqual(remote,[]);
  } finally {await browser.close();server.close();}
})().catch(err=>{console.error(err);server.close();process.exitCode=1;});
