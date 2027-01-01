const assert=require("node:assert/strict"),http=require("node:http"),fs=require("node:fs"),path=require("node:path");
const {launch}=require("./browser.cjs");
const root=path.resolve(__dirname,"../assets"),mime={".html":"text/html",".css":"text/css",".js":"application/javascript",".woff2":"font/woff2",".wav":"audio/wav",".woff":"font/woff"};
const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://127.0.0.1").pathname;const f=path.resolve(root,"."+u);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)){res.writeHead(404);res.end();return;}res.setHeader("Content-Type",mime[path.extname(f)]||"application/octet-stream");fs.createReadStream(f).pipe(res);});
(async()=>{
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const browser=await launch();
 const page=await browser.newPage({viewport:{width:1300,height:1000}});
 const errors=[],remote=[];page.on("pageerror",e=>errors.push(e.message));page.on("request",r=>{if(!r.url().startsWith("http://127.0.0.1:")&&!r.url().startsWith("data:")&&!r.url().startsWith("blob:"))remote.push(r.url());});
 await page.addInitScript(()=>{window.__messages=[];const listeners=[];window.chrome=window.chrome||{};window.chrome.webview={postMessage:s=>window.__messages.push(s),addEventListener:(name,fn)=>listeners.push(fn)};window.__nativeReply=s=>listeners.forEach(fn=>fn({data:s}));});
 await page.goto("http://127.0.0.1:"+server.address().port+"/index.html");await page.waitForSelector(".ProseMirror");
 assert.equal(await page.locator("#tabs button").count(),9);
 assert.ok(await page.getByRole("tab",{name:"Annotazioni",exact:true}).isVisible());
 await page.locator("#symbol-search").fill("integrale definito");
 assert.equal(await page.locator("#palette button").count(),1);
 assert.equal(await page.locator("#palette button").first().getAttribute("aria-label"),"Integrale definito");
 await page.locator("#symbol-search").fill("unlikely-no-match-123");
 assert.equal(await page.locator("#palette button").count(),0);
 assert.ok(await page.locator(".symbol-empty").isVisible());
 await page.locator("#symbol-search").press("Escape");
 assert.equal(await page.locator("#symbol-search").inputValue(),"");
 assert.ok((await page.locator("#palette button").count())>5);
 assert.equal((await page.locator("#feedback").textContent()).trim(),"","blank worksheet should not show helper text");
 await page.locator(".ProseMirror").click({position:{x:10,y:15}});await page.keyboard.type("Il risultato è ");
 await page.getByRole("button",{name:"Frazione",exact:true}).click();
 await page.locator(".math-node math-field").waitFor();
 const mf=page.locator(".math-node math-field").first();assert.match(await mf.evaluate(e=>e.value),/frac/);
 await mf.evaluate(e=>{e.focus();e.value="\\frac{3}{4}";e.dispatchEvent(new Event("input",{bubbles:true}));});
 await page.keyboard.press("Escape");await page.keyboard.type(" quindi è positivo.");await page.keyboard.press("Enter");
 let project=await page.evaluate(()=>window.NeroMathQA.project());console.log(JSON.stringify(project));
 assert.equal(project.doc.content[0].content[1].type,"math_inline");
 assert.equal(project.doc.content[0].content[2].text," quindi è positivo.");
 await page.locator("#mathblock").click();
 const block=page.locator(".block-math math-field");await block.waitFor();
 await block.evaluate(e=>{e.focus();e.value="\\lim_{x\\to 0}\\frac{\\sin x}{x}=1";e.dispatchEvent(new Event("input",{bubbles:true}));});
 await page.keyboard.press("Escape");
 await page.getByRole("button",{name:"Salva",exact:true}).click();
 let msg=await page.evaluate(()=>window.__messages.find(x=>x.startsWith("saveproject|")));assert.ok(msg);project=JSON.parse(msg.slice(12));assert.equal(project.version,2);
 await page.evaluate(()=>window.__nativeReply("ok|Foglio modificabile salvato."));
 await page.getByRole("button",{name:"Inserisci nel file",exact:true}).click();let sheet=await page.evaluate(()=>window.__messages.find(x=>x.startsWith("sheet|")));assert.ok(sheet.includes("$\\frac{3}{4}$ quindi è positivo."));assert.ok(sheet.includes("\\lim"));
 await page.evaluate(p=>window.__nativeReply("load|"+JSON.stringify(p)),project);assert.equal(await page.locator(".inline-math").count(),1);assert.equal(await page.locator(".block-math").count(),1);
 await page.getByRole("button",{name:"Esporta PDF",exact:true}).click();assert.ok((await page.evaluate(()=>window.__messages)).includes("pdf|1"));
 await page.screenshot({path:path.join(__dirname,"word-sheet.png")});await page.pdf({path:path.join(__dirname,"word-sheet.pdf"),preferCSSPageSize:true,printBackground:false});
 assert.ok(fs.statSync(path.join(__dirname,"word-sheet.pdf")).size>1000);
 // drag a structured heading then a rule into the continuous document
 await page.locator("#exercise").dragTo(page.locator(".ProseMirror p").first(),{targetPosition:{x:2,y:4}});
 assert.equal(await page.locator(".ProseMirror h2").count(),1);
 await page.locator("#line").dragTo(page.locator(".ProseMirror p").last(),{targetPosition:{x:3,y:3}});
 assert.ok(await page.locator(".ProseMirror hr").count());
 await page.locator("#theme").selectOption("dark");assert.equal(await page.locator("body").getAttribute("data-theme"),"dark");
 await page.screenshot({path:path.join(__dirname,"dark-theme.png")});
 await page.locator("#theme").selectOption("white");await page.locator("#zoom").selectOption("1");const paper=await page.locator(".paper").boundingBox();assert.ok(paper.width>790&&paper.width<799&&paper.height>1115);
 await page.evaluate(()=>window.NeroMathQA.importProject(JSON.stringify({version:2,doc:{type:"doc",content:[{type:"paragraph",content:[{type:"text",text:"prima dopo"}]}]}})));
await page.locator("#zoom").selectOption(".8");
const position=await page.locator(".ProseMirror p").evaluate(p=>{const r=document.createRange();r.setStart(p.firstChild,6);r.setEnd(p.firstChild,6);const caret=r.getBoundingClientRect(),box=p.getBoundingClientRect();return {x:Math.max(1,caret.left-box.left),y:Math.max(1,caret.top-box.top+6)};});
await page.getByRole("button",{name:"Frazione",exact:true}).dragTo(page.locator(".ProseMirror p"),{targetPosition:position});
const dragDoc=await page.evaluate(()=>window.NeroMathQA.project());assert.equal(dragDoc.doc.content[0].content[1].type,"math_inline");
assert.equal(dragDoc.doc.content[0].content[0].text,"prima ");
assert.equal(dragDoc.doc.content[0].content[2].text,"dopo");
console.log("DRAG FORMULA AT EXACT TEXT CARET: OK");
 await page.locator("#keyboard").click();await page.locator("#keypanel").waitFor();
 const kb=await page.locator("#keypanel").boundingBox(),canvas=await page.locator("#canvas").boundingBox();
 assert.ok(kb.x>=canvas.x+canvas.width-1,"keyboard must not overlap worksheet");
 await page.getByRole("button",{name:"Sette",exact:true}).click();assert.ok(await page.locator("math-field").first().evaluate(e=>e.value.includes("7")));await page.screenshot({path:path.join(__dirname,"keyboard.png")});
 await page.locator("#closekeys").click();assert.ok(await page.locator("#keypanel").isHidden());
 await page.setViewportSize({width:620,height:800});
 await page.locator("#keyboard").click();const narrow=await page.locator("#keypanel").boundingBox(),narrowPaper=await page.locator("#canvas").boundingBox();assert.ok(narrow.y+narrow.height<=narrowPaper.y+1);
 await page.locator("#closekeys").click();await page.setViewportSize({width:1300,height:1000});
 console.log("DOCKED KEYBOARD: desktop and narrow, no overlay");

 // 1. Autosave & recovery banner
 await page.evaluate(()=>window.__messages.length=0);
 await page.evaluate(()=>window.NeroMathQA.importProject(JSON.stringify({version:2,doc:{type:"doc",content:[{type:"paragraph",content:[{type:"text",text:"Bozza da salvare"}]}]}})));
 await page.locator(".ProseMirror").click();await page.keyboard.type("!");
 await page.evaluate(()=>window.NeroMathQA.runAutosave());
 assert.ok((await page.evaluate(()=>window.__messages.some(x=>x.startsWith("autosave|")))),"autosave message must be posted");
 const savedDraft=await page.evaluate(()=>JSON.stringify(window.NeroMathQA.project()));
 await page.evaluate(()=>window.NeroMathQA.importProject(JSON.stringify({version:2,doc:{type:"doc",content:[{type:"paragraph"}]}})));
 await page.evaluate(d=>window.__nativeReply("restore|"+d),savedDraft);
 await page.locator("#recovery-banner").waitFor({state:"visible"});
 await page.locator("#recovery-restore").click();
 assert.ok(await page.locator("#recovery-banner").isHidden());
 assert.ok((await page.locator(".ProseMirror").textContent()).includes("Bozza da salvare"));
 await page.evaluate(d=>window.__nativeReply("restore|"+d),savedDraft);
 await page.locator("#recovery-discard").click();
 assert.ok((await page.evaluate(()=>window.__messages.includes("clearautosave|1"))),"discard must clear autosave");
 console.log("AUTOSAVE & RECOVERY: OK");
 // Recovery metadata may reference a specific prior session; discard that slot only.
 await page.evaluate(d=>window.__nativeReply("restore|draft-1-42.nmath|"+d),savedDraft);
 await page.locator("#recovery-discard").click();
 assert.ok(await page.evaluate(()=>window.__messages.includes("discarddraft|draft-1-42.nmath")));
 await page.locator("#pickdraft").click();
 // Dirty sheet confirmation is intentionally dismissed by default in Playwright;
 // use a clean document and exercise the native picker request instead.
 await page.evaluate(()=>window.NeroMathQA.importProject(JSON.stringify({version:2,doc:{type:"doc",content:[{type:"paragraph"}]}})));
 await page.locator("#pickdraft").click();
 assert.ok(await page.evaluate(()=>window.__messages.includes("pickdraft|1")));
 console.log("MULTI-DRAFT PICKER AND TARGETED DISCARD: OK");
 // A malformed file must not delete the live worksheet or its recovery copy.
 await page.evaluate(()=>window.NeroMathQA.importProject(JSON.stringify({version:2,doc:{type:"doc",content:[{type:"paragraph",content:[{type:"text",text:"Keep this draft"}]}]}})));
 await page.locator(".ProseMirror").click();await page.keyboard.press("End");await page.keyboard.type("!");
 await page.evaluate(()=>window.NeroMathQA.runAutosave());
 const snapshot=await page.evaluate(()=>window.__messages.filter(x=>x.startsWith("autosave|")).at(-1));
 assert.ok(snapshot.includes("Keep this draft"));
 await page.evaluate(()=>window.__messages.length=0);
 page.once("dialog",d=>d.accept());await page.locator("#loadproject").click();
 await page.evaluate(()=>window.__nativeReply("load|{invalid-json"));
 assert.equal(await page.evaluate(()=>localStorage.getItem("neromath.autosave.v2")),null,"host drafts must not be shared through browser storage");
 assert.ok((await page.locator(".ProseMirror").textContent()).includes("Keep this draft"));
 assert.ok(!(await page.evaluate(()=>window.__messages.includes("clearautosave|1"))));
 // A successful open, in contrast, clears the previous recovery slot.
 page.once("dialog",d=>d.accept());await page.locator("#loadproject").click();
 await page.evaluate(()=>window.__nativeReply("load|"+JSON.stringify({version:2,doc:{type:"doc",content:[{type:"paragraph",content:[{type:"text",text:"New valid file"}]}]}})));
 assert.equal(await page.evaluate(()=>localStorage.getItem("neromath.autosave.v2")),null);
 assert.ok(await page.evaluate(()=>window.__messages.includes("clearautosave|1")));
 assert.ok((await page.locator(".ProseMirror").textContent()).includes("New valid file"));
 console.log("INVALID OPEN PRESERVES DRAFT / VALID OPEN CLEARS DRAFT: OK");

 // 2. Multipage A4 on-screen pagination
 const manyParagraphs=Array.from({length:65},(_,i)=>({type:"paragraph",content:[{type:"text",text:"Riga "+(i+1)+" di verifica impaginazione A4 multipagina."}]}));
 await page.evaluate(p=>window.NeroMathQA.importProject(JSON.stringify({version:2,doc:{type:"doc",content:p}})),manyParagraphs);
 await page.evaluate(()=>window.NeroMathQA.refreshPagination());
 assert.ok((await page.locator(".a4-page-break").count())>=1,"multipage document must render A4 page break guides");
 assert.match(await page.locator("#pages").textContent(),/[2-9]\s+pag\./);
 await page.evaluate(()=>window.NeroMathQA.preparePrint());
 await page.pdf({path:path.join(__dirname,"multipage.pdf"),preferCSSPageSize:true,printBackground:false});
 assert.ok(fs.statSync(path.join(__dirname,"multipage.pdf")).size>1000);
 console.log("MULTIPAGE A4 PAGINATION: OK");

 // 3. Bilingual IT / EN UI
 await page.locator("#lang").selectOption("en");
 assert.equal(await page.locator("html").getAttribute("lang"),"en");
 assert.equal(await page.locator("#saveproject").textContent(),"Save");
 assert.equal(await page.locator("#pdf").textContent(),"Export PDF");
 assert.equal(await page.locator("#tabs button").first().textContent(),"Basic");
 await page.locator("#lang").selectOption("it");
 assert.equal(await page.locator("html").getAttribute("lang"),"it");
 assert.equal(await page.locator("#saveproject").textContent(),"Salva");
 console.log("BILINGUAL IT/EN UI: OK");

 // 4. Accessibility (tablist/tab arrow navigation) & keyboard shortcuts
 assert.equal(await page.locator("#tabs").getAttribute("role"),"tablist");
 assert.equal(await page.locator("#tabs button").first().getAttribute("role"),"tab");
 await page.locator("#tabs button").first().focus();
 await page.keyboard.press("ArrowRight");
 assert.equal(await page.locator("#tabs button").nth(1).getAttribute("aria-selected"),"true");
 await page.evaluate(()=>window.NeroMathQA.importProject(JSON.stringify({version:2,doc:{type:"doc",content:[{type:"paragraph",content:[{type:"text",text:"Test"}]}]}})));
 await page.locator(".ProseMirror").click();
 await page.keyboard.press("Control+m");
 assert.equal(await page.locator(".inline-math").count(),1);
 await page.keyboard.press("Escape");
 await page.keyboard.press("Control+Shift+M");
 assert.equal(await page.locator(".block-math").count(),1);
 await page.keyboard.press("Escape");
 await page.keyboard.press("Control+Shift+K");
 assert.ok(!(await page.locator("#keypanel").isHidden()));
 await page.keyboard.press("Escape");
 assert.ok(await page.locator("#keypanel").isHidden());
 console.log("ACCESSIBILITY & SHORTCUTS: OK");

 // 5. Duplicate math ID deduplication & empty formula Markdown hygiene
 await page.evaluate(()=>window.NeroMathQA.importProject(JSON.stringify({version:2,doc:{type:"doc",content:[{type:"paragraph",content:[{type:"math_inline",attrs:{id:"dup",latex:"x"}},{type:"math_inline",attrs:{id:"dup",latex:"y"}},{type:"math_inline",attrs:{id:"empty",latex:"   "}}]}]}})));
 const dedupIds=await page.evaluate(()=>[...document.querySelectorAll(".math-node")].map(e=>e.dataset.mathid));
 assert.equal(new Set(dedupIds).size,3,"math node IDs must be deduplicated");
 const md=await page.evaluate(()=>window.NeroMathQA.markdown());
 assert.equal(md.trim(),"$x$$y$","empty inline formula must not emit stray $$");
 console.log("DEDUP & MARKDOWN HYGIENE: OK");

assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);console.log("CONTINUOUS TYPING / INLINE MATH / DRAG HEADING & RULE / SAVE / LOAD / PDF / A4 / NO REMOTE REQUESTS: OK");
 await browser.close();server.close();
})().catch(e=>{console.error(e);server.close();process.exit(1);});


