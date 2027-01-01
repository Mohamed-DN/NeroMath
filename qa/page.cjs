/* Opens the single-file edition, the shared editor without a native host. */
const fs=require("node:fs"),path=require("node:path"),{pathToFileURL}=require("node:url");
exports.open=async(browser,options={})=>{
  const file=path.resolve("dist-web/NeroMath-web-"+fs.readFileSync("RELEASE_LABEL","utf8").trim()+".html");
  const page=await browser.newPage({viewport:{width:1200,height:850}});
  page.errors=[];page.remote=[];
  page.on("pageerror",e=>page.errors.push(String(e)));
  page.on("request",r=>{if(!/^(data|blob):/.test(r.url())&&r.url()!==pathToFileURL(file).href)page.remote.push(r.url());});
  page.on("dialog",d=>d.accept());
  if(options.init)await page.addInitScript(options.init,options.data);
  await page.goto(pathToFileURL(file).href);
  await page.waitForFunction(()=>!!window.NeroMathQA);
  return page;
};
exports.load=(page,doc)=>page.evaluate(raw=>window.NeroMathQA.importProject(raw),typeof doc==="string"?doc:JSON.stringify(doc));
exports.project=page=>page.evaluate(()=>window.NeroMathQA.project());
