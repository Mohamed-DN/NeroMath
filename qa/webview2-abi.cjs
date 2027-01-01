/* Checks every WebView2 interface ID and vtable slot used by the Blood host
 * against the vendor's own WebView2.h. A wrong number here would call the
 * wrong COM method, so it must never depend on a manual count. */
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,"..");
const header=fs.readFileSync(process.argv[2]||path.join(root,"vendor/webview2/build/native/include/WebView2.h"),"utf8");
const com=fs.readFileSync(path.join(root,"blood/src/com.blood"),"utf8");

function interfaceId(name){
  const m=new RegExp('MIDL_INTERFACE\\("([0-9a-fA-F-]{36})"\\)\\s+'+name+"\\s*:").exec(header);
  assert.ok(m,"interface not in WebView2.h: "+name);
  const hex=m[1].toLowerCase().split("-");
  const swap=s=>s.match(/../g).reverse().join("");
  return {lo:BigInt("0x"+hex[2]+hex[1]+hex[0]),hi:BigInt("0x"+swap(hex[3]+hex[4]))};
}
const ids={IID_ENV6:"ICoreWebView2Environment6",IID_WV2_2:"ICoreWebView2_2",IID_WV2_3:"ICoreWebView2_3",IID_WV2_7:"ICoreWebView2_7",
  IID_ENV_COMPLETED:"ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler",IID_CTRL_COMPLETED:"ICoreWebView2CreateCoreWebView2ControllerCompletedHandler",
  IID_NAV_STARTING:"ICoreWebView2NavigationStartingEventHandler",IID_NEW_WINDOW:"ICoreWebView2NewWindowRequestedEventHandler",
  IID_WEB_MESSAGE:"ICoreWebView2WebMessageReceivedEventHandler",IID_PROCESS_FAILED:"ICoreWebView2ProcessFailedEventHandler",
  IID_PRINT_PDF:"ICoreWebView2PrintToPdfCompletedHandler",IID_NAV_COMPLETED:"ICoreWebView2NavigationCompletedEventHandler"};
const declared=[...com.matchAll(/pub const (IID_\w+): [\w.]+ = [\w.]+ \{\s*lo: (0x[\da-fA-F_]+)u64,\s*hi: (0x[\da-fA-F_]+)u64/g)];
for(const [,name,lo,hi] of declared){
  if(name==="IID_IUNKNOWN")continue;
  assert.ok(ids[name],"no vendor name recorded for "+name);
  const want=interfaceId(ids[name]),value=s=>BigInt(s.replace(/_/g,""));
  assert.equal(value(lo),want.lo,name+" lo");assert.equal(value(hi),want.hi,name+" hi");
}
assert.equal(declared.length-1,Object.keys(ids).length);

function slots(name){
  const m=new RegExp("typedef struct "+name+"Vtbl\\s*\\{([\\s\\S]*?)END_INTERFACE").exec(header);
  assert.ok(m,"vtable not in WebView2.h: "+name);
  return [...m[1].matchAll(/STDMETHODCALLTYPE \*(\w+) \)/g)].map(x=>x[1]);
}
// Variable name in the Blood source -> the interface that variable holds.
const holders={"st.web":"ICoreWebView2",web:"ICoreWebView2","s.web":"ICoreWebView2",sender:"ICoreWebView2",
  "st.controller":"ICoreWebView2Controller","fin.controller":"ICoreWebView2Controller",ctrl:"ICoreWebView2Controller",
  wv2_2:"ICoreWebView2_2",mapped:"ICoreWebView2_3",printer:"ICoreWebView2_7",env:"ICoreWebView2Environment",env6:"ICoreWebView2Environment6"};
const expected={
  ICoreWebView2:{3:"get_Settings",5:"Navigate",7:"add_NavigationStarting",8:"remove_NavigationStarting",15:"add_NavigationCompleted",25:"add_ProcessFailed",26:"remove_ProcessFailed",29:"ExecuteScript",33:"PostWebMessageAsString",34:"add_WebMessageReceived",35:"remove_WebMessageReceived",44:"add_NewWindowRequested",45:"remove_NewWindowRequested"},
  ICoreWebView2Controller:{4:"put_IsVisible",6:"put_Bounds",12:"MoveFocus",23:"NotifyParentWindowPositionChanged",24:"Close",25:"get_CoreWebView2"},
  ICoreWebView2_2:{67:"get_Environment"},ICoreWebView2_3:{71:"SetVirtualHostNameToFolderMapping"},ICoreWebView2_7:{80:"PrintToPdf"},
  ICoreWebView2Environment:{3:"CreateCoreWebView2Controller"},ICoreWebView2Environment6:{14:"CreatePrintSettings"},
  ICoreWebView2PrintSettings:{8:"put_PageWidth",10:"put_PageHeight",12:"put_MarginTop",14:"put_MarginBottom",16:"put_MarginLeft",18:"put_MarginRight",20:"put_ShouldPrintBackgrounds",24:"put_ShouldPrintHeaderAndFooter"},
  ICoreWebView2Settings:{6:"put_IsWebMessageEnabled",12:"put_AreDevToolsEnabled",14:"put_AreDefaultContextMenusEnabled",16:"put_AreHostObjectsAllowed"},
  ICoreWebView2NavigationStartingEventArgs:{3:"get_Uri",8:"put_Cancel"},ICoreWebView2NewWindowRequestedEventArgs:{6:"put_Handled"},
  ICoreWebView2WebMessageReceivedEventArgs:{3:"get_Source",5:"TryGetWebMessageAsString"},ICoreWebView2ProcessFailedEventArgs:{3:"get_ProcessFailedKind"}};
const argsOf={on_nav_starting:"ICoreWebView2NavigationStartingEventArgs",on_new_window:"ICoreWebView2NewWindowRequestedEventArgs",
  on_web_message:"ICoreWebView2WebMessageReceivedEventArgs",on_process_failed:"ICoreWebView2ProcessFailedEventArgs",qa_web_msg:"ICoreWebView2WebMessageReceivedEventArgs"};
let calls=0;
for(const file of ["host.blood","qa_main.blood"]){
  let fn="";
  for(const line of fs.readFileSync(path.join(root,"blood/src",file),"utf8").split("\n")){
    fn=/fn (\w+)\(/.exec(line)?.[1]||fn;
    for(const [,holder,slot] of line.matchAll(/vtbl_slot\(([\w.]+), (\d+)\)/g)){
      const type=holder==="args"?argsOf[fn]:holder==="settings"?(fn==="on_ctrl_created"?"ICoreWebView2Settings":"ICoreWebView2PrintSettings"):holders[holder];
      assert.ok(type,file+": unknown interface for "+holder+" in "+fn);
      const name=expected[type]?.[slot];
      assert.ok(name,file+": slot "+slot+" of "+type+" in "+fn+" has no recorded method");
      assert.equal(slots(type)[slot],name,type+" slot "+slot);
      calls++;
    }
  }
}
assert.ok(calls>40,"too few calls found: "+calls);
console.log("WebView2 ABI: "+(declared.length-1)+" interface IDs and "+calls+" vtable calls match WebView2.h");
