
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
let library = [], lastTrigger;
const grid = queryEl("grid"), dialog = queryEl("detail");
const fields = ["query","kind","geometry","review"];
const route = new URL("./",location.href);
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
  queryEl("result-count").textContent=shown.length+" of "+library.length+" previews";
  const cards = document.createDocumentFragment();
  if (!shown.length) cards.append(create("p","Nothing matches these filters."));
  for (const row of shown) {
    const card=create("button",undefined,"card");
    card.type="button";
    card.setAttribute("aria-label","Inspect "+row.subject+", "+row.variant+", "+row.id);
    const well=create("span",undefined,"well");
    const img=image(row,""); img.loading="lazy";
    const scale=Math.max(1,Math.floor(112/Math.max(row.width,row.height)));
    img.style.width=row.width*scale+"px";
    well.append(img);
    const flags=create("span",undefined,"flags");
    flags.append(tag(row.geometry),tag(row.review.status));
    card.append(well,create("strong",row.subject),create("small",names[row.kind]+" · "+row.width+"×"+row.height+" · "+row.variant),flags);
    card.addEventListener("click",()=>open(row,card));
    cards.append(card);
  }
  grid.replaceChildren(cards);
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
  const note=create("p",row.review.note || "No visual note yet. A geometry pass is not a recommendation.","review-note");
  const dl=create("dl");
  const values=[
    ["Size",row.width+" × "+row.height+" pixels"],
    ["Material coverage",(row.coverage*100).toFixed(1)+"% ("+row.filled+" cells)"],
    ["Geometry",names[row.geometry]],
    [row.kind==="tile"?"Opposite edges":"Blank border",row.kind==="tile" ?
       row.opposite_edge_mismatches+" mismatches · "+(row.full_coverage?"fully filled":"has holes") :
       "Minimum "+row.blank_margin+" px"],
    ["Visual review",names[row.review.status]], ["Material IDs",row.material_ids.join(", ")]
  ];
  for (const [k,v] of values) dl.append(create("dt",k),create("dd",v));
  const download=create("a","Open original PNG");
  download.href=pathFor(row); download.target="_blank"; download.rel="noopener";
  content.replaceChildren(art,note,dl,download);
  dialog.showModal();
}
dialog.addEventListener("close",()=>lastTrigger?.focus());
for (const field of fields) queryEl(field).addEventListener(field==="query"?"input":"change",draw);
queryEl("reset").addEventListener("click",()=>{for (const field of fields) queryEl(field).value="";draw();queryEl("query").focus();});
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
    draw();
  })
  .catch(()=>{queryEl("summary").textContent="The snapshot could not be loaded. Try refreshing this page.";});
