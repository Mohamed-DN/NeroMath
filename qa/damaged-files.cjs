/* Damaged .nmath files. Every case is reproducible: the seed is printed and
 * NERO_FUZZ_SEED / NERO_FUZZ_CASES repeat or extend a run. For each case the
 * editor must either refuse the file and keep the open worksheet, or accept a
 * document that saves and opens again unchanged. The VS Code host checks the
 * same accepted documents, so a file never opens in one edition only. */
const {launch}=require("./browser.cjs"),{open,load,project}=require("./page.cjs");
const assert=require("node:assert/strict");
const {validateWorksheet}=require("../vscode-extension/host.js");
const seed=Number(process.env.NERO_FUZZ_SEED||20270101),cases=Number(process.env.NERO_FUZZ_CASES||3000);
let state=seed>>>0;
const random=()=>{state=(state+0x6D2B79F5)>>>0;let t=state;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};
const pick=list=>list[Math.floor(random()*list.length)];
const text=value=>({type:"text",text:value}),p=(...content)=>({type:"paragraph",content});
const cell=(type,value)=>({type,attrs:{colspan:1,rowspan:1,colwidth:null},content:[p(text(value))]});
const png="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR9sAAAAASUVORK5CYII=";
const good={version:3,doc:{type:"doc",content:[
  {type:"heading",attrs:{level:1},content:[text("Compito")]},
  p(text("Testo "),{type:"math_inline",attrs:{id:"a",latex:"\\frac{1}{2}"}},{...text(" fine"),marks:[{type:"strong"}]}),
  {type:"math_block",attrs:{id:"b",latex:"x^2"}},
  {type:"ordered_list",attrs:{order:1},content:[{type:"list_item",content:[p(text("uno"))]}]},
  {type:"table",content:[{type:"table_row",content:[cell("table_header","A"),cell("table_header","B")]},{type:"table_row",content:[cell("table_cell","1"),cell("table_cell","2")]}]},
  {type:"image",attrs:{src:png,alt:"punto",width:1,height:1}},
  {type:"graph",attrs:{expr:"x^2",xMin:-1,xMax:1,yMin:-1,yMax:1}},
  p(text("اختبار"))]}};
const odd=[null,true,false,0,-1,1.5,1e308,"","x","\u0000","\ud800",[],{},[[]],"__proto__","javascript:alert(1)","9".repeat(400),{type:"text",text:"x"},{type:"table",content:[]}];
function places(root){const out=[];(function walk(node){for(const key of Object.keys(node)){out.push([node,key]);if(node[key]&&typeof node[key]==="object")walk(node[key]);}})(root);return out;}
function damaged(){
  const raw=JSON.stringify(good),how=random();
  if(how<0.15)return raw.slice(0,Math.floor(random()*raw.length));
  if(how<0.35){const a=raw.split("");for(let i=0;i<1+random()*6;i++)a[Math.floor(random()*a.length)]=String.fromCharCode(random()*256);return a.join("");}
  if(how<0.4){const i=Math.floor(random()*raw.length);return raw.slice(0,i)+"\u0000".repeat(raw.length-i);}
  const copy=JSON.parse(raw);
  for(let i=0,n=random()<0.6?1:3;i<n;i++){
    const all=places(copy);if(!all.length)break;
    const [node,key]=pick(all),action=random();
    const value=node[key];
    if(random()<0.5&&key!=="type"&&typeof value!=="object"){
      // Small changes of the same kind stay close to the limits of a valid file.
      node[key]=typeof value==="number"?pick([value+1,value-1,value*2,-value,value+0.5,0,40,41,1600,1601]):
        typeof value==="string"?pick([value+"ي",value.slice(1),value+value,value+"\n","\\frac{",value+"\u202e"]):!value;
    }else if(action<0.3)delete node[key];
    else if(action<0.75)node[key]=JSON.parse(JSON.stringify(pick(odd)));
    else if(action<0.9){const [other,name]=pick(all);if(name!=="__proto__")node[key]=JSON.parse(JSON.stringify(other[name]??null));}
    else if(Array.isArray(node))node.push(...JSON.parse(JSON.stringify(node)).slice(0,3));
    else node["extra"+i]=pick(odd);
  }
  return JSON.stringify(copy);
}
(async()=>{
  const browser=await launch();
  try{
    const page=await open(browser);
    assert.equal(await load(page,good),true);validateWorksheet(JSON.stringify(await project(page)));
    let accepted=0,refused=0;const splits=[];
    for(let done=0;done<cases;done+=100){
      const batch=Array.from({length:Math.min(100,cases-done)},damaged);
      const results=await page.evaluate(batch=>batch.map(raw=>{
        const before=JSON.stringify(window.NeroMathQA.project());
        const ok=window.NeroMathQA.importProject(raw,true),after=JSON.stringify(window.NeroMathQA.project());
        if(!ok)return {ok,fine:after===before};
        const again=window.NeroMathQA.importProject(after,true);
        return {ok,fine:again&&JSON.stringify(window.NeroMathQA.project())===after,after};
      }),batch);
      results.forEach((r,i)=>{
        assert.ok(r.fine,"seed "+seed+" case "+(done+i)+": "+batch[i]);
        if(!r.ok){refused++;return;}
        accepted++;
        try{validateWorksheet(r.after);}catch(e){splits.push((done+i)+": "+e.message+" "+r.after.slice(0,600));}
      });
    }
    assert.deepEqual(splits,[]);assert.ok(accepted>20&&refused>20);
    assert.deepEqual(page.errors,[]);assert.deepEqual(page.remote,[]);
    console.log("Damaged files, seed "+seed+": "+refused+" refused with the worksheet intact, "+accepted+" still valid and stable in every edition");
    await page.close();

    // A damaged newest draft must not hide the older good one.
    const drafts=[{id:"1-1",time:1,raw:JSON.stringify({version:2,doc:{type:"doc",content:[p(text("Bozza buona"))]}})},{id:"2-2",time:2,raw:'{"version":2,"doc":{"type":"doc","con'},{id:"3-3",time:3,raw:""}];
    const recovery=await open(browser,{init:value=>localStorage.setItem("neromath.web.recovery.v1",value),data:JSON.stringify(drafts)});
    await recovery.locator("#recovery-banner").waitFor({state:"visible"});
    await recovery.locator("#recovery-restore").click();
    assert.match(await recovery.locator(".ProseMirror").textContent(),/Bozza buona/);
    console.log("Damaged newest drafts are skipped and the older good draft is offered: OK");
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
