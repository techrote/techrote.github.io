
"use strict";
const queryEl = id => document.getElementById(id);
const create = (tag,text,cls) => {
  const out = document.createElement(tag);
  if (text !== undefined) out.textContent = text;
  if (cls) out.className = cls;
  return out;
};
const names = { stamp:"Stamp", brush:"Brush", tile:"Tile", pass:"Geometry pass",
  flagged:"Geometry flagged", recommended:"Recommended", caution:"Use with care",
  hold:"Hold", unreviewed:"Unreviewed" };
const idPattern = /^asset-\d{3}$/;
let library = [], lastTrigger, page = 1, pageSize = 96, capturesChecked = false;
let engineCaptures = new Map(), libraryLoaded = false;
const grid = queryEl("grid"), dialog = queryEl("detail");
const fields = ["query","kind","geometry","review"];
const route = new URL("./",location.href);
const acacRoute = new URL("../",route);
function installEngineCaptures(bundle) {
  const valid = new Map();
  if (bundle?.schema_version === 1 && bundle.entries && typeof bundle.entries === "object" && !Array.isArray(bundle.entries)) {
    for (const [id, row] of Object.entries(bundle.entries)) {
      if (!idPattern.test(id) || row?.mode!=="workbench_graphical" || typeof row.href!=="string" ||
          !/^engine\/[0-9a-f]{64}\/[0-9a-f]{64}\.png$/.test(row.href) ||
          row.href.slice(-68,-4)!==row.png_sha256) continue;
      const url=new URL(row.href,acacRoute);
      if(url.origin!==route.origin || url.pathname!==acacRoute.pathname+row.href) continue;
      valid.set(id,{url:url.href});
    }
  }
  engineCaptures=valid;
  capturesChecked=true;
}
function updateEngineControls(shown) {
  const toggle=queryEl("engine-preview");
  toggle.disabled=!library.some(row=>engineCaptures.has(row.id));
  if(toggle.disabled)toggle.checked=false;
  if(!capturesChecked)return;
  const total=shown.filter(row=>engineCaptures.has(row.id)).length;
  queryEl("engine-note").textContent=toggle.disabled?
    "No verified Engine captures in this snapshot. Showing source previews.":
    total+" of "+shown.length+" matching previews have verified captures. Uncaptured assets show source.";
}
function engineImage(row,label,capture) {
  const e=create("img");
  e.src=capture.url;
  e.alt=label;
  e.decoding="async";
  return e;
}

function pathFor(row) {
  if (!idPattern.test(row.id) || row.art !== "media/"+row.id+".png")
    throw Error("Invalid local render path");
  const url = new URL(row.art,route);
  if (url.origin!==route.origin || !url.pathname.startsWith(route.pathname+"media/"))
    throw Error("Render path escapes gallery");
  return url.href;
}
function image(row, a) {
  const e=create("img");
  e.src=pathFor(row);
  e.alt=a;
  e.width=row.width; e.height=row.height;
  e.decoding="async";
  return e;
}
function tag(code) {
  return create("span",names[code],"tag "+code);
}
function passes(row, settings) {
  if (settings.kind && row.kind!==settings.kind) return false;
  if (settings.geometry && row.geometry!==settings.geometry) return false;
  if (settings.review) {
    if (settings.review==="reviewed" ? row.review.status==="unreviewed" : row.review.status!==settings.review) return false;
  }
  const context=[row.id,row.kind,row.subject,row.variant,row.category,row.review.note].join(" ").toLowerCase();
  return settings.query.trim().toLowerCase().split(/\s+/).every(part=>context.includes(part));
}
function draw() {
  const set=Object.fromEntries(fields.map(key=>[key,queryEl(key).value]));
  const shown=library.filter(row=>passes(row,set));
  updateEngineControls(shown);
  const chooseEngine=queryEl("engine-preview").checked;
  const limit=pageSize==="all"?Math.max(1,shown.length):pageSize;
  const pageCount=Math.max(1,Math.ceil(shown.length/limit));
  page=Math.min(pageCount,Math.max(1,page));
  const start=(page-1)*limit, end=Math.min(start+limit,shown.length);
  queryEl("result-count").textContent=shown.length?
    (start+1)+"–"+end+" of "+shown.length+" matching previews ("+library.length+" total)":
    "0 of "+library.length+" previews match";
  queryEl("page-number").textContent=pageCount>1?"Page "+page+" of "+pageCount:"";
  queryEl("pagination").hidden=pageCount<2;
  queryEl("pagination-bottom").hidden=pageCount<2;
  for(const suffix of ["","-bottom"]){
    queryEl("page-prev"+suffix).disabled=page===1;
    queryEl("page-next"+suffix).disabled=page===pageCount;
  }
  const cards = document.createDocumentFragment();
  if (!shown.length) cards.append(create("p","Nothing matches these filters.","empty-results"));
  for (const row of shown.slice(start,end)) {
    const card=create("button",undefined,"card");
    card.type="button";
    card.setAttribute("aria-label","Inspect "+row.subject+", "+names[row.kind]+", "+row.variant+", "+row.id);
    card.title=row.subject+" · "+names[row.kind]+" · "+row.width+"×"+row.height+" · "+names[row.review.status];
    const well=create("span",undefined,"well");
    const capture=chooseEngine?engineCaptures.get(row.id):null;
    const view=chooseEngine?create("span",capture?"Engine":"Source","capture-tag"):null;
    const img=capture?engineImage(row,"",capture):image(row,"");
    img.loading="lazy";
    const label=card.getAttribute("aria-label");
    card.setAttribute("aria-label",label+(capture?", verified Engine preview":", source preview"));
    if (capture) img.addEventListener("error",()=>{
      img.src=pathFor(row);
      view.textContent="Source";
      card.setAttribute("aria-label",label+", source preview; Engine image unavailable");
    },{once:true});
    well.append(img);
    if(view)well.append(view);
    const meta=create("span",undefined,"card-meta");
    meta.setAttribute("aria-hidden","true");
    meta.append(create("strong",row.subject),create("small",names[row.kind]+" · "+row.width+"×"+row.height+" · "+row.variant));
    const flags=create("span",undefined,"flags");
    flags.append(tag(row.geometry),tag(row.review.status));
    meta.append(flags);
    card.append(well,meta);
    card.addEventListener("click",()=>open(row,card));
    cards.append(card);
  }
  grid.classList.toggle("with-captions",queryEl("captions").checked);
  grid.replaceChildren(cards);
}
function go(delta,fromBottom=false){
  page+=delta;
  draw();
  if(fromBottom){
    queryEl("result-count").scrollIntoView({block:"center"});
    focusFirst();
  }
}
function focusFirst(){
  grid.querySelector(".card")?.focus({preventScroll:true});
}
function onPageSizeChange(){
  const previousStart=(page-1)*(pageSize==="all"?1:pageSize);
  const choice=queryEl("page-size").value;
  if(!["48","96","192","384","all"].includes(choice))return;
  pageSize=choice==="all"?choice:Number(choice);
  page=pageSize==="all"?1:Math.floor(previousStart/pageSize)+1;
  draw();
}
function moveInsideGrid(e){
  const key=e.key;
  if(!["ArrowDown","ArrowUp","ArrowLeft","ArrowRight","Home","End"].includes(key)||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
  const card=e.target.closest(".card");
  if(!card)return;
  const items=[...grid.querySelectorAll(".card")], index=items.indexOf(card);
  const cols=getComputedStyle(grid).gridTemplateColumns.trim().split(/ +/).length;
  const next=({ArrowDown:index+cols,ArrowUp:index-cols,ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:items.length-1})[key];
  if(next<0||next>=items.length)return;
  e.preventDefault();
  items[next].focus();
}
function open(row, trigger) {
  lastTrigger=trigger;
  queryEl("detail-id").textContent=row.id+" / "+names[row.kind]+" / "+row.variant;
  queryEl("detail-title").textContent=row.subject;
  const content=queryEl("detail-content"), art=create("div",undefined,"detail-art "+(row.kind==="tile"?"":"one"));
  const sheet=create("figure"), single=create("div",undefined,"single"), original=image(row,row.subject);
  original.style.width=row.width*Math.max(1,Math.min(4,Math.floor(220/Math.max(row.width,row.height))))+"px";
  single.append(original); sheet.append(single,create("figcaption","Single preview")); art.append(sheet);
  if (row.kind==="tile") {
    const tile=create("figure"), repeated=create("div",undefined,"repeat");
    repeated.setAttribute("role","img");
    repeated.setAttribute("aria-label","Three by three repeat of "+row.subject);
    for (let i=0;i<9;i++) {
      const part=image(row,"");
      part.setAttribute("aria-hidden","true");
      repeated.append(part);
    }
    tile.append(repeated,create("figcaption","3×3 repeat · inspect where the edges meet")); art.append(tile);
  }
  const capture=engineCaptures.get(row.id);
  let enginePanel;
  if (capture) {
    enginePanel=create("figure",undefined,"engine-panel");
    const preview=engineImage(row,row.subject+" in an actual CyberSand Workbench capture",capture);
    preview.addEventListener("error",()=>{
      const status=create("p","Verified Engine capture listed, but the image could not be loaded.","engine-note");
      preview.replaceWith(status);
    },{once:true});
    const openEngine=create("a","Open full Engine capture");
    openEngine.href=capture.url;openEngine.target="_blank";openEngine.rel="noopener";
    enginePanel.append(preview,create("figcaption","Verified Engine preview · rendered by CyberSand Workbench"),openEngine);
  }
  const note=create("p",row.review.note || "No visual note yet. A geometry pass is not a recommendation.","review-note");
  const dl=create("dl");
  const values=[
    ["Size",row.width+" × "+row.height+" pixels"],
    ["Material coverage",(row.coverage*100).toFixed(1)+"% ("+row.filled+" cells)"],
    ["Geometry",names[row.geometry]],
    [row.kind==="tile"?"Opposite edges":"Blank border",row.kind==="tile" ?
       row.opposite_edge_mismatches+" mismatches · "+(row.full_coverage?"fully filled":"has holes") :
       "Minimum "+row.blank_margin+" px"],
    ["Visual review",names[row.review.status]], ...(row.review.scores ? Object.entries(row.review.scores).map(([axis,value])=>["Dot: "+axis.replaceAll("_"," "),value+"/5"]) : []), ["Material IDs",row.material_ids.join(", ")]
  ];
  for (const [k,v] of values) dl.append(create("dt",k),create("dd",v));
  const download=create("a","Open original PNG");
  download.href=pathFor(row); download.target="_blank"; download.rel="noopener";
  content.replaceChildren(art,...(enginePanel?[enginePanel]:[]),note,dl,download);
  dialog.showModal();
}
dialog.addEventListener("close",()=>{
  if(lastTrigger?.isConnected)lastTrigger.focus();
  else focusFirst();
});
const filterChange=()=>{page=1;draw();};
for (const field of fields) queryEl(field).addEventListener(field==="query"?"input":"change",filterChange);
queryEl("reset").addEventListener("click",()=>{for (const field of fields) queryEl(field).value="";filterChange();queryEl("query").focus();});
queryEl("page-size").addEventListener("change",onPageSizeChange);
queryEl("captions").addEventListener("change",()=>grid.classList.toggle("with-captions",queryEl("captions").checked));
queryEl("engine-preview").addEventListener("change",draw);
fetch(new URL("engine-captures.json",acacRoute),{cache:"no-cache"})
  .then(res=>res.ok?res.json():null)
  .then(bundle=>{installEngineCaptures(bundle);if(libraryLoaded)draw();})
  .catch(()=>{installEngineCaptures(null);if(libraryLoaded)draw();});
queryEl("page-prev").addEventListener("click",()=>go(-1));
queryEl("page-next").addEventListener("click",()=>go(1));
queryEl("page-prev-bottom").addEventListener("click",()=>go(-1,true));
queryEl("page-next-bottom").addEventListener("click",()=>go(1,true));
grid.addEventListener("keydown",moveInsideGrid);
fetch("catalogue.json",{cache:"no-cache"})
  .then(res=>{if(!res.ok)throw Error("No catalogue");return res.json();})
  .then(bundle=>{
    if(bundle.schema_version!==1||!Array.isArray(bundle.entries))throw Error("Unsupported catalogue");
    const s=bundle.summary;
    library=bundle.entries;
    const ids=new Set();
    for (const row of library) {
      if(ids.has(row.id) || !names[row.kind] || !names[row.geometry] || !names[row.review?.status]) throw Error("Invalid catalogue row");
      ids.add(row.id);pathFor(row);
    }
    if(library.length!==s.shown)throw Error("Snapshot count mismatch");
    queryEl("summary").textContent=s.completed+" of "+s.planned+" attempts in this snapshot · "+s.shown+" previews · "+s.passes+
      " geometry passes · "+s.reviewed+" visual notes. "+s.unrendered+" attempts yielded no preview.";
    libraryLoaded=true;
    draw();
  })
  .catch(()=>{queryEl("summary").textContent="The snapshot could not be loaded. Try refreshing this page.";});
