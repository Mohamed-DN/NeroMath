const {chromium}=require("playwright-core");
const {strict:assert}=require("node:assert");
const fs=require("node:fs"),path=require("node:path"),{pathToFileURL}=require("node:url");
(async()=>{
  const choice=process.env.NERO_BROWSER||"msedge";
  const browser=await chromium.launch({...choice==="chromium"?{}:{channel:choice},...(process.env.NERO_BROWSER_PATH?{executablePath:process.env.NERO_BROWSER_PATH}:{}),headless:true});
  try {
    const page=await browser.newPage({viewport:{width:1200,height:850}});
    const file=path.resolve(process.argv[2]||"dist-web/NeroMath-web-"+fs.readFileSync("RELEASE_LABEL","utf8").trim()+".html");
    await page.goto(pathToFileURL(file).href);
    await page.waitForFunction(()=>!!window.NeroMathQA);
    assert.equal(await page.locator("#page-mode").inputValue(),"paged");
    const seed={version:2,doc:{type:"doc",content:Array.from({length:160},(_,i)=>({type:"paragraph",content:[{type:"text",text:"Riga "+i+" — testo di prova "},...(i%8===0?[{type:"math_inline",attrs:{id:"page-"+i,latex:"x^2+1"}}]:[])]}))}};
    assert.equal(await page.evaluate(data=>window.NeroMathQA.importProject(JSON.stringify(data)),seed),true);
    await page.waitForSelector(".a4-page-break");
    await page.evaluate(()=>document.fonts.ready);
    await page.evaluate(()=>window.NeroMathQA.refreshPagination());
    const geometry=()=>page.evaluate(()=>{
      const breaks=[...document.querySelectorAll(".a4-page-break")].map(e=>e.getBoundingClientRect());
      const blocks=[...document.querySelectorAll(".ProseMirror > *")].map(e=>e.getBoundingClientRect());
      return {pages:breaks.length+1,overlaps:breaks.some(g=>blocks.some(b=>b.top<g.bottom-0.5&&b.bottom>g.top+0.5)),height:document.querySelector(".paper").getBoundingClientRect().height};
    });
    const paged=await geometry();
    assert.ok(paged.pages>2,JSON.stringify(paged));
    assert.equal(paged.overlaps,false,JSON.stringify(paged));
    const pristine=await page.evaluate(()=>window.NeroMathQA.project());
    await page.locator("#page-mode").selectOption("continuous");
    assert.equal(await page.locator(".a4-page-break").count(),0);
    assert.ok((await geometry()).height<paged.height);
    assert.deepEqual(await page.evaluate(()=>window.NeroMathQA.project()),pristine);
    assert.equal(await page.locator("#document-name").getAttribute("data-dirty"),"false");
    await page.locator("#page-mode").selectOption("paged");
    assert.equal((await geometry()).pages,paged.pages);
    assert.equal((await geometry()).overlaps,false);
    await page.locator("#zoom").selectOption("1.25");
    assert.equal((await geometry()).overlaps,false);
    assert.deepEqual(await page.evaluate(()=>window.NeroMathQA.project()),pristine);
    // Continue typing at end and preserve all formulas across visual pages.
    await page.locator(".ProseMirror > p").last().click();
    await page.keyboard.press("Control+End");await page.keyboard.insertText(" ultima riga");
    assert.ok((await page.locator(".ProseMirror").textContent()).includes("ultima riga"));
    assert.equal(await page.locator(".math-node").count(),20);
    const long={version:2,doc:{type:"doc",content:[{type:"paragraph",content:[{type:"text",text:"Un blocco lungo ".repeat(1200)}]},{type:"paragraph",content:[{type:"text",text:"Poi altro testo"}]}]}};
    await page.evaluate(data=>window.NeroMathQA.importProject(JSON.stringify(data)),long);
    assert.equal((await geometry()).overlaps,false);
    assert.equal((await geometry()).pages,2);
    console.log("Paged/continuous switching, zoom, geometry, formula preservation and oversized blocks: OK");
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
