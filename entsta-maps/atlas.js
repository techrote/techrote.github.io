"use strict";
const raw="https://raw.githubusercontent.com/techrote/entsta-maps/";
const gh="https://github.com/techrote/entsta-maps/";
const api="https://api.github.com/repos/techrote/entsta-maps";
const $=id=>document.getElementById(id);
const node=(tag,cls,text)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(text!==undefined)x.textContent=text;return x;};
const link=(txt,url)=>{const x=node("a",null,txt);x.href=url;return x;};
const route=p=>p.split("/").map(encodeURIComponent).join("/");
const kinds={"ongoing-concepts":"Concept","layer-separation":"Layer separation","backing-recovery":"Backing recovery","layer-variations":"Layer variation","swap-validation":"Swap validation"};
const matches=/^(\d{4}-\d\d-\d\d)T(\d\d)(\d\d)Z-(.+)$/;
let entries=[],published="",take=12;
const locale=s=>s.toLocaleLowerCase();
function setTags(){
  let prev=$("tag").value;
  $("tag").replaceChildren(new Option("All tags",""),...[...new Set(entries.flatMap(x=>x.tags))].sort().map(x=>new Option(x,x)));
  $("tag").value=prev;
}
function card(x,first){
  const el=node("article","card"),label=x.category+(x.date?" · "+x.date:""),img=node("img");
  const art=link("",raw+x.rev+"/"+route(x.image));art.className="art";
  img.alt=x.title+" · "+x.category;img.loading=first?"eager":"lazy";img.decoding="async";img.src=art.href;
  if(x.dim){img.width=x.dim[0];img.height=x.dim[1];}
  art.append(img);
  const text=node("div","text"); text.append(node("p","stamp",label),node("h2",null,x.title));
  if(x.summary)text.append(node("p",null,x.summary));
  const tags=node("div","chips");for(const t of x.tags.slice(0,6)){
    const b=node("button",null,t);b.type="button";b.addEventListener("click",()=>{$("tag").value=t;take=12;render();$("tag").focus();});tags.append(b);
  }
  const links=node("div","links");
  links.append(link("Full image ↗",art.href),link("Source & notes ↗",gh+"blob/"+x.rev+"/"+route(x.source)));
  if(x.id.includes("quiet-seam")&&x.category!=="Concept")links.append(link("Layer viewer", "backrooms/"));
  text.append(tags,links);el.append(art,text);return el;
}
function render(){
  const words=locale($("search").value).trim().split(/\s+/).filter(Boolean),cat=$("category").value,t=$("tag").value;
  const subset=entries.filter(x=>(!cat||x.category===cat)&&(!t||x.tags.includes(t))&&words.every(w=>locale([x.title,x.category,x.date,x.id,x.summary,...x.tags].join(" ")).includes(w)));
  const frag=document.createDocumentFragment();
  subset.slice(0,take).forEach((x,i)=>frag.append(card(x,i<2)));
  if(!subset.length)frag.append(node("p","empty","Nothing matches. Try a different term or clear the filters."));
  $("cards").replaceChildren(frag);
  $("count").textContent=subset.length ? "Showing "+Math.min(take,subset.length)+" of "+subset.length+" entries":"0 entries";
  $("older").hidden=take>=subset.length;
  $("plate-total").textContent=entries.filter(x=>x.category==="Concept").length;
  $("study-total").textContent=entries.filter(x=>x.category!=="Concept").length;
}
async function json(url){const r=await fetch(url,{headers:{Accept:"application/json"}});if(!r.ok)throw Error("HTTP "+r.status);return r.json();}
function appendMain(tree,rev){
 if(tree.truncated)throw Error("Inventory response was truncated");
 const blobs=new Map(tree.tree.filter(x=>x.type==="blob").map(x=>[x.path,x]));
 const by=new Map();
 for(const path of blobs.keys()){
  const p=path.split("/");
  if(p.length!==4 || !kinds[p[1]] || !matches.test(p[2]) || !(p[0]==="batches"&&p[1]==="ongoing-concepts"||p[0]==="experiments"&&p[1]!=="ongoing-concepts"))continue;
  const k=p.slice(0,3).join("/");if(!by.has(k))by.set(k,[]);by.get(k).push(path);
 }
 const have=new Set(entries.map(x=>x.id));const added=[];
 const pref=/proof|comparison|before-after|four-states|preview|diagnostic/;
 for(const [id,paths] of by){
  const read=id+"/README.md";
  if(have.has(id)||!blobs.has(read))continue;
  const pics=paths.filter(p=>/\.(png|jpg|jpeg|webp)$/i.test(p)).sort();
  const category=kinds[id.split("/")[1]],im=(category==="Concept"?pics[0]:pics.find(p=>pref.test(p.split("/").at(-1)))||pics[0]);
  if(!im)continue;
  const d=id.split("/").at(-1).match(matches);
  const title=d[4].replaceAll("-"," ").replace(/\b\w/g,m=>m.toUpperCase());
  added.push({id,category,date:d[1]+" "+d[2]+":"+d[3]+" UTC",title,summary:"New from the art repository. Open its notes for provenance and readiness.",tags:[],dim:null,image:im,rev,source:read});
 }
 return added;
}
async function sync(){
 $("sync").disabled=true;
 try{
  const h=await json(api+"/commits/main");
  const tree=await json(api+"/git/trees/"+h.commit.tree.sha+"?recursive=1");
  const added=appendMain(tree,h.sha);
  if(added.length){
   entries=[...entries,...added].sort((a,b)=>(b.date+b.id).localeCompare(a.date+a.id));
   setTags();render();
  }
  $("status").textContent=added.length?added.length+" newer entries added from GitHub. Their source notes have the full metadata.":"The public source is up to date with this gallery.";
 }catch{
  $("status").textContent="The live inventory is temporarily unavailable. The pinned gallery and source links still work.";
 }finally{$("sync").disabled=false;}
}
$("search").addEventListener("input",()=>{take=12;render();});
for(const id of ["category","tag"])$(id).addEventListener("change",()=>{take=12;render();});
$("clear").addEventListener("click",()=>{for(const id of ["search","category","tag"])$(id).value="";take=12;render();});
$("older").addEventListener("click",()=>{take+=12;render();});
$("sync").addEventListener("click",sync);$("sync").disabled=true;
json("catalogue.json").then(d=>{
 published=d.revision;entries=d.items.map(x=>({...x,rev:published}));
 $("source").href=gh+"tree/"+published;setTags();render();$("sync").disabled=false;
 $("status").textContent="Pinned catalogue + live public inventory. Prototypes are not runtime assets.";
 sync();
}).catch(()=>{$("count").textContent="The catalogue could not load. Browse the art repository instead."});
