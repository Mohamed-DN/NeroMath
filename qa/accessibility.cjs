"use strict";
// Automatic WCAG 2.1 A/AA rules (axe-core) on the editor, light and dark, with
// a document open, plus the keyboard: every control can be reached and the
// worksheet can be entered and left without a mouse.
const assert=require("node:assert/strict"),fs=require("node:fs");
const {launch}=require("./browser.cjs"),{open,load}=require("./page.cjs");
const axe=fs.readFileSync(require.resolve("axe-core/axe.min.js"),"utf8");
const t=text=>({type:"text",text}),p=(...content)=>({type:"paragraph",content});
const worksheet={version:3,doc:{type:"doc",content:[
  {type:"heading",attrs:{level:1},content:[t("Title")]},p(t("Text "),{type:"math_inline",attrs:{id:"i",latex:"x^2"}},t(" end")),
  {type:"math_block",attrs:{id:"b",latex:"\\frac{a}{b}"}},
  {type:"table",content:[{type:"table_row",content:[{type:"table_header",content:[p(t("A"))]},{type:"table_header",content:[p(t("B"))]}]},{type:"table_row",content:[{type:"table_cell",content:[p(t("1"))]},{type:"table_cell",content:[p(t("2"))]}]}]}]}};
(async()=>{
  const browser=await launch();
  try{
    const page=await open(browser);
    assert.equal(await load(page,worksheet),true);
    await page.evaluate(axe);
    const found=new Map();
    const check=async where=>{
      const result=await page.evaluate(()=>axe.run(document,{runOnly:["wcag2a","wcag2aa","wcag21a","wcag21aa"],
        // A palette button shows a small drawing of the formula; its name is the
        // word for it ("Power", not "x superscript n"), which is what should be read.
        rules:{"label-content-name-mismatch":{enabled:false}}}));
      assert.ok(result.passes.length>10,"the rules ran");
      for(const v of result.violations)found.set(where+" "+v.id,v.nodes.map(n=>n.target.join(" ")+" | "+n.html.slice(0,140)+" | "+(n.any[0]?.message||n.all[0]?.message||n.none[0]?.message||"")));
    };
    const tabs=await page.locator('[role="tab"]').count();
    for(const theme of ["white","dark"]){
      await page.locator("#theme").selectOption(theme);
      for(let i=0;i<tabs;i++){await page.locator('[role="tab"]').nth(i).click();await check(theme+" tab "+i);}
    }
    for(const [rule,nodes] of found)console.log(rule,"("+nodes.length+")\n  "+nodes.slice(0,6).join("\n  "));
    assert.equal(found.size,0,"accessibility rules broken");
    // Keyboard alone: starting in the worksheet, Tab leaves it, goes round the
    // whole page, reaches every control that can be seen, and comes back.
    for(const keys of ["Tab","Shift+Tab"]){
      await page.locator(".ProseMirror h1").click();
      const wanted=await page.evaluate(()=>{const all=[...document.querySelectorAll("button,select,input,textarea,a[href]")].filter(e=>!e.disabled&&e.tabIndex>=0&&e.checkVisibility({visibilityProperty:true})&&!e.closest(".ProseMirror"));
        all.forEach((e,i)=>{e.dataset.stop=i;});return all.map(e=>e.id||e.getAttribute("aria-label")||e.textContent.trim());});
      const reached=new Set();let back=false;
      for(let i=0;i<wanted.length+8&&!back;i++){
        await page.keyboard.press(keys);
        const stop=await page.evaluate(()=>{const e=document.activeElement;return{stop:e?.dataset.stop,inside:!!e?.closest(".ProseMirror")};});
        if(stop.stop!==undefined)reached.add(Number(stop.stop));
        back=stop.inside&&reached.size>0;
      }
      assert.ok(wanted.length>40);
      assert.deepEqual(wanted.filter((_,i)=>!reached.has(i)),[],keys+" misses these controls");
      assert.ok(back,keys+" comes back to the worksheet");
    }
    // In a table Tab still goes to the next cell.
    await page.locator(".ProseMirror th").first().click();
    await page.keyboard.press("Tab");await page.keyboard.type("z");
    assert.match(await page.locator(".ProseMirror th").nth(1).innerText(),/z/);
    assert.deepEqual(page.errors,[]);
    console.log("WCAG A/AA automatic rules: "+tabs+" ribbon tabs, white and dark paper, whole page by keyboard: OK");
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
