const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "../assets");
const mime = { ".html":"text/html", ".css":"text/css", ".js":"application/javascript",
  ".woff2":"font/woff2", ".woff":"font/woff", ".wav":"audio/wav" };
const server = http.createServer((req, res) => {
  const name = new URL(req.url,"http://127.0.0.1").pathname;
  const file = path.resolve(root, "." + name);
  if (!file.startsWith(root+path.sep) || !fs.existsSync(file)) {
    res.writeHead(404); res.end(); return;
  }
  res.setHeader("Content-Type",mime[path.extname(file)] || "application/octet-stream");
  fs.createReadStream(file).pipe(res);
});

(async () => {
  await new Promise(resolve => server.listen(0,"127.0.0.1",resolve));
  const origin = "http://127.0.0.1:" + server.address().port;
  const browser = await chromium.launch({channel:"msedge",headless:true});
  try {
    const context = await browser.newContext({viewport:{width:1300,height:1000}});
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.goto(origin+"/index.html");
    await page.waitForSelector(".ProseMirror");
    await page.evaluate(() => window.NeroMathQA.importProject(JSON.stringify({
      version:2,doc:{type:"doc",content:[{type:"paragraph",content:[
        {type:"text",text:"Before "},
        {type:"math_inline",attrs:{id:"a",latex:"x+1"}},
        {type:"text",text:" between "},
        {type:"math_inline",attrs:{id:"b",latex:"y+2"}},
        {type:"text",text:" after."}
      ]}]}
    })));
    const shape = () => page.evaluate(() => window.NeroMathQA.project().doc.content[0].content
      .map(n => n.type==="text" ? n.text : n.attrs.latex));
    const a=page.locator('[data-mathid="a"] math-field');
    const b=page.locator('[data-mathid="b"] math-field');
    // A real physical keypress from the math field's left boundary must leave into the text.
    await a.click();
    await a.evaluate(el => {el.position=0;});
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.type("LEFT ");
    assert.deepEqual(await shape(),["Before LEFT ","x+1"," between ","y+2"," after."]);
    // Returning via Escape keeps the text cursor immediately after the formula.
    await a.click();
    await page.keyboard.press("Escape");
    await page.keyboard.type(" RIGHT");
    assert.deepEqual(await shape(),["Before LEFT ","x+1"," RIGHT between ","y+2"," after."]);
    // Exit the second field naturally at the right boundary.
    await b.click();
    await b.evaluate(el => {el.position=el.lastOffset;});
    await page.keyboard.press("ArrowRight");
    await page.keyboard.type(" DONE");
    assert.deepEqual(await shape(),["Before LEFT ","x+1"," RIGHT between ","y+2"," DONE after."]);
    // One ordinary click into surrounding text must redirect typing and keep formula values.
    const caret = await page.locator(".ProseMirror p").evaluate(p => {
      const t=p.lastChild,r=document.createRange();r.setStart(t,t.textContent.length);r.collapse(true);
      const b=r.getBoundingClientRect();return {x:b.left,y:b.top+b.height/2};
    });
    await page.mouse.click(caret.x,caret.y);await page.keyboard.type(" tail");
    assert.deepEqual(await shape(),["Before LEFT ","x+1"," RIGHT between ","y+2"," DONE after. tail"]);
    // Keyboard movement across an inline atom must not select and replace the math.
    await a.click();
    await a.evaluate(el=>{el.position=0;});
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.type(" CROSS");
    assert.deepEqual(await shape(),["Before LEFT ","x+1"," CROSS RIGHT between ","y+2"," DONE after. tail"]);
    // Ordinary paste after the equation must not enter the MathLive field.
    await context.grantPermissions(["clipboard-read","clipboard-write"],{origin});
    await page.evaluate(()=>navigator.clipboard.writeText(" + pasted"));
    await page.keyboard.press("Control+v");
    assert.deepEqual(await shape(),["Before LEFT ","x+1"," CROSS + pasted RIGHT between ","y+2"," DONE after. tail"]);
    // Move an existing formula with its dedicated drag handle, not a copied placeholder.
    await a.hover();
    const end=await page.locator(".ProseMirror p").evaluate(p=>{
      const r=document.createRange(),t=p.lastChild;r.setStart(t,t.textContent.length);r.collapse(true);
      const c=r.getBoundingClientRect(),b=p.getBoundingClientRect();
      return {x:c.left-b.left+1,y:c.top-b.top+c.height/2};
    });
    await page.locator('[data-mathid="a"] .math-grip').dragTo(page.locator(".ProseMirror p"),{targetPosition:end});
    assert.deepEqual(await shape(),["Before LEFT  CROSS + pasted RIGHT between ","y+2"," DONE after. tail","x+1"]);
    assert.equal(await page.locator('[data-mathid="a"]').count(),1);
    // The drop leaves a normal text caret, so the next typed word cannot disappear
    // into the old equation editor or replace the moved equation.
    await page.keyboard.type(" post-drop");
    assert.deepEqual(await shape(),["Before LEFT  CROSS + pasted RIGHT between ","y+2"," DONE after. tail","x+1"," post-drop"]);
    // Selecting an equation explicitly with Shift+Arrow and copying it preserves
    // both the original and a pasted editable copy with a distinct ID.
    await a.click();await a.evaluate(el=>{el.position=0;});
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("Shift+ArrowRight");
    await page.keyboard.press("Control+c");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Control+v");
    const formulas=await page.evaluate(()=>window.NeroMathQA.project().doc.content[0].content.filter(n=>n.type==="math_inline").map(n=>n.attrs));
    assert.equal(formulas.length,3);
    assert.equal(formulas.filter(n=>n.latex==="x+1").length,2);
    assert.equal(new Set(formulas.map(n=>n.id)).size,3);
    // A centered equation at either document edge still allows writing before and after.
    await page.evaluate(()=>window.NeroMathQA.importProject(JSON.stringify({
      version:2,doc:{type:"doc",content:[{type:"math_block",attrs:{id:"block",latex:"x^2"}}]}
    })));
    const block=page.locator('[data-mathid="block"] math-field');
    await block.click();await block.evaluate(el=>{el.position=0;});
    await page.keyboard.press("ArrowLeft");await page.keyboard.type("Centered equation:");
    await block.click();await page.keyboard.press("Escape");await page.keyboard.type("Next paragraph.");
    const blocks=await page.evaluate(()=>window.NeroMathQA.project().doc.content);
    assert.deepEqual(blocks.map(n=>n.type),["paragraph","math_block","paragraph"]);
    assert.equal(blocks[0].content[0].text,"Centered equation:");
    assert.equal(blocks[1].attrs.latex,"x^2");
    assert.equal(blocks[2].content[0].text,"Next paragraph.");
    assert.deepEqual(errors,[]);
    console.log("Continuous writing: both boundaries, Escape, click, paste, drag/move, block boundaries and real typing OK");
  } finally { await browser.close(); server.close(); }
})().catch(err=>{console.error(err); server.close(); process.exitCode=1;});
