"use strict";
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==null&&text!==undefined)x.textContent=text;if(cls)x.className=cls;return x;};
const button=(label, action)=>{const b=el("button",label);b.type="button";b.addEventListener("click",action);return b;};
const opt=(label,value)=>{const o=el("option",label);o.value=value;return o;};
const fields=[["model","Model"],["route","Route"],["resolution","Resolution"],["shape","Shape"],["status","Status"]];
const fieldsBlind=new Set(["model","route","status"]);
const perPage=24;
let rows=[],visible=[],byId=new Map(),state={active:null,compare:null,page:0,blind:false,reveal:false,zoom:false},loadOk=false;
const picks=new Map();
const params=new URLSearchParams(location.search);
state.blind=params.get("blind")==="1";
$("art-only").checked=params.get("all")!=="1";
const S=(x,f="Not supplied")=>typeof x==="string"&&x.trim()?x:(typeof x==="number"&&Number.isFinite(x)?String(x):f);
const dim=(x)=>Number.isSafeInteger(x)&&x>0&&x<=16384?x:null;
const metric=(x)=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<=5?x:null;
function safeUrl(value){
 if(typeof value!=="string"||!value.trim())return null;
 try{
  const u=new URL(value,location.href);
  return /^https?:$/.test(u.protocol)&&!u.username&&!u.password?u.href:null;
 }catch{return null;}
}
function image(url,alt,thumb=false){
 let src=safeUrl(url);
 if(!src)return null;
 const img=el("img");img.src=src;img.alt=alt;img.decoding="async";if(thumb)img.loading="lazy";
 img.addEventListener("error",()=>{if(thumb) img.remove();else img.replaceWith(el("p","Artwork could not be loaded.","placeholder"));},{once:true});
 return img;
}
function normalize(d){
 if(d?.schema_version!==1||!Array.isArray(d.entries))throw Error("Unsupported catalogue format");
 const ids=new Set();
 return d.entries.map((entry,i)=>{
  if(!entry||typeof entry.id!=="string"||!entry.id.trim()||ids.has(entry.id))throw Error("Missing or duplicate drawing ID");
  ids.add(entry.id);
  const e={id:entry.id,blind_id:"Study "+String(i+1).padStart(3,"0"),title:S(entry.title,entry.id),model:S(entry.model),route:S(entry.route),shape:S(entry.shape),status:S(entry.status),native_status:S(entry.native_status,"Unverified"), score:metric(entry.score),scores:Object.create(null),pair_id:S(entry.pair_id,""),artwork:safeUrl(entry.artwork),thumbnail:safeUrl(entry.thumbnail),prompt:S(entry.prompt,""),notes:S(entry.notes,""),width:dim(entry.width),height:dim(entry.height),evidence:[],frames:[]};
  e.resolution=Array.isArray(entry.resolution)&&entry.resolution.every(dim)&&entry.resolution.length===2?entry.resolution.join(" × "):S(entry.resolution,e.width&&e.height?e.width+" × "+e.height:"Not supplied");
  for(const k of ["layout","geometry","originality","coherence"])e.scores[k]=metric(entry.scores?.[k]);
  for(const item of Array.isArray(entry.evidence)?entry.evidence:[])if(safeUrl(item?.url))e.evidence.push({label:S(item.label,"Open evidence"),url:safeUrl(item.url)});
  for(const item of Array.isArray(entry.frames)?entry.frames:[])if(safeUrl(item?.url))e.frames.push({label:S(item.label,"Published checkpoint"),url:safeUrl(item.url)});
  return e;
 });
}
function syncURL(){
 const p=new URLSearchParams();
 if(state.active&&!state.blind)p.set("drawing",state.active);
 if(state.compare&&!state.blind)p.set("compare",state.compare);
 if(state.blind)p.set("blind","1");
 if(!$("art-only").checked)p.set("all","1");
 history.replaceState(null,"",location.pathname+(p.size?"?"+p:"")+location.hash);
}
function pick(id){if(!visible.some(r=>r.id===id))return;state.active=id;state.reveal=false;state.page=Math.floor(visible.findIndex(r=>r.id===id)/perPage);if(state.compare===id)state.compare=null;render();syncURL();}
function adjacent(delta){const i=visible.findIndex(r=>r.id===state.active);if(visible[i+delta])pick(visible[i+delta].id);}
function applyFilters(resetPage=true){
 const q=$("search").value.trim().toLowerCase().split(/\s+/).filter(Boolean);
 visible=rows.filter(r=>{
  const hay=(state.blind?[r.blind_id,r.shape,r.resolution]:[r.id,r.title,r.model,r.route,r.resolution,r.shape,r.status]).join(" ").toLowerCase();
  return (!$('art-only').checked||Boolean(r.artwork))&&q.every(word=>hay.includes(word))&&fields.every(([k])=>(state.blind&&fieldsBlind.has(k))||!picks.get(k).value||picks.get(k).value===r[k]);
 });
 if(!visible.some(r=>r.id===state.active)){state.active=visible[0]?.id??null;state.reveal=false;}
 if(!visible.some(r=>r.id===state.compare)||state.active===state.compare)state.compare=null;
 state.page=resetPage?Math.floor(Math.max(0,visible.findIndex(r=>r.id===state.active))/perPage):Math.min(state.page,Math.max(0,Math.ceil(visible.length/perPage)-1));
 render();syncURL();
}
function lookup(r){return state.blind?r.blind_id:r.title;}
function details(r){
 const section=el("section",null,"record-notes");
 const stats=el("div",null,"stats");
 for(const [name,value] of [["Native",r.native_status],["Visual score",r.score===null?"Not scored":r.score+" / 5"],["Model",r.model],["Route",r.route],["Status",r.status],...Object.entries(r.scores).filter(([,x])=>x!==null).map(([k,x])=>[k[0].toUpperCase()+k.slice(1),x+" / 5"])]){
  const li=el("div");li.append(el("strong",name+": "),el("span",value,name==="Native"?"status":null));stats.append(li);
 }
 section.append(stats);
 if(r.prompt){const d=el("details");d.append(el("summary","Prompt"),el("p",r.prompt,"wrap"));section.append(d);}
 if(r.notes)section.append(el("p",r.notes,"wrap"));
 if(r.evidence.length){const list=el("ul",null,"evidence");for(const x of r.evidence){const li=el("li"),a=el("a",x.label);a.href=x.url;li.append(a);list.append(li);}section.append(el("p","Evidence","eyebrow"),list);}
 return section;
}
function plate(r,letter){
 const p=el("article",null,"plate");p.append(el("h3",(letter?letter+" · ":"")+lookup(r)),el("p",r.resolution+" · "+r.shape,"quiet"));
 const paper=el("div",null,"paper"+(state.zoom?" zoomed":""));
 if(state.zoom){paper.tabIndex=0;paper.setAttribute("aria-label","Scrollable native-scale art");}
 function show(url,title){
  const img=image(url,title);
  if(img){if(state.zoom)img.classList.add("native");paper.replaceChildren(img);}
  else paper.replaceChildren(el("p","No artwork published for this entry.","placeholder"));
 }
 show(r.artwork,lookup(r)+" artwork");p.append(paper);
 if(r.frames.length&&(!state.blind||state.reveal)){
  const wrap=el("label",null,"frame-control"), range=el("input"), label=el("span","Final artwork");
  range.type="range";range.min=0;range.max=r.frames.length;range.value=range.max;
  wrap.append("Replay checkpoints",range,label);
  const draw=()=>{const i=Number(range.value),f=r.frames[i];label.textContent=f?f.label:"Final artwork";show(f?f.url:r.artwork,lookup(r)+" — "+label.textContent);};
  range.addEventListener("input",draw);p.append(wrap);
 }
 if(!state.blind||state.reveal)p.append(details(r));
 return p;
}
function render(){
 const i=visible.findIndex(r=>r.id===state.active);
 $("prev").disabled=i<=0;$("next").disabled=i<0||i>=visible.length-1;
 $("count").textContent=visible.length+" / "+rows.length;
 const pages=Math.max(1,Math.ceil(visible.length/perPage));
 $("pageBack").disabled=state.page===0;$("pageNext").disabled=state.page>=pages-1;
 $("pageNumber").textContent=visible.length?(state.page+1)+" / "+pages:"";
 const list=$("list");list.replaceChildren();
 for(const r of visible.slice(state.page*perPage,(state.page+1)*perPage)){
  const li=el("li"), b=button("",()=>pick(r.id));b.setAttribute("aria-current",String(r.id===state.active));
  const im=image(r.thumbnail,"",true);
  const label=el("span",lookup(r));label.append(el("small",state.blind?r.resolution:r.resolution+" · "+r.status));if(im)b.append(im);b.append(label);li.append(b);list.append(li);
 }
 const viewer=$("viewer");
 viewer.replaceChildren();
 const r=byId.get(state.active), second=byId.get(state.compare);
 if(!r){viewer.append(el("p",loadOk?(rows.length?"No drawings match these filters.":"No reviewed catalogue entries published yet."):"Catalogue unavailable.","empty"));return;}
 const controls=el("div",null,"buttons");
 const zoom=button(state.zoom?"Fit to frame":"Native pixel scale",()=>{state.zoom=!state.zoom;render();$("zoom").focus();});zoom.id="zoom";controls.append(zoom);
 const compar=el("label","Compare to ");const choose=el("select");choose.id="choose-compare";choose.append(opt("—", ""));
 for(const other of visible)if(other.id!==r.id)choose.append(opt(lookup(other),other.id));
 choose.value=state.compare??"";choose.addEventListener("change",()=>{state.compare=choose.value||null;state.reveal=false;render();syncURL();$("choose-compare")?.focus();});
 compar.append(choose);controls.append(compar);
 const paired=!state.blind&&r.pair_id&&visible.find(o=>o.id!==r.id&&o.pair_id===r.pair_id);
 if(paired)controls.append(button("Open matched pair",()=>{state.compare=paired.id;render();syncURL();$("choose-compare")?.focus();}));
 if(state.blind){const b=button(state.reveal?"Hide metadata":"Reveal metadata",()=>{state.reveal=!state.reveal;render();$("reveal").focus();});b.id="reveal";b.setAttribute("aria-pressed",String(state.reveal));controls.append(b);}
 const grid=el("div",null,"plates"+(second?" compare":""));grid.append(plate(r,second?"A":""));if(second)grid.append(plate(second,"B"));
 viewer.append(controls,el("p",second&&r.pair_id&&r.pair_id===second.pair_id&&!state.blind?"Matched comparison":" ","quiet"),grid);
}
function buildFacets(){
 for(const [k,label] of fields){
  const container=el("label",label), select=el("select");
  select.append(opt("All",""));const values=[...new Set(rows.map(r=>r[k]))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
  for(const v of values)select.append(opt(v,v));
  container.append(select);$("facets").append(container);picks.set(k,select);
  container.hidden=state.blind&&fieldsBlind.has(k);select.addEventListener("change",()=>applyFilters());
 }
}
$("search").addEventListener("input",()=>applyFilters());
$("art-only").addEventListener("change",()=>applyFilters());
$("reset").addEventListener("click",()=>{$("search").value="";$("art-only").checked=true;for(const s of picks.values())s.value="";applyFilters();});
$("blind").addEventListener("click",()=>{
 state.blind=!state.blind;state.reveal=false;
 if(state.blind)$("search").value="";
 for(const [k,s] of picks)s.parentElement.hidden=state.blind&&fieldsBlind.has(k);
 $("blind").setAttribute("aria-pressed",String(state.blind));hint();applyFilters();
});
$("prev").addEventListener("click",()=>adjacent(-1));$("next").addEventListener("click",()=>adjacent(1));
$("pageBack").addEventListener("click",()=>{state.page--;render();});$("pageNext").addEventListener("click",()=>{state.page++;render();});
document.addEventListener("keydown",e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||e.defaultPrevented||e.target.closest?.("button,input,select,textarea,a,[contenteditable]"))return;
 if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();adjacent(e.key==="ArrowLeft"?-1:1);}
});
function hint(){
 $("hint").textContent=state.blind?"Model, score and verdict hidden until you reveal. Blind mode is visual only; the public manifest remains accessible.":"Use the arrow keys outside interactive controls to move through filtered drawings.";
}
async function load(){
 try{
  const response=await fetch("catalogue.json",{cache:"no-cache"});
  if(!response.ok)throw Error("HTTP "+response.status);
  const data=await response.json();rows=normalize(data);byId=new Map(rows.map(x=>[x.id,x]));visible=rows;
  state.active=params.get("drawing")||rows[0]?.id||null;state.compare=params.get("compare");
  if((params.get("drawing")&&rows.some(r=>r.id===state.active&&!r.artwork))||(state.compare&&rows.some(r=>r.id===state.compare&&!r.artwork)))$("art-only").checked=false;
  $("total").textContent=rows.length;$("verified").textContent=rows.filter(x=>/^(pass|passed|verified_native|native[- ]pass)$/i.test(x.native_status)).length;$("scored").textContent=rows.filter(x=>x.score!==null||Object.values(x.scores).some(v=>v!==null)).length;
  $("catalogueStatus").textContent=(typeof data.trial==="string"?data.trial+" · ":"")+(typeof data.updated_at==="string"?"Catalogue updated "+data.updated_at:"Catalogue awaiting reviewed data.");
  buildFacets();loadOk=true;$("blind").setAttribute("aria-pressed",String(state.blind));hint();applyFilters();
 }catch(err){$("catalogueStatus").textContent="Could not load catalogue: "+err.message;render();}
}
load();

