"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {MAX_BYTES,DRAFT_NAME,decodeMessage,worksheetText,validateWorksheet,printableHtml,rasterData,ProjectBinding,displayName}=require("../host");
test("bridge validates command, request ID and UTF-8 byte limit",()=>{
  assert.deepEqual(decodeMessage({id:1,payload:"save|αβ"}),{id:1,kind:"save",payload:"αβ"});
  for(const payload of ["open|C:/private", "save", "autosave|"+"é".repeat(MAX_BYTES/2)]){
    assert.throws(()=>decodeMessage({id:1,payload}));
  }
  assert.throws(()=>decodeMessage({id:-1,payload:"save|text"}));
});
test("worksheet validation rejects malformed or oversized input",()=>{
  const text=JSON.stringify({version:2,doc:{type:"doc"}});
  assert.equal(worksheetText(validateWorksheet(text)),text);
  assert.throws(()=>validateWorksheet('{"version":2,"doc":null}'));
  assert.throws(()=>validateWorksheet('{"version":9000}'));
  assert.throws(()=>worksheetText(new Uint8Array([0xff])));
  assert.ok(DRAFT_NAME.test("draft-123-456.nmath"));
  assert.ok(!DRAFT_NAME.test("../draft-123-456.nmath"));
});
test("A4 print HTML preserves math and escapes content; no remote or scripts",()=>{
  const tree={tag:"div",attrs:{onclick:"evil()"},children:[
    {tag:"p",attrs:{style:"background:url(https://evil.example)"},children:["<script>alert(1)</script>",{tag:"span",attrs:{class:"static-math static-inline"},children:[
      {tag:"math",attrs:{display:"inline",href:"https://evil.example"},children:[
        {tag:"mfrac",attrs:{linethickness:"1"},children:[{tag:"mn",children:["1"]},{tag:"mn",children:["2"]}]}
      ]}
    ]}]}
  ]};
  const result=printableHtml(JSON.stringify(tree));
  assert.match(result,/<mfrac linethickness="1"><mn>1<\/mn><mn>2<\/mn><\/mfrac>/);
  assert.match(result,/&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(result,/@page\{size:A4/);
  assert.doesNotMatch(result,/onclick|evil\.example|<script>/);
  assert.throws(()=>printableHtml(JSON.stringify({tag:"script",children:["evil"]})));
  assert.throws(()=>printableHtml(JSON.stringify({tag:"math",children:[{tag:"img",children:[]}]})));
});

const png="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR9sAAAAASUVORK5CYII=";
test("project bindings are provisional until accepted, Save As cannot overwrite implicitly",()=>{
  const state=new ProjectBinding();
  state.stage("old.nmath",{mtime:1,size:2});assert.equal(state.bound,null);
  assert.throws(()=>state.target());assert.throws(()=>state.stage("other.nmath"));
  assert.equal(state.accept(),true);assert.equal(state.target().uri,"old.nmath");
  assert.equal(state.target(true),null);
  state.stage("invalid.nmath");state.reject();
  assert.equal(state.target().uri,"old.nmath");
  state.saved("copy.nmath");assert.equal(state.target().uri,"copy.nmath");
  state.stage("stale.nmath");state.reset();assert.equal(state.accept(),false);assert.equal(state.target(),null);
  assert.equal(displayName("C:/private/worksheet.nmath"),"worksheet.nmath");
  assert.equal(displayName(undefined),"");
  for(const payload of ["newproject|1","loadaccepted|1","loadrejected|1","saveas|{}","pdfpreview|{}"]){
    assert.doesNotThrow(()=>decodeMessage({id:1,payload}));
  }
});
test("legacy and rich worksheet versions are bounded with validated raster sources",()=>{
  const legacy={version:1,rows:[{kind:"mixed",pieces:[{kind:"text",value:"Legacy"}]}]};
  assert.doesNotThrow(()=>validateWorksheet(JSON.stringify(legacy)));
  const rich={version:3,doc:{type:"doc",content:[
    {type:"table",content:[{type:"table_row",content:[{type:"table_header",content:[{type:"paragraph",content:[{type:"text",text:"A"}]}]}]}]},
    {type:"image",attrs:{src:png,alt:"fixture",width:1,height:1}},
    {type:"graph",attrs:{expr:"x^2",xMin:-5,xMax:5,yMin:-1,yMax:25}}
  ]}};
  assert.doesNotThrow(()=>validateWorksheet(JSON.stringify(rich)));
  assert.throws(()=>validateWorksheet(JSON.stringify({...rich,version:2})));
  assert.throws(()=>validateWorksheet(JSON.stringify({...rich,version:4})));
  const image=src=>JSON.stringify({version:3,doc:{type:"doc",content:[{type:"image",attrs:{src}}]}});
  for(const invalid of ["https://example.invalid/a.png","data:image/svg+xml;base64,PHN2Zy8+",
    png.replace("image/png","image/jpeg"),png+"A", "data:image/png;base64,QQ=="]){
    assert.throws(()=>validateWorksheet(image(invalid)));
  }
  const bytes=Buffer.from(png.split(",")[1],"base64");bytes.writeUInt32BE(5000,16);
  assert.throws(()=>rasterData("data:image/png;base64,"+bytes.toString("base64")));
});
test("table and raster print rendering has no script, remote URL or injection",()=>{
  const tree={tag:"div",children:[
    {tag:"table",children:[{tag:"tbody",children:[{tag:"tr",children:[{tag:"td",attrs:{colspan:"2",onclick:"bad()"},children:["Cell"]}]}]}]},
    {tag:"img",attrs:{src:png,alt:'" <bad>',width:"1",height:"1",onerror:"bad()",style:"background:url(https://evil.invalid)"},children:[]}
  ]};
  const result=printableHtml(JSON.stringify(tree));
  assert.match(result,/<table><tbody><tr><td colspan="2">Cell<\/td><\/tr><\/tbody><\/table>/);
  assert.match(result,/img-src data:/);
  assert.match(result,/alt="&quot; &lt;bad&gt;"/);
  assert.doesNotMatch(result,/onclick|onerror|evil\.invalid/);
  assert.throws(()=>printableHtml(JSON.stringify({tag:"img",attrs:{src:"https://evil.invalid"},children:[]})));
  assert.throws(()=>printableHtml(JSON.stringify({tag:"img",attrs:{src:"data:image/svg+xml;base64,PHN2Zy8+"},children:[]})));
  assert.throws(()=>printableHtml(JSON.stringify({tag:"img",attrs:{src:png},children:["<script>"]})));
});