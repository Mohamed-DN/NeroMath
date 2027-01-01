"use strict";
// The real standalone NeroMath.exe with the real Windows dialogs: Save, Save As,
// Open, Markdown and PDF, every answer a person can give, a file changed by
// somebody else, two windows at once, a killed process and a crashed editor.
// Windows only. Build the standalone edition first. From an administrator prompt
// WebView2 ignores the debugging port given here: set it as the workflow does.
const assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path"),net=require("node:net");
const {spawn,execFileSync}=require("node:child_process");
const {chromium}=require("playwright-core");
if(process.platform!=="win32")throw new Error("This test drives Windows dialogs.");
const exe=path.resolve("dist-standalone/NeroMath/NeroMath.exe");
const root=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),"neromath-dialogs-")));
const data=path.join(root,"data"),files=path.join(root,"Compiti è π");
fs.mkdirSync(data);fs.mkdirSync(files);
const read=name=>fs.readFileSync(path.join(files,name),"utf8");
const drafts=()=>fs.existsSync(path.join(data,"drafts"))?fs.readdirSync(path.join(data,"drafts")).filter(n=>/^draft-\d+-\d+\.nmath$/.test(n)):[];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(check,label,ms=20000){const end=Date.now()+ms;let last;do{try{const v=await check();if(v)return v;}catch(e){last=e;}await wait(100);}while(Date.now()<end);throw new Error("Timeout: "+label+(last?" ("+last.message+")":""));}
const freePort=()=>new Promise(done=>{const s=net.createServer();s.listen(0,"127.0.0.1",()=>{const {port}=s.address();s.close(()=>done(port));});});
const running=new Set();
function dialog(app,action,file){
  const out=execFileSync("powershell",["-NoProfile","-ExecutionPolicy","Bypass","-File","qa/windows-dialog.ps1","-ProcessId",String(app.pid),"-Action",action,...(file?["-Path",file]:[])],{encoding:"utf8",stdio:["ignore","pipe","inherit"]});
  return{title:/^title\|(.*)$/m.exec(out)?.[1].trim(),// Windows may hide the extension, as Explorer does.
    proposed:/^proposed\|(.*)$/m.exec(out)?.[1].trim().replace(/\.(nmath|md|pdf)$/,"")};
}
(async()=>{
  const port=Number(process.env.NERO_CDP_PORT)||await freePort();
  // Both windows share one WebView2 profile, so they must ask for the same port.
  const start=()=>{
    const app=spawn(exe,[],{cwd:path.dirname(exe),stdio:"ignore",env:{...process.env,NEROMATH_DATA_DIR:data,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:"--remote-debugging-port="+port}});
    running.add(app);app.on("exit",()=>running.delete(app));return app;
  };
  let browser;
  const seen=new Set();
  // The page of the window started last.
  const attach=async()=>{
    const page=await until(async()=>{
      if(!browser?.isConnected()){browser=await chromium.connectOverCDP("http://127.0.0.1:"+port,{timeout:3000});}
      for(const p of browser.contexts().flatMap(c=>c.pages()))if(!seen.has(p)&&/index\.html/.test(p.url()))return p;
    },"the editor page",40000);
    seen.add(page);page.errors=[];page.questions=[];
    page.on("pageerror",e=>page.errors.push(String(e)));page.on("dialog",d=>{page.questions.push(d.message());d.accept();});
    await page.waitForFunction(()=>!!window.NeroMathQA);
    return page;
  };
  const feedback=(page,text)=>until(async()=>(await page.locator("#feedback").innerText()).match(text),"message "+text+", last was: "+page.url());
  const title=page=>page.evaluate(()=>{const e=document.querySelector(".document-name");return{name:e.textContent,dirty:e.dataset.dirty};});
  const write=async(page,text)=>{await page.locator(".ProseMirror > p").last().click();await page.keyboard.press("End");await page.keyboard.type(text);};
  const project=page=>page.evaluate(()=>{const p=window.NeroMathQA.project();return JSON.stringify(p.doc||p);});
  const same=async(page,name)=>{const f=JSON.parse(read(name));assert.equal(JSON.stringify(f.doc||f),await project(page),name+" holds the worksheet");};

  let app=start(),page=await attach();
  const first=path.join(files,"verifica è π.nmath"),second=path.join(files,"secondo.nmath");

  await write(page,"Uno");
  await page.click("#saveproject");
  let d=dialog(app,"cancel");
  assert.equal(d.proposed,"compito");
  await feedback(page,/annullato/);
  assert.equal((await title(page)).dirty,"true");
  assert.deepEqual(fs.readdirSync(files),[]);
  await until(()=>drafts().length===1,"the draft stays after a cancelled save");
  await page.click("#saveproject");dialog(app,"fill",first);
  await feedback(page,/salvato/);
  await same(page,"verifica è π.nmath");
  assert.deepEqual(await title(page),{name:"verifica è π.nmath",dirty:"false"});
  await until(()=>drafts().length===0,"the draft goes after a save");
  console.log("First save: dialog, cancel keeps the draft, accented name, exact content: OK");

  await write(page," due");
  await page.keyboard.press("Control+s");
  await until(()=>/due/.test(read("verifica è π.nmath")),"a bound save");
  dialog(app,"none");
  await same(page,"verifica è π.nmath");
  console.log("Second save goes to the same file and asks nothing: OK");

  fs.writeFileSync(second,"not to be lost");
  await write(page," tre");
  await page.click("#saveas");d=dialog(app,"fill",second);
  assert.equal(d.proposed,"verifica è π");
  dialog(app,"no");dialog(app,"cancel");
  await feedback(page,/annullato/);
  assert.equal(read("secondo.nmath"),"not to be lost");
  assert.doesNotMatch(read("verifica è π.nmath"),/tre/);
  await page.click("#saveas");dialog(app,"fill",second);dialog(app,"yes");
  await until(()=>/tre/.test(read("secondo.nmath")),"an accepted overwrite");
  await feedback(page,/salvato/);
  assert.equal((await title(page)).name,"secondo.nmath");
  assert.doesNotMatch(read("verifica è π.nmath"),/tre/);
  await page.click("#saveas");dialog(app,"fill",path.join(files,"senza estensione"));
  await until(()=>fs.existsSync(path.join(files,"senza estensione.nmath")),"the extension is added");
  await feedback(page,/salvato/);
  console.log("Save As: overwrite refused and accepted, extension added, the first file untouched: OK");

  const third=path.join(files,"senza estensione.nmath");
  fs.writeFileSync(third,"changed by somebody else");
  await write(page," quattro");
  await page.click("#saveproject");dialog(app,"no");
  await feedback(page,/conservati/);
  assert.equal(fs.readFileSync(third,"utf8"),"changed by somebody else");
  await until(()=>drafts().length===1,"the draft stays after a refused conflict");
  await page.click("#saveproject");dialog(app,"yes");
  await until(()=>/quattro/.test(fs.readFileSync(third,"utf8")),"an accepted conflict");
  await feedback(page,/salvato/);
  console.log("A file changed by another program is overwritten only after yes: OK");

  const before=await project(page);
  await page.click("#loadproject");dialog(app,"cancel");
  await feedback(page,/annullata/);
  fs.writeFileSync(path.join(files,"rovinato.nmath"),read("secondo.nmath").slice(0,-20));
  await page.click("#loadproject");dialog(app,"fill",path.join(files,"rovinato.nmath"));
  await until(async()=>(await page.locator("#feedback").getAttribute("class"))==="error"&&!/annullata/.test(await page.locator("#feedback").innerText()),"a damaged file is refused");
  assert.equal(await project(page),before);
  assert.equal((await title(page)).name,"senza estensione.nmath");
  await page.click("#loadproject");dialog(app,"fill",first);
  await until(async()=>(await title(page)).name==="verifica è π.nmath","an opened file");
  await same(page,"verifica è π.nmath");
  console.log("Open: cancel, damaged file refused with the worksheet intact, good file: OK");

  await page.click("#save");d=dialog(app,"fill",path.join(files,"foglio.md"));
  assert.equal(d.proposed,"compito");
  await until(()=>/Uno due/.test(read("foglio.md")),"the Markdown file");
  await feedback(page,/Markdown/);
  await page.click("#pdf");dialog(app,"fill",path.join(files,"foglio.pdf"));
  await until(()=>fs.existsSync(path.join(files,"foglio.pdf"))&&fs.readFileSync(path.join(files,"foglio.pdf")).subarray(0,5).toString()==="%PDF-","the PDF file",40000);
  console.log("Markdown and PDF dialogs write their files: OK");

  // Two windows at once.
  await write(page," finestra A");
  await until(()=>drafts().length===1,"the draft of the first window");
  const other=start(),otherPage=await attach();
  await wait(1500);
  assert.equal(await otherPage.locator("#recovery-banner").isVisible(),false,"a second window is not offered the live draft of the first");
  await write(otherPage,"finestra B");
  await until(()=>drafts().length===2,"each window has its own draft");
  dialog(other,"close");
  await until(()=>other.exitCode!==null,"the second window closes");
  assert.equal(other.exitCode,0);
  assert.equal(drafts().length,2);
  for(const name of drafts())fs.readFileSync(path.join(data,"drafts",name),"utf8").includes("finestra B")&&fs.unlinkSync(path.join(data,"drafts",name));
  assert.match(await project(page),/finestra A/);
  console.log("Two windows keep separate drafts: OK");

  // The editor process crashes: the window builds a new one and offers the draft.
  const session=await page.context().newCDPSession(page);
  session.send("Page.crash").catch(()=>{});
  page=await attach();
  await page.locator("#recovery-banner").waitFor({state:"visible"});
  await page.click("#recovery-restore");
  await until(async()=>/finestra A/.test(await project(page)),"the draft after an editor crash");
  assert.equal(app.exitCode,null);
  console.log("After an editor crash the same window comes back with the draft: OK");

  // The whole program is killed, as in a power cut.
  await write(page," e dopo");
  await until(()=>drafts().some(n=>/e dopo/.test(fs.readFileSync(path.join(data,"drafts",n),"utf8"))),"the last words are in the draft");
  app.kill();
  await until(()=>app.exitCode!==null||app.signalCode!==null,"the killed program");
  await browser.close().catch(()=>{});
  app=start();page=await attach();
  await page.locator("#recovery-banner").waitFor({state:"visible"});
  await page.click("#recovery-restore");
  await until(async()=>/finestra A e dopo/.test(await project(page)),"the draft after a kill");
  await page.click("#saveproject");dialog(app,"fill",path.join(files,"recuperato.nmath"));
  await until(()=>/e dopo/.test(read("recuperato.nmath")),"the recovered worksheet saved");
  await until(()=>drafts().length===0,"no draft is left");
  assert.deepEqual(page.errors,[]);
  dialog(app,"close");
  await until(()=>app.exitCode!==null,"the program closes");
  assert.equal(app.exitCode,0);
  console.log("After a killed program the draft is offered, recovered and saved: OK");
})().catch(e=>{
  console.error(e);process.exitCode=1;
  try{execFileSync("powershell",["-NoProfile","-Command","Add-Type -AssemblyName System.Windows.Forms,System.Drawing;$b=[Windows.Forms.SystemInformation]::VirtualScreen;$i=New-Object Drawing.Bitmap $b.Width,$b.Height;[Drawing.Graphics]::FromImage($i).CopyFromScreen($b.Location,[Drawing.Point]::Empty,$b.Size);$i.Save('qa\\windows-dialogs.png')"]);}catch{}
}).finally(async()=>{
  for(const app of running)app.kill();
  await wait(1500);
  try{fs.rmSync(root,{recursive:true,force:true,maxRetries:5,retryDelay:500});}catch{}
  process.exit();
});
