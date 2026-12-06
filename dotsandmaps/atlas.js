"use strict";
(() => {
  const {items,tag_vocabulary:voc}=window.PORTRAIT_ATLAS;
  const backroomIds=new Set(["O06","O08","O10","A07","A08","A09","X08","X10","X11","W06","W09","W12"]);
  const $=id=>document.getElementById(id), elt=(tag,cls,text)=>{
    const node=document.createElement(tag);
    if(cls)node.className=cls;if(text!=null)node.textContent=text;
    return node;
  };
  const themes=[...new Set(items.map(x=>x.theme))];
  for(const t of themes){const o=elt("option","",t);o.value=t;$("theme").append(o);}
  const terms=new URLSearchParams(location.search), selected=new Set(), compare=[];
  const flat=Object.fromEntries(Object.entries(voc).flatMap(([f,v])=>Object.entries(v.tags).map(([key,t])=>[key,{f,t}])));
  const states=Object.entries(voc).map(([key,f])=>({key,label:f.label,tags:Object.entries(f.tags)}));
  $("theme").value=themes.includes(terms.get("theme"))?terms.get("theme"):"";
  $("search").value=terms.get("q")||"";
  if(terms.get("mode")==="source")$("mode").value="source";
  for(const t of (terms.get("tags")||"").split(","))if(flat[t])selected.add(t);
  const hay=new Map(items.map(x=>[x.id,[x.id,x.title,x.theme,x.description,...Object.values(x.facets).flat().flatMap(t=>flat[t].t)].join(" ").toLowerCase()]));
  const btn=(text,cn,fn)=>{
    const b=elt("button",cn,text);b.type="button";b.addEventListener("click",fn);return b;
  };
  const matches=(x,ignored=null)=>{
    const theme=$("theme").value;
    const tokens=$("search").value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return (!theme||theme===x.theme)&&tokens.every(q=>hay.get(x.id).includes(q))&&states.every(f=>{
      if(f.key===ignored)return true;
      const requested=f.tags.filter(([k])=>selected.has(k));
      return requested.length===0||requested.some(([k])=>x.facets[f.key].includes(k));
    });
  };
  function filtersToUrl(){
    const p=new URLSearchParams();
    for(const key of ["theme","search","mode"]){
      const v=$(key).value;
      if(v&&(key!=="mode"||v!=="refined"))p.set(key==="search"?"q":key,v);
    }
    if(selected.size)p.set("tags",[...selected].sort().join(","));
    if(!/^https?:$/.test(location.protocol))return;
    history.replaceState(null,"",location.pathname+(p.size?"?"+p:"")+location.hash);
  }
  function toggletag(key){
    selected.has(key)?selected.delete(key):selected.add(key);
    render(true);
  }
  function tagButton(key,extra=""){
    const b=btn(flat[key].t[0]+extra,"chip",()=>toggletag(key));
    b.title=flat[key].t[1];b.dataset.tag=key;b.setAttribute("aria-pressed",String(selected.has(key)));
    return b;
  }
  function renderFacets(){
    const parent=$("facets"), opened=new Set([...parent.querySelectorAll("details[open]")].map(d=>d.dataset.facet));
    const focus=document.activeElement?.dataset?.tag;
    parent.replaceChildren(...states.map(f=>{
      const node=elt("details"), count=f.tags.filter(([k])=>selected.has(k)).length;
      node.dataset.facet=f.key;
      node.open=opened.has(f.key)||!!count;
      node.append(elt("summary","",f.label+(count?" ("+count+")":"")));
      const box=elt("div","chips");
      for(const [k] of f.tags){
        const c=items.filter(x=>matches(x,f.key)&&x.facets[f.key].includes(k)).length;
        const b=tagButton(k," · "+c);
        b.disabled=c===0&&!selected.has(k);box.append(b);
      }
      node.append(box);return node;
    }));
    if(focus)parent.querySelector('[data-tag="'+focus+'"]')?.focus({preventScroll:true});
  }
  const chosen=x=>$("mode").value==="source"?x.source:(x.refined||x.preferred||x.source);
  function picture(asset,x,lazy=false){
    const img=new Image();
    img.src=asset.url;img.width=asset.width;img.height=asset.height;img.loading=lazy?"lazy":"eager";
    img.alt=x.title+": "+x.description;return img;
  }
  function toggleCompare(id){
    const i=compare.indexOf(id);if(i>=0)compare.splice(i,1);else if(compare.length<2)compare.push(id);
    else{compare.shift();compare.push(id);}render(false);
    $("grid").querySelector('[data-compare="'+id+'"]')?.focus({preventScroll:true});
  }
  function card(x){
    const c=elt("article","card");const art=btn("","art-button",()=>open([x]));art.setAttribute("aria-label","Open "+x.id+" "+x.title);
    art.append(picture($("mode").value==="source"?x.source:x.thumb,x,true));c.append(art);
    const b=elt("div","card-body");const meta=elt("div","meta");meta.append(elt("span","",x.id+" / "+x.theme),elt("span","",x.refined?"REFINED":"STUDY"));
    b.append(meta,elt("h2","",x.title),elt("p","",x.description));const tags=elt("div","card-chips");
    for(const k of [x.facets.topology[0],x.facets.route[0],x.facets.mood[0]])tags.append(tagButton(k));
    b.append(tags);
    const add=btn(compare.includes(x.id)?"Remove from compare":"Add to compare","compare-button",()=>toggleCompare(x.id));
    add.dataset.compare=x.id;add.setAttribute("aria-pressed",String(compare.includes(x.id)));b.append(add);c.append(b);return c;
  }
  let returnFocus=null;
  function fullLink(asset,label="Download full image"){
    const a=elt("a","",label);
    a.href=asset.url;
    const u=new URL(asset.url,location.href);
    a.setAttribute("download",u.pathname.split("/").pop());
    if(u.origin!==location.origin&&/^https?:$/.test(u.protocol)){
      a.target="_blank";a.rel="noopener";
      a.addEventListener("click",async event=>{
        if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||event.button!==0)return;
        event.preventDefault();
        try{
          const response=await fetch(a.href);
          if(!response.ok)throw Error("Image fetch failed");
          const url=URL.createObjectURL(await response.blob());
          const save=elt("a");save.href=url;save.download=u.pathname.split("/").pop();
          document.body.append(save);save.click();save.remove();
          setTimeout(()=>URL.revokeObjectURL(url),3000);
        }catch{
          const fallback=elt("a","","Open image in new tab");
          fallback.href=a.href;fallback.target="_blank";fallback.rel="noopener";
          a.replaceWith(fallback);
        }
      });
    }
    return a;
  }
  function workflowGrid(x){
    const body=elt("div","workflow-grid"), stages=[x.source,...(x.variants||[]),...(x.refined?[x.refined]:[])];
    for(const stage of stages){
      const cell=elt("figure");cell.append(picture(stage,x));
      const cap=elt("figcaption","",(stage.label||"Refinement")+" · "+stage.width+" × "+stage.height);
      const link=fullLink(stage,"Download");
      cell.append(cap,link);body.append(cell);
    }
    const back=btn("Back to concept view","",()=>{ $("viewer").close();open([x]); });
    $("dialog-content").replaceChildren(body,back);back.focus();
  }
  function open(list){
    const dialog=$("viewer");returnFocus=document.activeElement;
    $("viewer-title").textContent=list.length>1?"Compare concepts":list[0].id+" / "+list[0].title;
    const body=elt("div","dialog-body"+(list.length===1?" single":""));
    for(const x of list){
      const image=elt("div"), info=elt("div");
      if(list.length>1)image.append(elt("h3","",x.id+" / "+x.title));
      const view=elt("div");image.append(view);
      const details=elt("p","",x.description), size=elt("p"), download=elt("span");
      const state=asset=>{view.replaceChildren(picture(asset,x));size.textContent=(asset.label||(asset===x.source?"Original study":"Standalone refinement"))+" · "+asset.width+" × "+asset.height;download.replaceChildren(fullLink(asset));};
      info.append(details,size);
      info.append(btn("Original","",()=>state(x.source)));
      if(x.refined)info.append(btn(x.variants?.length?"Individual refinement":"Refinement","",()=>state(x.refined)));
      for(const v of x.variants||[])info.append(btn(v.label,"",()=>state(v)));
      if(x.variants?.length&&list.length===1)info.append(btn("Compare workflows","",()=>workflowGrid(x)));
      if(x.variants?.length)info.append(elt("p","run-note","The two branches use the same brief but are independent generations. Tags describe layout cues and can vary between versions."));
      info.append(download);
      if(backroomIds.has(x.id)){
        const jump=elt("a","","Open layers in Backrooms");jump.href="backrooms/?scene="+encodeURIComponent(x.id);
        const jumpRow=elt("p","run-note");jumpRow.append(jump);info.append(jumpRow);
      }
      for(const f of states){const p=elt("p");p.append(elt("strong","",f.label+": "),document.createTextNode(x.facets[f.key].map(k=>flat[k].t[0]).join(", ")));info.append(p);}
      state(chosen(x));if(list.length===1)body.append(image,info);else{image.append(info);body.append(image);}
    }
    $("dialog-content").replaceChildren(body);
    dialog.showModal();$("close-dialog").focus();
  }
  function render(write=true){
    if(write)filtersToUrl();
    renderFacets();const xs=items.filter(x=>matches(x));$("grid").replaceChildren(...xs.map(card));
    $("result-count").textContent=xs.length+" of "+items.length+" concepts";
    $("empty").hidden=!!xs.length;$("compare-open").disabled=compare.length!==2;
    $("compare-count").textContent=String(compare.length);
  }
  $("total-stat").textContent=items.length;
  $("refined-stat").textContent=items.filter(x=>x.refined).length;
  $("compare-open").addEventListener("click",()=>open(compare.map(id=>items.find(x=>x.id===id))));
  $("close-dialog").addEventListener("click",()=>$("viewer").close());
  $("viewer").addEventListener("close",()=>returnFocus?.focus());
  $("clear").addEventListener("click",()=>{selected.clear();$("search").value="";$("theme").value="";$("mode").value="refined";render();});
  $("search").addEventListener("input",()=>render());
  for(const k of ["theme","mode"])$(k).addEventListener("change",()=>render());
  render(false);
})();
