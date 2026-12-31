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
    // Real user-facing tidy action. Exercise prose, marks, math identity and code.
    await page.setViewportSize({width:1440,height:900});
    await page.locator("#lang").selectOption("it");
    const messy={version:2,doc:{type:"doc",content:[
      {type:"heading",attrs:{level:1},content:[{type:"text",text:"  UNITÀ  3: "}]},
      {type:"paragraph",content:[{type:"text",text:"risposta:il  dominio  è "},{type:"math_inline",attrs:{id:"compact-infinity",latex:"-\\infty"}},{type:"text",text:" ,  bene ."}]},
      {type:"paragraph",content:[{type:"text",text:"b)una  frase "},{type:"text",text:"code  sample",marks:[{type:"code"}]}]},
      {type:"code_block",content:[{type:"text",text:"  x  =  2"}]},
      {type:"paragraph"}
    ]}};
    assert.equal(await page.evaluate(data=>window.NeroMathQA.importProject(JSON.stringify(data)),messy),true);
    const original=await page.evaluate(()=>window.NeroMathQA.project());
    await page.locator("#polish").click();
    const clean=await page.evaluate(()=>window.NeroMathQA.project());
    assert.equal(clean.doc.content[0].content[0].text,"UNITÀ 3:");
    const mixed=clean.doc.content[1].content;
    assert.equal(mixed[0].text,"risposta:");
    assert.ok(mixed[0].marks.some(x=>x.type==="strong"));
    assert.deepEqual(mixed.find(x=>x.type==="math_inline").attrs,original.doc.content[1].content[1].attrs);
    assert.ok(mixed.some(x=>x.type==="text"&&x.text===", bene."));
    assert.ok(clean.doc.content[2].content.some(x=>x.text==="b) una frase "));
    assert.ok(clean.doc.content[2].content.some(x=>x.text==="code  sample"));
    assert.equal(clean.doc.content[3].content[0].text,"  x  =  2");
    await page.locator("#polish").click();
    assert.deepEqual(await page.evaluate(()=>window.NeroMathQA.project()),clean);
    await page.locator("#undo").click();
    assert.deepEqual(await page.evaluate(()=>window.NeroMathQA.project()),original);
    // Compact maths is still clickable and its size is independent of neighbours.
    const compact=await page.locator('[data-mathid="compact-infinity"]').evaluate(n=>{
      const s=getComputedStyle(n),f=getComputedStyle(n.querySelector("math-field"));
      return {margin:s.marginLeft,border:s.borderLeftWidth,min:f.minWidth,padding:f.paddingLeft,width:n.getBoundingClientRect().width};
    });
    assert.equal(compact.margin,"0px");assert.equal(compact.border,"0px");assert.equal(compact.min,"0px");
    assert.ok(compact.width>0&&compact.width<42,JSON.stringify(compact));
    await page.evaluate(()=>window.NeroMathQA.preparePrint());
    assert.ok(await page.locator("#printDocument .static-inline math").count());
    // Browser spellcheck toggle and explicit local Italian accent correction.
    await page.locator("#spellcheck").click();
    assert.equal(await page.locator(".ProseMirror").getAttribute("spellcheck"),"false");
    await page.locator("#spellcheck").click();
    assert.equal(await page.locator(".ProseMirror").getAttribute("spellcheck"),"true");
    await page.locator("#autocorrect").click();
    assert.equal(await page.locator("#autocorrect").getAttribute("aria-pressed"),"true");
    await page.locator(".ProseMirror > p").last().click();
    await page.keyboard.type("perche ");
    await page.waitForFunction(()=>window.NeroMathQA.project().doc.content.at(-1)?.content?.[0]?.text==="perché ");
    await page.keyboard.type("e ");
    assert.ok((await page.locator(".ProseMirror > p").last().textContent()).includes("perché e"));
    await page.locator("#autocorrect").click();
    assert.equal(await page.locator("#autocorrect").getAttribute("aria-pressed"),"false");
    assert.deepEqual(errors,[]);
    console.log("Grouped toolbars, hidden native-only commands, bilingual accessibility, inline math and narrow viewport: OK");
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
