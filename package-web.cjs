"use strict";
const fs=require("node:fs"), path=require("node:path"), crypto=require("node:crypto");
const root=__dirname, assets=path.join(root,"assets");
const read=name=>fs.readFileSync(path.join(assets,name),"utf8");
const literalScript=source=>source.replace(/\r\n?/g,"\n").replace(/<\/script/gi,"<\\/script");
const literalStyle=source=>source.replace(/<\/style/gi,"<\\/style");
const inlineScript=source=>"<script>"+literalScript(source)+"</script>";
const hashes=[];
function script(source){
  hashes.push("'sha256-"+crypto.createHash("sha256").update(literalScript(source)).digest("base64")+"'");
  return inlineScript(source);
}
const fontCss=read("mathlive/mathlive-fonts.css").replace(/url\(fonts\/([\w.-]+\.woff2)\)/g,
  (_,file)=>"url(data:font/woff2;base64,"+fs.readFileSync(path.join(assets,"mathlive","fonts",file)).toString("base64")+")");
if(/url\((?!data:)/i.test(fontCss))throw new Error("Unembedded font resource");
// MathLive 0.112.1 normally infers its script URL; inline scripts have no src.
const mathliveSource=read("mathlive/mathlive.min.js");
if(!mathliveSource.includes("rp.src)||ub()"))throw new Error("Review MathLive inline URL adapter");
const mathlive=mathliveSource.replace("rp.src)||ub()","rp.src)||globalThis.location.href");
const html=read("index.html")
  .replace(/<meta http-equiv="Content-Security-Policy"[^>]+>/i,"<!-- WEB_CSP -->")
  .replace(/<link rel="stylesheet" href="style\.css">/i,"<style>"+literalStyle(read("style.css")+"\n"+fontCss)+"</style>")
  .replace(/\s*<script defer src="mathlive\/mathlive\.min\.js"><\/script>/i,"")
  .replace(/\s*<script defer src="editor\.bundle\.js"><\/script>/i,"")
  .replace(/<\/body>/i,()=>[
    script(mathlive),
    script("const MF=window.MathLive?.MathfieldElement||customElements.get('math-field');if(MF){MF.fontsDirectory=null;MF.soundsDirectory=null;MF.keypressSound=null;MF.plonkSound=null;MF.keypressVibration=false;MF.openUrl=()=>{};}"),
    script(read("web-adapter.js")),
    script(read("editor.bundle.js")),
    "</body>"
  ].join("\n"));
const csp="default-src 'none'; script-src "+hashes.join(" ")+"; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; media-src 'none'; connect-src 'none'; object-src 'none'; frame-src 'none'; worker-src 'none'; base-uri 'none'; form-action 'none'";
const version=fs.existsSync(path.join(root,"RELEASE_LABEL"))?fs.readFileSync(path.join(root,"RELEASE_LABEL"),"utf8").trim():fs.readFileSync(path.join(root,"blood","package.blood"),"utf8").match(/version:\s*"([\d.]+)"/)?.[1];
if(!version || !/^\d+\.\d+\.\d+(?:-rc\.\d+)?$/.test(version) || hashes.length!==4 || !html.includes("<!-- WEB_CSP -->"))throw new Error("Packaging inputs changed");
const output=path.resolve(process.argv[2]||path.join(root,"dist-web","NeroMath-web-"+version+".html"));
fs.mkdirSync(path.dirname(output),{recursive:true});
const result=html.replace("<!-- WEB_CSP -->",'<meta http-equiv="Content-Security-Policy" content="'+csp+'">');
const notices = ["LICENSE","NOTICE.md","THIRD_PARTY.md","assets/mathlive/LICENSE.txt",...fs.readdirSync(path.join(root,"licenses")).map(name=>"licenses/"+name)]
  .map(name=>"=== "+name+" ===\n"+fs.readFileSync(path.join(root,name),"utf8")).join("\n\n");
fs.writeFileSync(output,result+"\n<!-- Distribution licenses\n"+notices.replace(/--/g,"- -")+"\n-->\n");
console.log(output+" ("+fs.statSync(output).size+" bytes)");




