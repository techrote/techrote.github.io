"use strict";
(() => {
 const $=id=>document.getElementById(id);
 const node=(tag,label,kind)=>{const n=document.createElement(tag);if(label!=null)n.textContent=label;if(kind)n.className=kind;return n;};
 const text=(x,f="")=>typeof x==="string"&&x.trim()?x:f;
 const limit=(x)=>Number.isInteger(x)&&x>0&&x<=16384?x:null;
 const scalar=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<=5?x:null;
 const labels={reviewed:"Reviewed",provisional:"Provisional",unreviewed:"Unreviewed"};
 const ins=new URL("./",location.href);
 const cmp=new Intl.Collator(undefined,{numeric:true,sensitivity:"base"});
 const filters=["model","route","stage","size","aspect","assessment","native"];
 const controlIds=["search",...filters,"sort","tile","qty","fit","preview"];
 const defaults={search:"",sort:"catalogue",tile:"164",qty:"192",fit:"fill",preview:"engine"};
 const isFacet=k=>filters.includes(k);
 let records=[], axes=[], panelState=null, assessmentLabel="Loading visual assessments…";
 let focusKey=null,page=1,currentPages=1,previewMode="engine";
 const urlPolicy=value=>{
  if(typeof value!=="string"||!value.trim())return null;
  try{
   const u=new URL(value,ins);
   return u.origin===ins.origin&&u.pathname.startsWith(ins.pathname)&&/^https?:$/.test(u.protocol)&&!u.username&&!u.password?u.href:null;
  }catch{return null;}
 };
 function dimensions(r){
  if(limit(r?.width)&&limit(r?.height))return [r.width,r.height];
  if(Array.isArray(r?.resolution)&&r.resolution.length===2&&r.resolution.every(limit))return r.resolution;
  const m=text(r?.resolution).match(/^\s*(\d+)\s*[x×]\s*(\d+)\s*$/i);
  return m&&limit(Number(m[1]))&&limit(Number(m[2]))?[Number(m[1]),Number(m[2])]:[null,null];
 }
 function official(o) {
  if(o?.schema_version!==1||o.rubric_version!=="ACAC-VISUAL-1"||!Array.isArray(o.dimensions)||!o.entries||typeof o.entries!=="object"||Array.isArray(o.entries))throw Error("Unsupported assessment format");
  const ids=new Set();
  const dim=o.dimensions.map(d=>{
   if(!d||!/^[a-z][a-z0-9_]*$/.test(d.id)||!text(d.label)||ids.has(d.id))throw Error("Invalid assessment dimension");
   ids.add(d.id);return {id:d.id,label:d.label,description:text(d.description)};
  });
  if(!dim.length)throw Error("No official dimensions");
  const out=new Map();
  for(const [id,v] of Object.entries(o.entries)){
   if(!v||!(v.status==="reviewed"||v.status==="provisional")||!Number.isSafeInteger(v.reviewer_count)||v.reviewer_count<1)continue;
   const av=scalar(v.mean);
   const sc=Object.create(null);
   if(!v.scores||typeof v.scores!=="object"||Array.isArray(v.scores))continue;
   for(const d of dim){const a=scalar(v.scores[d.id]);if(a!==null)sc[d.id]=a;}
   const absent=dim.filter(d=>!Object.hasOwn(sc,d.id)).map(d=>d.id);
   const explicitlyUnscored=Array.isArray(v.unscored_axes)&&v.unscored_axes.length===1&&v.unscored_axes[0]==="prompt_fit";
   if(av===null||(absent.length!==0&&!(absent.length===1&&absent[0]==="prompt_fit"&&explicitlyUnscored)))continue;
   const measured=Object.values(sc);
   const expected=measured.reduce((a,b)=>a+b,0)/measured.length;
   // Mean may be rounded at publication but cannot contradict its source scores.
   if(Math.abs(expected-av)>0.051)continue;
   out.set(id,{status:v.status,mean:av,scores:sc,reviewers:v.reviewer_count,note:text(v.note)});
  }
  return [dim,out];
 }
 function generation(o){
  const result=new Map();
  if(o?.schema_version!==1||!o.entries||typeof o.entries!=="object"||Array.isArray(o.entries))return result;
  const whole=v=>Number.isSafeInteger(v)&&v>=0?v:null;
  for(const [id,r] of Object.entries(o.entries)){
   if(!r||typeof r!=="object"||Array.isArray(r))continue;
   result.set(id,{attempt:whole(r.attempt)>0?r.attempt:null,input:whole(r.input_tokens),output:whole(r.output_tokens),wall:typeof r.wall_ms==="number"&&Number.isFinite(r.wall_ms)&&r.wall_ms>=0?r.wall_ms:null});
  }
  return result;
 }
 function captures(o){
  const out=new Map();if(o?.schema_version!==1||!o.entries)return out;
  for(const [id,r] of Object.entries(o.entries)){
   if(r?.mode!=="workbench_graphical"||!/^engine\/[a-f0-9]{64}\/[a-f0-9]{64}\.png$/.test(r.href)||!r.href.endsWith("/"+r.png_sha256+".png"))continue;
   const path=urlPolicy(r.href);if(path)out.set(id,{path,recipe:r.recipe});
  }
  return out;
 }
 function fromCatalogue(d,review,telemetry,engine){
  if(d?.schema_version!==1||!Array.isArray(d.entries))throw Error("Unsupported catalogue format");
  const seen=new Set(),result=[];
  for(const [i,r] of d.entries.entries()){
   if(!r||typeof r.id!=="string"||!r.id.trim()||seen.has(r.id))throw Error("Missing or duplicate drawing ID");
   seen.add(r.id);
   const path=urlPolicy(r.artwork);
   if(!path)continue;
   const [w,h]=dimensions(r), size=w&&h?w+" × "+h:text(r.resolution,"Unknown dimensions");
   const aspect=w&&h?(w===h?"Square":(w<h?"Portrait":"Landscape")):text(r.shape,"Unknown");
   const record={id:r.id,i,path,thumbnail:urlPolicy(r.thumbnail),w,h,size,aspect,model:text(r.model,"Unknown model"),route:text(r.route,"Unknown route"),
      stage:text(r.stage,text(r.cohort,"Uncategorised")),title:text(r.title,r.id),prompt:text(r.prompt),native:text(r.native_status,"Unverified"),review:review.get(r.id)||null,generation:telemetry.get(r.id)||null,engine:engine.get(r.id)||null};
   record.assessment=record.review?.status||"unreviewed";
   record.query=[record.id,record.title,record.model,record.route,record.stage,record.size,record.aspect,record.prompt,record.native,record.assessment].join(" ").toLowerCase();
   result.push(record);
  }
  return result;
 }
 const option=(s,x)=>{const o=node("option",s);o.value=x;return o;};
 function choices(k){return Array.from($(k).querySelectorAll('input[type="checkbox"]'));}
 function populate(k){
  const set=k==="assessment"?Object.keys(labels):[...new Set(records.map(r=>r[k]))].sort((a,b)=>cmp.compare(a,b));
  const target=$(k).querySelector(".facet-options");
  for(const v of set){
   const lab=node("label"),check=node("input");
   check.type="checkbox";check.value=v;
   lab.append(check,node("span",k==="assessment"?labels[v]:v));target.append(lab);
  }
 }
 function selection(){
  return Object.fromEntries(controlIds.map(key=>[key,isFacet(key)?choices(key).filter(o=>o.checked).map(o=>o.value):$(key).value]));
 }
 function matches(r,parts,s){
  return parts.every(p=>r.query.includes(p))&&filters.every(k=>!s[k].length||s[k].includes(r[k]));
 }
 function calc(s){
  const parts=s.search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const chosen=records.filter(r=>matches(r,parts,s));
  const val=r=>s.sort==="score"?r.review?.mean:r.review?.scores?.[s.sort.slice(5)];
  const pixels=r=>r.w&&r.h?r.w*r.h:null;
  function nullable(a,b,dir){
   if(a==null||b==null)return a==null?(b==null?0:1):-1;
   return (a-b)*dir;
  }
  const by=(a,b)=>s.sort==="model"?cmp.compare(a.model,b.model)||cmp.compare(a.route,b.route):
    s.sort==="big"||s.sort==="small"?nullable(pixels(a),pixels(b),s.sort==="big"?-1:1):
    s.sort==="score"||s.sort.startsWith("axis:")?nullable(val(a),val(b),-1):0;
  return chosen.sort((a,b)=>by(a,b)||a.i-b.i);
 }
 function useParams(){
  const p=new URLSearchParams(location.search);
  if(/^\d{1,4}$/.test(p.get("p")||""))page=Math.max(1,Number(p.get("p")));
  for(const k of controlIds){
   if(isFacet(k)){const selected=new Set(p.getAll(k));for(const o of choices(k))o.checked=selected.has(o.value);continue;}
   const v=p.get(k);if(v==null)continue;
   if(k==="search")$(k).value=v.slice(0,150);
   else if(k==="tile"&&/^\d{2,3}$/.test(v))$(k).value=String(Math.max(82,Math.min(360,Number(v))));
   else if(Array.from($(k).options??[]).some(o=>o.value===v))$(k).value=v;
  }
 }
 function sync(s){
  const q=new URLSearchParams();
  for(const key of controlIds){
   if(isFacet(key)){for(const v of s[key])q.append(key,v);}
   else if(s[key]!==defaults[key])q.set(key,s[key]);
  }
  if(page>1)q.set("p",page);history.replaceState(null,"",location.pathname+(q.size?"?"+q:"")+location.hash);
 }
 function article(r){
  if(r.element&&r.elementMode===previewMode)return r.element;
  r.meta?.remove();r.elementMode=previewMode;
  const useEngine=previewMode==="engine"&&r.engine;
  const a=node("article",null,"tile");a.setAttribute("role","listitem");
  a.style.setProperty("--aspect",String(r.w&&r.h?Math.max(.35,Math.min(3,r.w/r.h)):1));
  const link=node("a");
  const to=new URL(ins.href);
  to.searchParams.set("drawing",r.id);
  link.href=to.href;
  link.setAttribute("aria-label","Inspect "+r.title+" · "+r.model);
  const im=node("img");im.alt=r.title;im.loading="lazy";im.decoding="async";
  if(r.w&&r.h){im.width=r.w;im.height=r.h;}
  im.src=useEngine?.path||r.thumbnail||r.path;
  im.addEventListener("error",()=>{if(im.src!==r.path){im.src=r.path;im.alt=r.title+" (original fallback)";kindLine.textContent="Preview: original; capture could not load";return;}im.remove();link.append(node("p","Image could not load","broken"));});
  link.append(im);
  const by=node("button","i","peek");by.type="button";
  by.setAttribute("aria-label","Generation details for "+r.title);
  const index="info-"+r.i;
  by.setAttribute("aria-controls",index);by.setAttribute("aria-expanded","false");
  const m=node("div",null,"floating-meta");m.id=index;m.hidden=true;
  m.setAttribute("role","region");m.setAttribute("aria-label","Generation and review details");
  const line=(s,k)=>m.append(node("p",s,k));
  m.append(node("strong",r.model));
  line(r.route+" · "+r.size+" · "+r.aspect);
  line(r.title);
  if(r.generation){
   const g=r.generation, recorded=[];
   if(g.attempt!==null)recorded.push("Attempt "+g.attempt);
   if(g.input!==null)recorded.push(g.input.toLocaleString()+" input tokens");
   if(g.output!==null)recorded.push(g.output.toLocaleString()+" output tokens");
   if(g.wall!==null)recorded.push(g.wall>=1000?(g.wall/1000).toLocaleString(undefined,{maximumFractionDigits:2})+" s wall":g.wall.toLocaleString(undefined,{maximumFractionDigits:2})+" ms wall");
   if(recorded.length)line(recorded.join(" · "));
  }
  line("Native: "+r.native);
  const recipeName=useEngine?.recipe;
  const kindLine=node("p",useEngine?(recipeName==="scene-occupancy-reconstruction-v1"?"Preview: verified Workbench occupancy reconstruction, not original colour":recipeName==="scene-offline-restored-plane-v1"?"Preview: verified Workbench capture of offline-restored material plane":"Preview: verified Workbench capture"):"Preview: original artwork");m.append(kindLine);
  line(r.review?labels[r.assessment]+" · "+r.review.mean.toFixed(2)+" / 5 · "+r.review.reviewers+" reviewer"+(r.review.reviewers===1?"":"s"):"Unreviewed","assessment");
  if(r.review){
   for(const dim of axes)if(r.review.scores[dim.id]!=null)line(dim.label+": "+r.review.scores[dim.id]+" / 5");
   if(r.review.note)line(r.review.note);
  }
  if(r.prompt)line("Prompt: "+r.prompt);
  let timer=null;
  function cancel(){if(timer!==null){clearTimeout(timer);timer=null;}}
  function align(){
   const r=a.getBoundingClientRect(), pad=8, room=window.innerWidth, tall=window.innerHeight;
   if(r.bottom<=0||r.top>=tall){close();return;}
   const width=Math.min(335,room-pad*2);
   m.style.width=width+"px";
   m.style.maxHeight=Math.max(80,Math.min(420,tall-pad*2))+"px";
   const height=m.getBoundingClientRect().height;
   const preferRight=r.right+pad+width<=room;
   const preferLeft=r.left-pad-width>=pad;
   let left=preferRight?r.right+pad:preferLeft?r.left-pad-width:r.left;
   let top=preferRight||preferLeft?r.top:(r.bottom+pad+height<=tall?r.bottom+pad:r.top-pad-height);
   left=Math.max(pad,Math.min(left,room-width-pad));
   top=Math.max(pad,Math.min(top,tall-height-pad));
   m.style.left=left+"px";m.style.top=top+"px";
  }
  function close(){
   cancel();
   m.hidden=true;
   a.classList.remove("open");
   by.setAttribute("aria-expanded","false");
   if(panelState?.element===a)panelState=null;
  }
  function show(pinned=false){
   cancel();
   if(panelState?.element!==a){panelState?.close();panelState={element:a,meta:m,close,align,trigger:by,pinned:false};}
   if(pinned){panelState.pinned=true;a.classList.add("open");by.setAttribute("aria-expanded","true");}
   m.hidden=false;
   align();
  }
  function linger(target){
   if(panelState?.pinned||m.contains(target)||a.contains(target))return;
   cancel();timer=setTimeout(()=>{if(panelState?.element===a&&!panelState.pinned)close();},130);
  }
  a.addEventListener("pointerenter",e=>{if(e.pointerType!=="touch"&&!panelState?.pinned)show();});
  a.addEventListener("pointerleave",e=>linger(e.relatedTarget));
  a.addEventListener("focusin",()=>{if(!panelState?.pinned)show();});
  a.addEventListener("focusout",e=>linger(e.relatedTarget));
  m.addEventListener("pointerenter",cancel);
  m.addEventListener("pointerleave",e=>linger(e.relatedTarget));
  by.addEventListener("click",()=>{if(panelState?.element===a&&panelState.pinned)close();else show(true);});
  a.addEventListener("keydown",event=>{if(event.key==="Escape"&&panelState?.element===a){close();event.preventDefault();}});
  a.append(link,by);document.body.append(m);r.meta=m;r.element=a;return a;
 }
 function apply(update=true){
  const s=selection(), selected=calc(s), wall=$("wall");
  for(const k of filters){
   const n=s[k].length, group=$(k);
   group.querySelector(".facet-count").textContent=n?String(n):"All";
   group.querySelector(".facet-state").textContent=n?", "+n+" selected":", all";
  }
  const h=Math.max(82,Math.min(360,Number(s.tile)||164));document.documentElement.style.setProperty("--tile",h+"px");$("tile-readout").value=h+" px";
  const per=s.qty==="all"?Math.max(1,selected.length):Number(s.qty)||192;
  currentPages=Math.max(1,Math.ceil(selected.length/per));page=Math.min(page,currentPages);previewMode=s.preview;
  wall.classList.toggle("fit",s.fit==="fit");
  const pageRows=selected.slice((page-1)*per,page*per);
  const next=s.preview+"|"+pageRows.map(r=>r.id).join("\u0000");
  if(next!==focusKey){panelState?.close();const f=document.createDocumentFragment();for(const r of pageRows)f.append(article(r));wall.replaceChildren(f);focusKey=next;}
  $("page-number").textContent="Page "+page+" of "+currentPages;
  $("back-page").disabled=page<=1;$("forward-page").disabled=page>=currentPages;
  const count=selected.filter(r=>r.review).length;
  $("readout").textContent=selected.length+" of "+records.length+" drawings · "+count+" with published assessment";
  $("empty").hidden=Boolean(selected.length);
  $("empty").textContent=records.length?"No drawings match the current filters.":"No artwork published in this batch yet.";
  if(update)sync(s);
 }
 async function request(name,optional=false){
  const response=await fetch(new URL(name,ins),{cache:"no-cache"});
  if(optional&&response.status===404)return null;
  if(!response.ok)throw Error("HTTP "+response.status);
  return response.json();
 }
 async function boot(){
  try{
   const catalogue=await request("catalogue.json");
   let results=new Map(), runs=new Map();
   const addons=await Promise.allSettled([request("assessment.json",true),request("batch-generation.json",true),request("engine-captures.json",true)]);
   try{
    if(addons[0].status!=="fulfilled")throw addons[0].reason;
    const review=addons[0].value;
    if(review)[axes,results]=official(review);
    assessmentLabel=review?"Ratings evaluate the published artwork. Earlier monochrome studies are scored on occupancy; new renders may include material colour. Review mean is /5.":"No assessment published yet; all drawings are unreviewed.";
   }catch{
    assessmentLabel="Assessment unavailable or invalid; drawings are shown as unreviewed.";
   }
   if(addons[1].status==="fulfilled")runs=generation(addons[1].value);
   records=fromCatalogue(catalogue,results,runs,captures(addons[2]?.value));
   for(const key of filters)populate(key);
   for(const dim of axes)$("sort").append(option(dim.label+": high first","axis:"+dim.id));
   useParams();
   $("assessment-note").textContent=assessmentLabel;
   for(const [id,delta] of [["back-page",-1],["forward-page",1]])$(id).addEventListener("click",()=>{page=Math.max(1,Math.min(currentPages,page+delta));apply();$("wall").focus({preventScroll:true});$("wall").scrollIntoView({block:"start"});});
   for(const key of controlIds)$(key).addEventListener(key==="search"||key==="tile"?"input":"change",()=>{page=1;apply()});
   $("controls").addEventListener("submit",e=>{e.preventDefault();page=1;apply();});
   $("reset").addEventListener("click",()=>{page=1;for(const k of controlIds){if(isFacet(k)){for(const o of choices(k))o.checked=false;}else $(k).value=defaults[k];}apply();});
   document.addEventListener("pointerdown",e=>{if(panelState&&!panelState.element.contains(e.target)&&!panelState.meta.contains(e.target))panelState.close();});
   window.addEventListener("scroll",()=>panelState?.align(),{passive:true});
   window.addEventListener("resize",()=>panelState?.align());
   apply(false);
  }catch(e){
   $("readout").textContent="Could not load the artwork catalogue.";
   $("assessment-note").textContent="";
   $("empty").hidden=false;$("empty").textContent="Catalogue unavailable ("+e.message+"). Try reloading or open the inspector.";
  }
 }
 boot();
})();

