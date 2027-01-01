"use strict";

const vscode=require("vscode");
const {randomInt,randomUUID}=require("node:crypto");
const {MAX_BYTES,DRAFT_NAME,decodeMessage,worksheetText,validateWorksheet,printableHtml,ProjectBinding,displayName}=require("./host");
const encoder=new TextEncoder(),decoder=new TextDecoder();
let lastTextEditor;

function resourceHtml(webview,extensionUri,template){
  const assets=vscode.Uri.joinPath(extensionUri,"assets");
  const asset=name=>webview.asWebviewUri(vscode.Uri.joinPath(assets,name)).toString();
  const csp=webview.cspSource;
  const policy="default-src 'none'; script-src "+csp+"; style-src "+csp+
    " 'unsafe-inline'; font-src "+csp+" data:; img-src "+csp+
    " data: blob:; media-src "+csp+"; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
  const bridge=asset("vscode-bridge.js");
  return template
    .replace(/<meta http-equiv="Content-Security-Policy"[^>]+>/,'<meta http-equiv="Content-Security-Policy" content="'+policy+'">')
    .replace('href="style.css"','href="'+asset("style.css")+'"')
    .replace('src="mathlive/mathlive.min.js"','src="'+asset("mathlive/mathlive.min.js")+'"')
    .replace('src="editor.bundle.js"','src="'+asset("editor.bundle.js")+'"')
    .replace("</head>",'<script src="'+bridge+'"></script></head>');
}

async function readFileBounded(uri){
  const stat=await vscode.workspace.fs.stat(uri);
  if(stat.type!==vscode.FileType.File||stat.size>MAX_BYTES)throw new Error("Not a worksheet file, or exceeds 16 MiB");
  return vscode.workspace.fs.readFile(uri);
}

async function atomicWrite(uri,bytes){
  const parent=uri.with({path:uri.path.slice(0,uri.path.lastIndexOf("/")+1),query:"",fragment:""});
  const temp=vscode.Uri.joinPath(parent,".neromath-"+randomUUID()+".tmp");
  try{
    await vscode.workspace.fs.writeFile(temp,bytes);
    await vscode.workspace.fs.rename(temp,uri,{overwrite:true});
  }catch(error){
    try{await vscode.workspace.fs.delete(temp,{useTrash:false});}catch{}
    throw error;
  }
}

async function openFileDialog(){
  const files=await vscode.window.showOpenDialog({canSelectFiles:true,canSelectFolders:false,canSelectMany:false,filters:{"NeroMath worksheet":["nmath"]}});
  return files?.[0];
}

function saveDialog(name,filters,userDirectory){
  return vscode.window.showSaveDialog({
    defaultUri:vscode.Uri.joinPath(userDirectory||vscode.workspace.workspaceFolders?.[0]?.uri||vscode.Uri.file(require("node:os").homedir()),name),
    filters
  });
}

function running(pid){
  if(!Number.isSafeInteger(pid)||pid<1)return false;
  try{process.kill(pid,0);return true;}catch(error){return error?.code!=="ESRCH";}
}

class WorksheetSession {
  constructor(context,initialFile){
    this.context=context;
    this.initialFile=initialFile;
    this.project=new ProjectBinding();
    this.preview=null;
    this.drafts=vscode.Uri.joinPath(context.storageUri||context.globalStorageUri,"drafts");
    this.name="draft-"+Date.now()+"-"+Number(String(process.pid)+String(randomInt(100000,1000000)))+".nmath";
    this.draft=vscode.Uri.joinPath(this.drafts,this.name);
    this.lock=vscode.Uri.joinPath(this.drafts,this.name+".lock");
    this.offered=new Set();
    this.queue=Promise.resolve();
    this.disposed=false;
  }
  async start(){
    await vscode.workspace.fs.createDirectory(this.drafts);
    await vscode.workspace.fs.writeFile(this.lock,encoder.encode(String(process.pid)));
    const panel=vscode.window.createWebviewPanel("neromath.worksheet","NeroMath",vscode.ViewColumn.Active,{
      enableScripts:true,retainContextWhenHidden:true,
      localResourceRoots:[vscode.Uri.joinPath(this.context.extensionUri,"assets")]
    });
    this.panel=panel;
    panel.onDidDispose(()=>{
      this.disposed=true;
      this.preview?.dispose();
      this.queue.finally(()=>this.remove(this.lock)).catch(()=>{});
    });
    panel.webview.onDidReceiveMessage(message=>{
      this.queue=this.queue.then(()=>this.handle(message)).catch(error=>{
        if(!this.disposed)this.reply(message?.id,"error|"+(error?.message||"NeroMath operation failed"));
      });
    });
    const text=decoder.decode(await vscode.workspace.fs.readFile(vscode.Uri.joinPath(this.context.extensionUri,"assets","index.html")));
    panel.webview.html=resourceHtml(panel.webview,this.context.extensionUri,text);
    return panel;
  }
  reply(id,message){
    if(!this.disposed)this.panel.webview.postMessage({id,message});
  }
  nameProject(id){
    this.reply(id,"projectname|"+displayName(this.project.bound?.uri.path));
  }
  async fileStamp(uri){
    try{
      const stat=await vscode.workspace.fs.stat(uri);
      return {mtime:stat.mtime,size:stat.size};
    }catch(error){if(error?.code==="FileNotFound")return null;throw error;}
  }
  async stageLoad(id,uri){
    this.project.assertSettled();
    const before=await this.fileStamp(uri);
    const text=worksheetText(await readFileBounded(uri));
    const after=await this.fileStamp(uri);
    if(!before||!after||before.mtime!==after.mtime||before.size!==after.size)throw new Error("Worksheet changed while reading; reopen it");
    this.project.stage(uri,after);
    this.reply(id,"load|"+text);
  }
  async remove(uri){
    try{await vscode.workspace.fs.delete(uri,{useTrash:false});}
    catch(error){if(error?.code!=="FileNotFound")throw error;}
  }
  async draftsList(){
    const children=await vscode.workspace.fs.readDirectory(this.drafts);
    const candidates=[];
    for(const [name,type] of children){
      if(type!==vscode.FileType.File||!DRAFT_NAME.test(name)||name===this.name)continue;
      try{
        const lock=vscode.Uri.joinPath(this.drafts,name+".lock");
        let active=false;
        try{
          // A lock older than the last start of the computer has no live owner,
          // even when its process ID now belongs to another program.
          const started=Date.now()-require("node:os").uptime()*1000;
          const since=(await vscode.workspace.fs.stat(lock)).mtime;
          const bytes=await readFileBounded(lock);active=since>=started-5000&&running(Number(decoder.decode(bytes)));
        }catch(error){if(error?.code!=="FileNotFound")continue;}
        if(active)continue;
        const uri=vscode.Uri.joinPath(this.drafts,name);
        const stat=await vscode.workspace.fs.stat(uri);
        if(stat.size<=MAX_BYTES)candidates.push({name,uri,mtime:stat.mtime});
      }catch{}
    }
    return candidates.sort((a,b)=>b.mtime-a.mtime);
  }
  // Newest readable draft after `name`. A damaged file must not hide the others.
  async offerLatest(id,name){
    const items=await this.draftsList();
    const start=name==="1"?0:items.findIndex(item=>item.name===name)+1;
    if(name==="1"||start>0)for(const item of items.slice(start)){
      try{await this.offer(id,item);return;}catch{}
    }
    await this.offer(id);
  }
  async offer(id,item){
    if(!item){this.reply(id,"norestore|1");return;}
    const contents=worksheetText(await readFileBounded(item.uri));
    this.offered.add(item.name);
    this.reply(id,"restore|"+item.name+"|"+contents);
  }
  async handle(raw){
    const {id,kind,payload}=decodeMessage(raw);
    switch(kind){
      case "autosave":{
        await atomicWrite(this.draft,validateWorksheet(payload));
        this.reply(id,"autosaved|1");return;
      }
      case "clearautosave":await this.remove(this.draft);return;
      case "discarddraft":{
        // A webview may only discard a validated draft actually offered by this
        // session, never any arbitrary path or another active session's draft.
        if(!DRAFT_NAME.test(payload)||!this.offered.has(payload))throw new Error("Unknown recovery draft");
        const inactive=(await this.draftsList()).some(item=>item.name===payload);
        if(!inactive)throw new Error("Recovery draft is active in another window");
        await this.remove(vscode.Uri.joinPath(this.drafts,payload));
        this.offered.delete(payload);return;
      }
      case "restore":{
        if(this.initialFile){
          const uri=this.initialFile;this.initialFile=null;
          await this.stageLoad(id,uri);
          return;
        }
        await this.offerLatest(id,payload);return;
      }
      case "pickdraft":{
        const items=await this.draftsList();
        if(!items.length){this.reply(id,"ok|Nessuna bozza disponibile / No recovery drafts");return;}
        const chosen=await vscode.window.showQuickPick(items.map(item=>({
          label:new Date(item.mtime).toLocaleString(),description:item.name,item
        })),{placeHolder:"NeroMath: choose an inactive recovery draft"});
        if(chosen)await this.offer(id,chosen.item);
        return;
      }
      case "newproject":{
        this.project.reset();
        this.nameProject(id);return;
      }
      case "loadproject":{
        this.project.assertSettled();
        const uri=await openFileDialog();
        if(uri)await this.stageLoad(id,uri);
        else this.reply(id,"error|Apertura annullata / Open cancelled");
        return;
      }
      case "loadaccepted":{
        if(this.project.accept())this.nameProject(id);
        return;
      }
      case "loadrejected":{
        this.project.reject();return;
      }
      case "saveproject":
      case "saveas":{
        const bytes=validateWorksheet(payload);
        const binding=this.project.target(kind==="saveas");
        let uri=binding?.uri;
        if(!uri){
          const current=this.project.bound?.uri;
          uri=await (current?
            vscode.window.showSaveDialog({defaultUri:current,filters:{"NeroMath worksheet":["nmath"]}}):
            saveDialog("worksheet.nmath",{"NeroMath worksheet":["nmath"]}));
          if(!uri){this.reply(id,"error|Salvataggio annullato / Save cancelled");return;}
        }else{
          const stamp=await this.fileStamp(uri);
          if(!stamp||!binding.stamp||stamp.mtime!==binding.stamp.mtime||stamp.size!==binding.stamp.size){
            const answer=await vscode.window.showWarningMessage("Worksheet changed outside NeroMath. Overwrite this file?",{modal:true},"Overwrite");
            if(answer!=="Overwrite"){this.reply(id,"error|Salvataggio annullato / Save cancelled");return;}
          }
        }
        await atomicWrite(uri,bytes);
        this.project.saved(uri,await this.fileStamp(uri));
        this.nameProject(id);
        this.reply(id,"ok|Foglio modificabile salvato.");return;
      }
      case "save":{
        const uri=await saveDialog("worksheet.md",{Markdown:["md"]});
        if(!uri){this.reply(id,"ok|Esportazione annullata / Export cancelled");return;}
        await atomicWrite(uri,encoder.encode(payload));
        this.reply(id,"ok|Markdown esportato / Markdown exported");return;
      }
      case "sheet":{
        const previous=lastTextEditor;
        const choices=[{label:"Create a new Markdown document"}];
        if(previous&&!previous.document.isClosed)choices.push({label:"Insert into text editor",description:previous.document.fileName,previous});
        const choice=await vscode.window.showQuickPick(choices,{placeHolder:"NeroMath: select Markdown destination"});
        if(!choice)return;
        if(choice.previous){
          const editor=await vscode.window.showTextDocument(choice.previous.document,choice.previous.viewColumn);
          const changed=await editor.edit(builder=>builder.insert(editor.selection.active,payload));
          if(!changed)throw new Error("Could not insert into selected text document");
        }else{
          const doc=await vscode.workspace.openTextDocument({language:"markdown",content:payload});
          await vscode.window.showTextDocument(doc);
        }
        this.reply(id,"ok|Markdown inserito / Markdown inserted");return;
      }
      case "pdfpreview":{
        const html=printableHtml(payload);
        if(!this.preview){
          const panel=vscode.window.createWebviewPanel("neromath.pdfPreview","NeroMath A4 preview",vscode.ViewColumn.Beside,{
            enableScripts:false,localResourceRoots:[]
          });
          this.preview=panel;
          panel.onDidDispose(()=>{if(this.preview===panel)this.preview=null;});
        }
        this.preview.webview.html=html;
        this.preview.reveal(vscode.ViewColumn.Beside);
        this.reply(id,"ok|Anteprima A4 aperta. Per PDF usa il pulsante via browser. / A4 preview opened. To save PDF use PDF via browser.");return;
      }
      case "pdf":{
        const html=printableHtml(payload);
        const uri=await saveDialog("worksheet-print.html",{"Printable HTML":["html"]});
        if(!uri){this.reply(id,"ok|Esportazione annullata / Export cancelled");return;}
        await atomicWrite(uri,encoder.encode(html));
        this.reply(id,"ok|HTML A4 esportato: aprilo nel browser e scegli Stampa > Salva come PDF. / A4 HTML exported: open in browser and Print > Save as PDF.");
        if(uri.scheme==="file"){
          const action=await vscode.window.showInformationMessage("Printable A4 HTML is ready. Open it in your browser and choose Print > Save as PDF.","Open HTML");
          if(action==="Open HTML"&&!await vscode.env.openExternal(uri))vscode.window.showWarningMessage("Could not open automatically. Open the saved HTML in your browser.");
        }
        return;
      }
      case "confirm":{
        if(payload.length>400)throw new Error("Confirmation prompt too long");
        const answer=await vscode.window.showWarningMessage(payload,{modal:true},"OK");
        this.reply(id,answer==="OK"?"confirm|yes":"confirm|no");return;
      }
      case "theme":this.reply(id,"theme|#ffffff|#151515");return;
      case "expand":this.panel.reveal();return;
    }
  }
}

async function activate(context){
  lastTextEditor=vscode.window.activeTextEditor;
  context.subscriptions.push(vscode.window.onDidChangeActiveTextEditor(editor=>{if(editor)lastTextEditor=editor;}));
  async function create(uri){
    try{return await new WorksheetSession(context,uri).start();}
    catch(error){vscode.window.showErrorMessage("NeroMath: "+error.message);}
  }
  context.subscriptions.push(vscode.commands.registerCommand("neromath.open",()=>create()));
  context.subscriptions.push(vscode.commands.registerCommand("neromath.openWorksheet",async uri=>{
    const chosen=uri instanceof vscode.Uri?uri:await openFileDialog();
    if(chosen)return create(chosen);
  }));
}

module.exports={activate};
