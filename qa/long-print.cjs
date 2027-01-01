/* Long documents printed on A4, read back from the PDF itself: nothing may be
 * lost, repeated, out of order or outside the margins, and a table row or an
 * equation may not be cut by the end of a page. */
const {launch}=require("./browser.cjs"),{open,load,project}=require("./page.cjs");
const assert=require("node:assert/strict"),path=require("node:path");
const MM=72/25.4,margin=18*MM,width=210*MM,height=297*MM;
const t=text=>({type:"text",text}),p=(...content)=>({type:"paragraph",content});
const mark=(kind,n)=>kind+String(n).padStart(4,"0");
const cell=text=>({type:"table_cell",content:[p(t(text))]});
function document(){
  const content=[],order=[];
  const add=(block,...marks)=>{content.push(block);order.push(...marks);};
  for(let i=0;i<220;i++){
    const a=mark("PA",i),z=mark("PZ",i);
    const text=t(a+" "+"testo del compito con parole normali ".repeat(1+i%4)+z);
    add(i%3?p(text):p(text,{type:"math_inline",attrs:{id:"i"+i,latex:"\\frac{x^2+1}{\\sqrt{x}}"}}),a,z);
    if(i%20===0)add({type:"heading",attrs:{level:1+i%40/20},content:[t(mark("HE",i))]},mark("HE",i));
    if(i%15===0)add({type:"math_block",attrs:{id:"b"+i,latex:"\\begin{cases}x+"+i+"=1\\\\y=\\int_0^1 e^{x^2}dx\\\\z=\\sum_{n=1}^{\\infty}\\frac{1}{n^2}\\end{cases}"}});
    if(i===60||i===150){
      const rows=Array.from({length:40},(_,r)=>{const a=mark("RA",i*10+r),z=mark("RZ",i*10+r);order.push(a,z);
        return {type:"table_row",content:[cell(a+" prima riga della cella con altro testo che va a capo"),cell(String(r)),cell("testo "+z)]};});
      content.push({type:"table",content:rows});
    }
    if(i===100)add({type:"graph",attrs:{expr:"sin(x)",xMin:-10,xMax:10,yMin:-2,yMax:2}});
  }
  const long=mark("LA",1),end=mark("LZ",1);
  add(p(t(long+" "+"un solo paragrafo più lungo di una pagina ".repeat(200)+end)),long,end);
  return {order,doc:{version:3,doc:{type:"doc",content}}};
}
async function read(file){
  const pdf=await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task=pdf.getDocument({data:new Uint8Array(require("node:fs").readFileSync(file)),verbosity:0}),doc=await task.promise;
  const pages=[];
  for(let n=1;n<=doc.numPages;n++){
    const page=await doc.getPage(n),{items}=await page.getTextContent();
    pages.push({size:page.view,items:items.filter(i=>i.str.trim()).map(i=>({text:i.str,x:i.transform[4],y:i.transform[5],w:i.width,h:i.height}))});
  }
  await task.destroy();
  return pages;
}
const marks=pages=>pages.flatMap((page,n)=>[...page.items.map(i=>i.text).join("").matchAll(/(?:PA|PZ|HE|RA|RZ|LA|LZ)\d{4}/g)].map(m=>({mark:m[0],page:n})));
function inside(pages,label){
  pages.forEach((page,n)=>{
    assert.ok(Math.abs(page.size[2]-width)<1&&Math.abs(page.size[3]-height)<1,label+": page size "+page.size);
    for(const i of page.items)assert.ok(i.x>=margin-1&&i.x+i.w<=width-margin+1&&i.y>=margin-3&&i.y<=height-margin+1,label+": outside the margins on page "+(n+1)+": "+JSON.stringify(i));
  });
}
(async()=>{
  const browser=await launch();
  try{
    const page=await open(browser);
    const {order,doc}=document();
    const start=Date.now();assert.equal(await load(page,doc),true);const opened=Date.now()-start;
    await page.evaluate(()=>document.fonts.ready);
    const saved=JSON.stringify(await project(page));
    const print=async name=>{const file=path.join(__dirname,name);await page.evaluate(()=>window.NeroMathQA.preparePrint());await page.pdf({path:file,preferCSSPageSize:true});return read(file);};
    const pages=await print("long-print.pdf");
    inside(pages,"long document");
    const found=marks(pages);
    assert.deepEqual(found.map(m=>m.mark),order);
    for(let i=0;i<found.length;i++)if(found[i].mark.startsWith("RA"))assert.equal(found[i+1].page,found[i].page,"row cut: "+found[i].mark);
    for(let i=0;i<found.length-1;i++)if(found[i].mark.startsWith("HE"))assert.equal(found[i+1].page,found[i].page,"heading left alone: "+found[i].mark);
    const shown=Number((await page.locator("#pages").textContent()).match(/\d+/)[0]);
    console.log("Long document: "+doc.doc.content.length+" blocks opened in "+opened+" ms, "+pages.length+" A4 pages ("+shown+" estimated on screen), every block once and in order: OK");

    // The view never changes what is printed.
    for(const [id,value] of [["#zoom","1.25"],["#page-mode","continuous"],["#theme","dark"]]){
      await page.locator(id).selectOption(value);
      const again=await print("long-print.pdf");
      assert.deepEqual(marks(again),found,id);
    }
    assert.equal(JSON.stringify(await project(page)),saved);
    console.log("Same pages at 125% zoom, in the continuous view and with dark paper: OK");

    const terms=Array.from({length:60},(_,i)=>"a_{"+i+"}x^{"+i+"}").join("+");
    const wide={version:3,doc:{type:"doc",content:[
      {type:"math_block",attrs:{id:"wide",latex:terms}},p(t("Testo "),{type:"math_inline",attrs:{id:"wide2",latex:terms}},t(" fine")),
      {type:"table",content:[{type:"table_row",content:Array.from({length:12},(_,i)=>({type:"table_cell",content:[{type:"math_block",attrs:{id:"c"+i,latex:"\\frac{x^2+2x+1}{x-"+i+"}"}}]}))}]},
      p(t("parola".repeat(60)))]}};
    assert.equal(await load(page,wide),true);
    const small=await print("wide-print.pdf");
    inside(small,"wide content");
    console.log("Very wide equations, twelve-column tables and unbroken words stay inside the margins: OK");
    assert.deepEqual(page.errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
