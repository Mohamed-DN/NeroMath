const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const plotSource = fs.readFileSync(path.resolve(__dirname,"../editor-src/plot.js"));
const csp = "default-src 'self'; img-src 'self' data:; connect-src 'none'; script-src 'self'";
const server = http.createServer((req,res)=>{
  res.setHeader("Content-Security-Policy",csp);
  if(req.url === "/") {
    res.setHeader("Content-Type","text/html");
    res.end('<!doctype html><meta charset="utf-8"><script type="module" src="/fixture.js"></script>');
  } else if(req.url === "/fixture.js") {
    res.setHeader("Content-Type","text/javascript");
    res.end('import * as plot from "/plot.js"; window.plot = plot;');
  } else if(req.url === "/plot.js") {
    res.setHeader("Content-Type","text/javascript"); res.end(plotSource);
  } else {res.statusCode=404; res.end();}
});
(async()=>{
  let browser;
  try {
    await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
    const origin="http://127.0.0.1:"+server.address().port;
    browser=await chromium.launch({channel:"msedge",headless:true});
    const page=await browser.newPage();
    const external=[];
    await page.route("**/*",route=>{
      if(!route.request().url().startsWith(origin+"/") && !route.request().url().startsWith("data:")) {
        external.push(route.request().url()); return route.abort();
      }
      return route.continue();
    });
    await page.goto(origin+"/");
    await page.waitForFunction(()=>window.plot);
    const result=await page.evaluate(async()=>{
      const config={expr:"sin(x)+x/4",xMin:-6,xMax:6,yMin:-3,yMax:3};
      const dimensions={width:800,height:480};
      const png=window.plot.renderPlotDataUrl(config,dimensions);
      const same=png===window.plot.renderPlotDataUrl(config,dimensions);
      const smaller=window.plot.renderPlotDataUrl(config,{width:320,height:240});
      const img=new Image();
      img.src=png;
      await img.decode();
      const canvas=document.createElement("canvas");
      canvas.width=img.width;canvas.height=img.height;
      const ctx=canvas.getContext("2d");ctx.drawImage(img,0,0);
      const pixel=(x,y)=>Array.from(ctx.getImageData(x,y,1,1).data);
      const pixels=ctx.getImageData(0,0,img.width,img.height).data;
      let blue=0,grid=0,axes=0,white=0;
      for(let i=0;i<pixels.length;i+=4){
        const [r,g,b]=pixels.subarray(i,i+3);
        if(b>r+55 && b>g+25)blue++;
        if(r>=218&&r<=244&&g-r>=3&&g-r<=10&&b-r>=7&&b-r<=18)grid++;
        if(r>=110&&r<=180&&g-r>=9&&g-r<=20&&b-r>=22&&b-r<=40)axes++;
        if(r===255&&g===255&&b===255)white++;
      }
      let rejected=false;
      try{window.plot.renderPlotDataUrl({...config,expr:"fetch(x)"});}catch{rejected=true;}
      return {png,smaller,same,width:img.width,height:img.height,blue,grid,axes,white,rejected,corner:pixel(0,0)};
    });
    assert.ok(result.png.startsWith("data:image/png;base64,"));
    assert.deepEqual([result.width,result.height],[800,480]);
    const raw=Buffer.from(result.png.split(",")[1],"base64");
    assert.equal(raw.subarray(0,8).toString("hex"),"89504e470d0a1a0a");
    const small=Buffer.from(result.smaller.split(",")[1],"base64");
    assert.deepEqual([small.readUInt32BE(16),small.readUInt32BE(20)],[320,240]);
    assert.ok(result.same);
    assert.ok(result.blue>1000);
    assert.ok(result.grid>100);
    assert.ok(result.axes>100);
    assert.ok(result.white>100000);
    assert.ok(result.rejected);
    assert.deepEqual(result.corner,[255,255,255,255]);
    assert.deepEqual(external,[]);
    fs.writeFileSync(path.resolve(__dirname,"plot-render.png"),raw);
    console.log("Edge",browser.version(),"PNG 800x480; second PNG 320x240; deterministic repeat; curve/grid/axes/background pixel checks passed; no external request; malformed expression rejected.");
    console.log("Pixel evidence",JSON.stringify({blue:result.blue,grid:result.grid,axes:result.axes,white:result.white}));
  } finally {if(browser)await browser.close(); await new Promise(resolve=>server.close(resolve));}
})().catch(err=>{console.error(err);process.exitCode=1;});
