"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {MAX_BYTES,DRAFT_NAME,decodeMessage,worksheetText,validateWorksheet,printableHtml}=require("../host");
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
