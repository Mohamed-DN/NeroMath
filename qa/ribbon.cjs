/** Real-browser checks for the grouped toolbar in the offline edition. */
const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),{pathToFileURL}=require("node:url");
(async()=>{
  const browser=await chromium.launch(process.env.NERO_CHROMIUM_PATH?{executablePath:process.env.NERO_CHROMIUM_PATH,headless:true,args:["--no-sandbox"]}:{headless:true,...(process.env.NERO_BROWSER==="chromium"?{}:{channel:process.env.NERO_BROWSER||"msedge"})});
  try {
    const version=fs.readFileSync("RELEASE_LABEL","utf8").trim();
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    const file=path.resolve("dist-web/NeroMath-web-"+version+".html");
    const errors=[];
    page.on("pageerror",e=>errors.push(String(e)));
    await page.goto(pathToFileURL(file).href);
    await page.waitForSelector(".ProseMirror");
    const groups=await page.locator(".ribbon-group:visible").evaluateAll(els=>els.map(e=>e.getAttribute("aria-label")));
    assert.deepEqual(groups,["Documento","Esporta","Cronologia","Testo","Struttura","Formule","Inserisci","Tastiera"]);
    assert.equal(await page.locator(".host-tools").isHidden(),true);
    await page.getByRole("tab",{name:"Analisi",exact:true}).click();
    assert.equal(await page.locator("#quick-symbols button").count(),4);
    for(const label of ["Infinito","Infinito negativo","Infinito positivo","Numeri reali"]){
      assert.ok(await page.locator("#quick-symbols").getByRole("button",{name:label,exact:true}).isVisible());
    }
    await page.locator("#symbol-search").fill("meno infinito");
    assert.ok(await page.locator("#palette").getByRole("button",{name:"Infinito negativo",exact:true}).isVisible());
    await page.locator("#symbol-search").fill("intervallo semiaperto");
    assert.equal(await page.locator("#palette button").count(),2);
    await page.locator("#symbol-search").press("Escape");
    await page.locator("#lang").selectOption("en");
    assert.ok(await page.locator("#quick-symbols").getByRole("button",{name:"Infinity",exact:true}).isVisible());
    assert.equal(await page.locator(".ribbon-group").first().getAttribute("aria-label"),"Document");
    await page.locator(".ProseMirror").click();
    await page.keyboard.type("Text ");
    await page.locator("#mathinline").click();
    await page.locator("math-field").first().evaluate(f=>{f.value="x^2";f.dispatchEvent(new Event("input",{bubbles:true}));});
    await page.locator("#quick-symbols").getByRole("button",{name:"Infinity",exact:true}).click();
    await page.waitForFunction(()=>JSON.stringify(window.NeroMathQA.project()).includes("infty"));
    await page.locator("#keyboard").click();
    assert.equal(await page.locator("#keypanel").isVisible(),true);
    assert.ok(await page.locator("#keygroups").getByRole("button",{name:"Probability",exact:true}).isVisible());
    assert.ok(await page.locator("#keygroups").getByRole("button",{name:"Geometry",exact:true}).isVisible());
    await page.setViewportSize({width:660,height:760});
    assert.ok(await page.locator("#canvas").evaluate(e=>e.getBoundingClientRect().height>100));
    // Toolbar groups may scroll horizontally, but controls remain keyboard and click reachable.
    await page.locator("#graph").click();
    assert.equal(await page.locator("#graph-dialog").isVisible(),true);
    await page.locator("#graph-cancel").click();
    await page.locator("#keyboard").click();
    assert.equal(await page.locator("#keypanel").isHidden(),true);
    assert.deepEqual(errors,[]);
    console.log("Grouped toolbars, hidden native-only commands, bilingual accessibility, inline math and narrow viewport: OK");
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
