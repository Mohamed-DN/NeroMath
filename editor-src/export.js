import {graphRaster,graphCaption} from "./graph.js";
/** Worksheet output. The Markdown path uses the document model; PDF uses an
 * allowlisted MathML tree rendered from the current MathLive node views. */

function markedText(node) {
  let text = node.text || "";
  for (const mark of node.marks) {
    switch (mark.type.name) {
      case "strong": text = "**" + text + "**"; break;
      case "em": text = "*" + text + "*"; break;
      case "underline": text = "<u>" + text + "</u>"; break;
      case "code": text = "`" + text + "`"; break;
    }
  }
  return text;
}

function mathMarkdown(node, incompleteError, block = false) {
  const latex = node.attrs.latex;
  if (latex.includes("\\placeholder") || latex.includes("#?")) {
    throw new Error(incompleteError);
  }
  if (!latex.trim()) return "";
  return block ? "$$\n" + latex + "\n$$" : "$" + latex + "$";
}

function inlineText(node, incompleteError) {
  let result = "";
  node.forEach(child => {
    if (child.isText) result += markedText(child);
    else if (child.type.name === "math_inline") result += mathMarkdown(child, incompleteError);
    else if (child.type.name === "hard_break") result += "  \n";
  });
  return result;
}

function childrenOf(node) {
  const children = [];
  node.forEach(child => children.push(child));
  return children;
}

function escapeHtml(text){
  return String(text).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}
function markdownTable(node,incompleteError){
  const blocks=childrenOf(node).map(row=>"<tr>"+childrenOf(row).map(cell=>{
    const tag=cell.type.name==="table_header"?"th":"td";
    const attrs=(cell.attrs.colspan>1?' colspan="'+cell.attrs.colspan+'"':"")+(cell.attrs.rowspan>1?' rowspan="'+cell.attrs.rowspan+'"':"");
    const content=childrenOf(cell).map(block=>escapeHtml(markdownNode(block,incompleteError)).replace(/\n/g,"<br>")).join("<br>");
    return "<"+tag+attrs+">"+content+"</"+tag+">";
  }).join("")+"</tr>");
  return "<table><tbody>\n"+blocks.join("\n")+"\n</tbody></table>";
}
function markdownNode(node, incompleteError) {
  const name = node.type.name;
  switch (name) {
    case "table": return markdownTable(node,incompleteError);
    case "graph": return '<img src="'+graphRaster(node.attrs)+'" alt="Function graph" width="800" height="480">'+"\n\n"+graphCaption(node.attrs).replace(/[<>]/g,c=>c==="<"?"&lt;":"&gt;");
    case "image": return '<img src="'+node.attrs.src+'" alt="'+escapeHtml(node.attrs.alt)+'" width="'+node.attrs.width+'" height="'+node.attrs.height+'">';
    case "heading": return "#".repeat(node.attrs.level) + " " + inlineText(node, incompleteError);
    case "paragraph": return inlineText(node, incompleteError);
    case "math_block": return mathMarkdown(node, incompleteError, true);
    case "horizontal_rule": return "---";
    case "code_block": return "~~~\n" + node.textContent + "\n~~~";
    case "blockquote":
      return childrenOf(node).map(child => markdownNode(child, incompleteError))
        .join("\n").split("\n").map(line => "> " + line).join("\n");
    case "bullet_list":
    case "ordered_list":
      return childrenOf(node).map((item, index) => {
        const prefix = name === "ordered_list" ? (node.attrs.order + index) + ". " : "- ";
        return prefix + childrenOf(item).map(child => markdownNode(child, incompleteError))
          .join("\n").replace(/\n/g, "\n  ");
      }).join("\n");
    default: return node.textContent;
  }
}

export function serializeMarkdown(doc, incompleteError) {
  const blocks = [];
  doc.forEach(node => {
    const value = markdownNode(node, incompleteError);
    if (value !== "" || node.type.name === "paragraph") blocks.push(value);
  });
  return blocks.join("\n\n") + "\n";
}

const mathNamespace = "http://www.w3.org/1998/Math/MathML";
const mathTags = new Set([
  "math","mrow","mi","mn","mo","mtext","mspace","mfrac","msqrt","mroot","msup","msub",
  "msubsup","mover","munder","munderover","mtable","mtr","mtd","mfenced","menclose",
  "mstyle","mpadded","mphantom","mmultiscripts","mprescripts","none","semantics","merror"
]);
const mathAttributes = new Set([
  "mathvariant","stretchy","accent","accentunder","mathsize","columnalign","rowalign",
  "displaystyle","scriptlevel","linethickness","fence","separator","form","lspace","rspace",
  "notation","align","columnspacing","rowspacing","width","height","depth","movablelimits"
]);

function cleanMath(node) {
  if (node.nodeType === 3) return document.createTextNode(node.nodeValue);
  if (node.nodeType !== 1 || !mathTags.has(node.localName)) return null;
  const result = document.createElementNS(mathNamespace, node.localName);
  for (const attr of node.attributes) {
    if (mathAttributes.has(attr.localName)) result.setAttribute(attr.localName, attr.value);
  }
  for (const child of node.childNodes) {
    const safeChild = cleanMath(child);
    if (safeChild) result.append(safeChild);
  }
  return result;
}

function staticMath(node, viewDom) {
  const inline = node.type.name === "math_inline";
  const result = document.createElement(inline ? "span" : "div");
  result.className = "static-math " + (inline ? "static-inline" : "static-block");
  try {
    const field = viewDom.querySelector('[data-mathid="' + CSS.escape(node.attrs.id) + '"] math-field');
    if (!field) throw new Error("Missing math field");
    let source = field.getValue("math-ml");
    if (!source.trim().startsWith("<math")) source = '<math xmlns="' + mathNamespace + '">' + source + '</math>';
    const parsed = new DOMParser().parseFromString(source, "application/xml");
    const math = cleanMath(parsed.documentElement);
    if (!math || math.localName !== "math") throw new Error("Invalid MathML");
    math.setAttribute("display", inline ? "inline" : "block");
    result.append(math);
  } catch {
    // Preserve the formula content rather than silently printing a blank.
    result.textContent = node.attrs.latex;
  }
  return result;
}

function printNode(node, viewDom) {
  if (node.isText) {
    let result = document.createTextNode(node.text);
    for (const mark of node.marks) {
      const holder = document.createElement({strong:"strong",em:"em",underline:"u",code:"code"}[mark.type.name] || "span");
      holder.append(result);
      result = holder;
    }
    return result;
  }
  if (node.type.name.startsWith("math_")) return staticMath(node, viewDom);
  if(node.type.name==="graph"){
    const container=document.createElement("div");container.className="worksheet-graph";
    const img=document.createElement("img");img.src=graphRaster(node.attrs);img.alt=graphCaption(node.attrs);img.width=800;img.height=480;
    const label=document.createElement("p");label.className="graph-caption";label.textContent=graphCaption(node.attrs);container.append(img,label);return container;
  }
  if(node.type.name==="image"){
    const img=document.createElement("img");
    for(const key of ["src","alt","width","height"])img.setAttribute(key,node.attrs[key]);
    return img;
  }
  if(node.type.name==="table"){
    const table=document.createElement("table"),body=document.createElement("tbody");
    node.forEach(row=>body.append(printNode(row,viewDom)));table.append(body);return table;
  }
  const tags = {table_row:"tr",table_header:"th",table_cell:"td",paragraph:"p",heading:"h"+node.attrs.level,horizontal_rule:"hr",hard_break:"br",
    ordered_list:"ol",bullet_list:"ul",list_item:"li",blockquote:"blockquote",code_block:"pre",doc:"div"};
  const result = document.createElement(tags[node.type.name] || "div");
  if (node.type.name === "ordered_list") result.start = node.attrs.order;
  if(["table_cell","table_header"].includes(node.type.name)){result.colSpan=node.attrs.colspan;result.rowSpan=node.attrs.rowspan;}
  node.forEach(child => result.append(printNode(child, viewDom)));
  if (node.type.name === "paragraph" && !node.childCount) result.append(document.createElement("br"));
  return result;
}

export function renderPrintDocument(view, destination) {
  destination.replaceChildren(printNode(view.state.doc, view.dom));
}
