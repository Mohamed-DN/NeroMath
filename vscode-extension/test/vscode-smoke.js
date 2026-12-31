"use strict";
const vscode=require("vscode");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {chromium}=require("../../qa/node_modules/playwright-core");

async function worksheetFrame(browser){
  const deadline=Date.now()+25000;
  while(Date.now()<deadline){
    for(const context of browser.contexts())for(const page of context.pages()){
      for(const frame of page.frames()){
        try{if(await frame.locator(".ProseMirror").count())return frame;}catch{}
      }
    }
    await new Promise(resolve=>setTimeout(resolve,300));
  }
  throw new Error("NeroMath webview did not initialize: "+browser.contexts().flatMap(c=>c.pages().flatMap(p=>p.frames().map(f=>f.url()))).join("\n"));
}

exports.run=async()=>{
  const results=path.resolve(__dirname,"../../dist-vscode/qa-result.txt");
  let browser;
  try{
    const fixture=vscode.Uri.file(path.resolve(__dirname,"../../dist-vscode/vscode-smoke.nmath"));
    const example={version:2,doc:{type:"doc",content:[{type:"paragraph",content:[{type:"text",text:"Actual extension host fixture"}]}]}};
    await fs.writeFile(fixture.fsPath,JSON.stringify(example));
    const panel=await vscode.commands.executeCommand("neromath.openWorksheet",fixture);
    assert.ok(panel?.webview,"Extension command returned a real webview panel");
    browser=await chromium.connectOverCDP("http://127.0.0.1:"+process.env.NEROMATH_VSCODE_CDP);
    const frame=await worksheetFrame(browser);
    await frame.locator(".ProseMirror").waitFor();
    assert.equal(await frame.locator("#tabs button").count(),8);
    await frame.waitForFunction(()=>window.NeroMathQA?.project().doc.content.length>0);
    // Directly open known fixture using the actual extension host, not a mock bridge.
    const expected=JSON.parse(await fs.readFile(fixture.fsPath,"utf8"));
    await frame.waitForFunction(()=>window.NeroMathQA.project().doc.content[0]?.content?.[0]?.text==="Actual extension host fixture");
    // Explorer-opened URI binds only after the actual shared import accepts it.
    await frame.waitForFunction(()=>document.getElementById("document-name")?.textContent.includes("vscode-smoke.nmath"));
    const p=frame.locator(".ProseMirror p").first();
    await p.click();await frame.page().keyboard.press("End");await frame.page().keyboard.type(" saved");
    await frame.locator("#saveproject").click();
    // Bound Save must write the same synthetic URI without a Save As dialog.
    const saveDeadline=Date.now()+10000;
    let saved=false;
    while(Date.now()<saveDeadline){
      const onDisk=JSON.parse(await fs.readFile(fixture.fsPath,"utf8"));
      if(onDisk.doc.content[0].content[0].text==="Actual extension host fixture saved"){saved=true;break;}
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    assert.ok(saved,"Bound Save did not update the existing fixture");
    await frame.waitForFunction(()=>document.getElementById("feedback").textContent.includes("salvato"));
    await frame.locator("#newproject").click();
    await frame.waitForFunction(()=>!document.getElementById("document-name")?.textContent.includes("vscode-smoke.nmath"));
    assert.equal(JSON.parse(await fs.readFile(fixture.fsPath,"utf8")).doc.content[0].content[0].text,"Actual extension host fixture saved");
    // Actual keyboard editing on both sides of an inline formula.
    await frame.evaluate(()=>window.NeroMathQA.importProject(JSON.stringify({
      version:2,doc:{type:"doc",content:[{type:"paragraph",content:[
        {type:"text",text:"Before "},{type:"math_inline",attrs:{id:"qa",latex:"x+1"}},
        {type:"text",text:" after."}
      ]}]}
    })));
    const math=frame.locator('[data-mathid="qa"] math-field');
    await math.click();await math.evaluate(el=>{el.position=0;});
    const page=frame.page();
    await page.keyboard.press("ArrowLeft");await page.keyboard.type("LEFT ");
    await math.click();await page.keyboard.press("Escape");await page.keyboard.type("RIGHT ");
    assert.deepEqual(await frame.evaluate(()=>window.NeroMathQA.project().doc.content[0].content.map(n=>n.type==="text"?n.text:n.attrs.latex)),["Before LEFT ","x+1","RIGHT  after."]);
    await frame.locator("#keyboard").click();await frame.locator("#keypanel").waitFor({state:"visible"});
    assert.match(await frame.locator("#pdf .btn-label").textContent(),/PDF via browser/);
    // Real preview is a separate, scriptless VS Code webview containing static MathML.
    await frame.locator("#pdfpreview").click();
    let preview;
    const previewDeadline=Date.now()+10000;
    while(Date.now()<previewDeadline&&!preview){
      for(const context of browser.contexts())for(const app of context.pages())for(const candidate of app.frames()){
        try{
          if(candidate!==frame&&await candidate.locator("math").count()&&
             (await candidate.locator("body").textContent())?.includes("Before LEFT"))preview=candidate;
        }catch{}
      }
      if(!preview)await new Promise(resolve=>setTimeout(resolve,200));
    }
    assert.ok(preview,"Separate A4 preview did not open");
    assert.ok((await preview.locator("meta[http-equiv=Content-Security-Policy]").getAttribute("content")).includes("default-src 'none'"));
    panel.reveal();
    await frame.evaluate(()=>window.NeroMathQA.runAutosave());
    await frame.locator("#autosave-state").waitFor({state:"visible"});
    await frame.waitForFunction(()=>document.getElementById("autosave-state").textContent.length>0);
    // Verify the real extension host wrote the draft to its isolated profile.
    const profile=process.env.NEROMATH_VSCODE_PROFILE;
    if(profile){
      const drafts=path.join(profile,"User","globalStorage","mohamed-dn.neromath","drafts");
      const names=(await fs.readdir(drafts)).filter(name=>/^draft-\d+-\d+\.nmath$/.test(name));
      const bodies=await Promise.all(names.map(name=>fs.readFile(path.join(drafts,name),"utf8")));
      assert.ok(bodies.some(body=>body.includes("Before LEFT")&&body.includes("x+1")));
    }
    // Close only our synthetic worksheet and recover its inactive autosave
    // through a new real extension tab.
    panel.dispose();
    await new Promise(resolve=>setTimeout(resolve,300));
    const recoveryPanel=await vscode.commands.executeCommand("neromath.open");
    assert.ok(recoveryPanel?.webview);
    const recovery=await worksheetFrame(browser);
    await recovery.locator("#recovery-banner").waitFor({state:"visible"});
    await recovery.locator("#recovery-restore").click();
    await recovery.waitForFunction(()=>window.NeroMathQA.project().doc.content[0]?.content?.[0]?.text==="Before LEFT ");
    const recovered=await recovery.evaluate(()=>window.NeroMathQA.project().doc.content[0].content.map(n=>n.type==="text"?n.text:n.attrs.latex));
    assert.deepEqual(recovered,["Before LEFT ","x+1","RIGHT  after."]);
    assert.ok(await recovery.evaluate(()=>typeof window.NeroMathHost.confirm==="function"));
    recoveryPanel.dispose();
    const extension=vscode.extensions.getExtension("Mohamed-DN.neromath");
    assert.ok(extension?.isActive);
    const result="VS Code desktop webview: activated, local assets loaded, .nmath host open, accepted URI bound Save, New unbinds, inline caret preserved, keypad, A4 preview, PDF via browser label, real autosave and close/reopen recovery OK";
    await fs.writeFile(results,result);
    console.log(result);
  }catch(error){await fs.writeFile(results,String(error.stack||error));throw error;}
  finally{if(browser)browser.close().catch(()=>{});}
};
