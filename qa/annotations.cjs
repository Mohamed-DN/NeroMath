/** Exercise the real annotation palette and MathLive state, without requiring a native host. */
const {chromium}=require("playwright-core");
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{pathToFileURL}=require("node:url");
(async()=>{
  const choice=process.env.NERO_BROWSER||"msedge";
  const browser=await chromium.launch({...(choice==="chromium"?{}:{channel:choice}),headless:true,...(process.env.NERO_CHROMIUM_PATH?{executablePath:process.env.NERO_CHROMIUM_PATH,args:["--no-sandbox"]}:{})});
  try {
    const version=fs.readFileSync("RELEASE_LABEL","utf8").trim();
    const file=path.resolve(process.argv[2]||"dist-web/NeroMath-web-"+version+".html");
    const page=await browser.newPage({viewport:{width:1300,height:900}});
    const errors=[];
    page.on("pageerror",err=>errors.push(err.message));
    await page.goto(pathToFileURL(file).href);
    await page.waitForFunction(()=>!!window.NeroMathQA);
    await page.locator(".ProseMirror p").first().click();
    await page.locator("#mathinline").click();
    const field=page.locator("math-field").first();
    // Model a genuine selection then activate the actual palette button.
    await page.getByRole("tab",{name:"Annotazioni",exact:true}).click();
    await field.evaluate(mf=>{mf.focus();mf.value="12";mf.dispatchEvent(new Event("input",{bubbles:true}));mf.select();});
    await page.getByRole("button",{name:"Barra fattore selezionato",exact:true}).click();
    let latex=await field.evaluate(mf=>mf.value);
    assert.ok(latex.includes("\\cancel{12}"),latex);
    await field.evaluate(mf=>{mf.focus();mf.value="18";mf.dispatchEvent(new Event("input",{bubbles:true}));mf.select();});
    await page.getByRole("button",{name:"Barra e scrivi il valore residuo sopra",exact:true}).click();
    await field.evaluate(mf=>mf.insert("3"));
    latex=await field.evaluate(mf=>mf.value);
    assert.ok(latex.includes("\\cancel{18}")&&latex.includes("3")&&!latex.includes("\\placeholder"),latex);
    // Marked term and residual survive project persistence and Markdown export.
    const expected=await page.evaluate(()=>window.NeroMathQA.project());
    assert.ok(JSON.stringify(expected).includes("cancel"));
    assert.equal(await page.evaluate(data=>window.NeroMathQA.importProject(JSON.stringify(data)),expected),true);
    assert.deepEqual(await page.evaluate(()=>window.NeroMathQA.project()),expected);
    assert.ok((await page.evaluate(()=>window.NeroMathQA.markdown())).includes("cancel"));
    await page.evaluate(()=>window.NeroMathQA.preparePrint());
    const mark=page.locator('#printDocument menclose[notation~="updiagonalstrike"]');
    assert.ok(await mark.count(),"Missing MathML cancellation in print tree");
    assert.ok((await mark.first().evaluate(el=>getComputedStyle(el).backgroundImage)).includes("linear-gradient"));
    assert.ok(await page.locator("#printDocument mover").count(),"Missing residual in printable formula");
    await page.pdf({path:path.resolve("qa/annotations-print.pdf"),printBackground:true,preferCSSPageSize:true});
    assert.ok(fs.statSync("qa/annotations-print.pdf").size>2000);
    // Standalone template at the writing caret also has a typeable placeholder.
    await page.locator(".ProseMirror p").last().click();
    await page.keyboard.press("Control+End");await page.keyboard.press("Enter");
    await page.getByRole("button",{name:"Doppia barra",exact:true}).click();
    await page.locator("math-field").last().evaluate(mf=>mf.insert("7"));
    assert.ok((await page.locator("math-field").last().evaluate(mf=>mf.value)).includes("\\xcancel{7}"));
    assert.deepEqual(errors,[]);
    console.log("Annotation palette: selection wrapping, residual, new formula, persistence, Markdown, MathML and PDF OK");
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
