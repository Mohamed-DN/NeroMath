/* Arabic and input-method (IME) writing in text and beside equations. */
const {launch}=require("./browser.cjs"),{open,load,project}=require("./page.cjs");
const assert=require("node:assert/strict");
(async()=>{
  const browser=await launch();
  try{
    const page=await open(browser),cdp=await page.context().newCDPSession(page);
    const editor=page.locator(".ProseMirror");
    const words=async()=>JSON.stringify(await project(page));
    await editor.click();
    // Typed letter by letter, as an Arabic keyboard does.
    await page.keyboard.type("مرحبا بالعالم");
    assert.match(await words(),/مرحبا بالعالم/);
    // A composition changes before it is confirmed, as in Chinese, Japanese,
    // Korean and the accent keys: only the confirmed text may remain.
    await page.keyboard.press("Enter");
    for(const part of ["に","にほ","にほん","日本"])await cdp.send("Input.imeSetComposition",{text:part,selectionStart:part.length,selectionEnd:part.length});
    await cdp.send("Input.insertText",{text:"日本"});
    await page.keyboard.type(" ok");
    const doc=await project(page);
    assert.deepEqual(doc.doc.content.map(b=>(b.content||[]).map(t=>t.text).join("")),["مرحبا بالعالم","日本 ok"]);
    // Composition directly before and after an equation keeps the equation.
    await page.keyboard.press("Enter");await page.locator("#mathinline").click();
    await page.waitForFunction(()=>document.activeElement.shadowRoot?.activeElement);
    // MathLive takes the keyboard a moment after the field is made; type like a person.
    await page.waitForTimeout(250);
    await page.keyboard.type("x+1",{delay:30});
    await page.waitForFunction(()=>document.activeElement.value==="x+1");
    await page.keyboard.press("Escape");
    await page.waitForFunction(()=>document.activeElement.matches(".ProseMirror"));
    for(const part of ["س","سل","سلام"])await cdp.send("Input.imeSetComposition",{text:part,selectionStart:part.length,selectionEnd:part.length});
    await cdp.send("Input.insertText",{text:"سلام"});
    const line=(await project(page)).doc.content[2].content;
    assert.equal(line[0].type,"math_inline",JSON.stringify(line));assert.equal(line[0].attrs.latex,"x+1");assert.equal(line[1].text,"سلام");
    console.log("Arabic typing, IME composition and composition beside an equation: OK");

    const cellOf=(type,t)=>({type,content:[{type:"paragraph",content:[{type:"text",text:t}]}]});
    const t=x=>({type:"text",text:x}),m=(id,latex)=>({type:"math_inline",attrs:{id,latex}});
    const sheet={version:3,doc:{type:"doc",content:[
      {type:"paragraph",content:[t("الحل هو "),m("r","a-b"),t(" إذن")]},
      {type:"paragraph",content:[t("La soluzione è "),m("l","a-b"),t(" quindi")]},
      {type:"bullet_list",content:[{type:"list_item",content:[{type:"paragraph",content:[t("أول")]}]}]},
      {type:"table",content:[{type:"table_row",content:[cellOf("table_header","الأول"),cellOf("table_header","الثاني")]}]},
      {type:"paragraph"}]}};
    assert.equal(await load(page,sheet),true);
    const layout=root=>page.evaluate(root=>{
      const base=document.querySelector(root),box=e=>e.getBoundingClientRect();
      const text=(el,word)=>{const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);while(walk.nextNode()){const i=walk.currentNode.data.indexOf(word);if(i>=0){const r=document.createRange();r.setStart(walk.currentNode,i);r.setEnd(walk.currentNode,i+word.length);return r.getBoundingClientRect();}}throw new Error("no "+word);};
      const [rtl,ltr]=base.querySelectorAll("p"),math=p=>box(p.querySelector(".math-node,.static-math"));
      const cells=base.querySelectorAll("th"),list=base.querySelector("ul");
      return {before:text(rtl,"الحل").left>math(rtl).left,after:text(rtl,"إذن").left<math(rtl).left,edge:box(rtl).right-text(rtl,"الحل").right<3,
        plain:text(ltr,"La").left<math(ltr).left&&text(ltr,"quindi").left>math(ltr).left,
        list:getComputedStyle(list).direction,columns:box(cells[0]).left>box(cells[1]).left,
        math:getComputedStyle(base.querySelector(".math-node,.static-math")).direction};
    },root);
    const right={before:true,after:true,edge:true,plain:true,list:"rtl",columns:true,math:"ltr"};
    assert.deepEqual(await layout(".ProseMirror"),right);
    await page.evaluate(()=>window.NeroMathQA.preparePrint());await page.emulateMedia({media:"print"});
    assert.deepEqual(await layout("#printDocument > div"),right);
    await page.emulateMedia({media:"screen"});
    console.log("Right-to-left paragraphs, lists and tables on screen and in print; equations stay left to right: OK");

    // The arrow keys follow what is seen: in Arabic text the next character is on the left.
    for(const [index,first,second] of [[0,"ArrowLeft","ArrowRight"],[1,"ArrowRight","ArrowLeft"]]){
      const para=page.locator(".ProseMirror > p").nth(index);
      const before=index?15:8;
      await page.evaluate(([index,offset])=>{const p=document.querySelectorAll(".ProseMirror > p")[index],s=getSelection();document.querySelector(".ProseMirror").focus();s.collapse(p.firstChild,offset);},[index,before]);
      await page.waitForTimeout(50);
      await page.keyboard.press(first);await page.keyboard.type("1");
      assert.match(await para.textContent(),/ 1| 1|1 /);
      let content=(await project(page)).doc.content[index].content;
      assert.equal(content[2].text[0],"1",JSON.stringify(content));
      await page.keyboard.press("Backspace");await page.keyboard.press(second);await page.keyboard.type("2");
      content=(await project(page)).doc.content[index].content;
      assert.equal(content[0].text.at(-1),"2",JSON.stringify(content));
      assert.equal(content[1].type,"math_inline");
      await page.keyboard.press("Backspace");
    }
    // Leaving an equation from its right end goes to the text seen on the right.
    for(const [index,side] of [[0,0],[1,2]]){
      await page.locator("math-field").nth(index).evaluate(f=>{f.focus();f.executeCommand("moveToMathfieldEnd");});
      await page.waitForFunction(()=>document.activeElement.shadowRoot?.activeElement);
      await page.keyboard.press("ArrowRight");
      await page.waitForFunction(()=>document.activeElement.matches(".ProseMirror"));await page.keyboard.type("3");
      const piece=(await project(page)).doc.content[index].content[side].text;
      assert.equal(side?piece[0]:piece.at(-1),"3",piece);
    }
    console.log("Arrow keys around equations in both directions: OK");
    assert.deepEqual(page.errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
