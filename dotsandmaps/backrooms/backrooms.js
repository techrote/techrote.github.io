"use strict";
(() => {
 const d=window.BACKROOMS, rows=d.scenes;
 const $=x=>document.getElementById(x), node=(tag,txt)=>{const e=document.createElement(tag);if(txt)e.textContent=txt;return e;};
 const ids=["background","back_scenic","play_visual","foreground_optional"];
 const labels=["Background","Back scenic","Play visual","Optional near"];
 const lists=new Map(rows.map(o=>[o.id,o]));
 const state={base:rows[0].id,donors:ids.map(()=>""),visible:ids.map(()=>true),solo:null,loaded:[],ticket:0};
 const initial=new URLSearchParams(location.search).get("scene");if(lists.has(initial))state.base=initial;
 for(const r of rows){const opt=node("option",r.id+" · "+r.title);opt.value=r.id;$("scene").append(opt);}
 const controls=ids.map((key,i)=>{
    const row=node("section");row.className="layer";
    const heading=node("div");heading.className="layer-title";
    const wrap=node("label"), check=node("input");check.type="checkbox";check.checked=true;check.id="vis-"+i;
    wrap.append(check,document.createTextNode(" "+labels[i]));heading.append(wrap);
    const solo=node("button","Solo");solo.type="button";solo.setAttribute("aria-label","Solo "+labels[i]);solo.setAttribute("aria-pressed","false");heading.append(solo);
    const source=node("div");source.className="layer-source";
    const select=node("select");select.setAttribute("aria-label","Swap "+labels[i]);
    const same=node("option","This scene");same.value="";select.append(same);
    for(const r of rows){const opt=node("option",r.id+" · "+r.title);opt.value=r.id;select.append(opt);}
    const dl=node("button","PNG");dl.type="button";dl.title="Download donor plate before fitting";dl.setAttribute("aria-label","Download "+labels[i]+" PNG");
    source.append(select,dl);row.append(heading,source);$("layers").append(row);
    check.addEventListener("change",()=>{state.visible[i]=check.checked;setSolo(null);draw();});
    solo.addEventListener("click",()=>{setSolo(state.solo===i?null:i);draw();});
    select.addEventListener("change",()=>{state.donors[i]=select.value;reload();});
    dl.addEventListener("click",()=>exportPlate(i));
    return {solo,select,check,dl};
 });
 function setSolo(i){state.solo=i;controls.forEach((o,j)=>o.solo.setAttribute("aria-pressed",String(i===j)));}
 const cache=new Map();
 function jpg(url){
    let p=cache.get(url);
    if(!p){
       p=new Promise((resolve,reject)=>{const i=new Image();if(/^https?:$/.test(new URL(url,location.href).protocol))i.crossOrigin="anonymous";i.onload=()=>resolve(i);i.onerror=()=>{cache.delete(url);reject(Error("Could not load "+url));};i.src=url;});
       cache.set(url,p);if(cache.size>22)cache.delete(cache.keys().next().value);
    }
    return p;
 }
 function setStatus(t){$("status").textContent=t;}
 function currentData(index){return lists.get(state.donors[index]||state.base);}
 function asset(index){
    const ss=currentData(index);
    return index===0&&$("background").value==="clean"&&ss.clean ? ss.clean:ss.plates[ids[index]];
 }
 function calcFit(img,w,h){
    const scale=$("fit").value==="native"?1:Math.min(w/img.naturalWidth,h/img.naturalHeight);
    const rw=Math.round(img.naturalWidth*scale),rh=Math.round(img.naturalHeight*scale);
    return [Math.round((w-rw)/2),Math.round((h-rh)/2),rw,rh];
 }
 function draw(){
    if(state.loaded.length!==4)return;
    const rec=lists.get(state.base),[w,h]=rec.size, c=$("canvas");
    if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
    const ctx=c.getContext("2d");ctx.clearRect(0,0,w,h);
    const offset=Number($("offset").value);$("offset-value").value=offset+"%";
    const weights=[0,.7,0,-1.15];ctx.imageSmoothingEnabled=true;
    for(let i=0;i<4;i++){
       if(state.solo!==null?state.solo!==i:!state.visible[i])continue;
       const im=state.loaded[i], pos=calcFit(im,w,h);
       ctx.drawImage(im,pos[0]+Math.round(w*offset/100*weights[i]),pos[1]+Math.round(h*offset/100*weights[i]*.25),pos[2],pos[3]);
    }
    const ns=state.donors.filter(x=>x&&x!==state.base).length;
    $("stack-caption").textContent=(state.solo!==null?labels[state.solo]+" solo":"Layer stack")+(ns?" · "+ns+" swapped":"");
    const changed=state.solo!==null||!state.visible.every(Boolean)||offset!==0||$("background").value==="clean";
    setStatus(ns?"Swapped plates use the base canvas and keep their aspect ratio."
      : changed?"Inspection preview. Reset the stack to see exact source registration."
      : "Source reconstruction at zero offset: "+rec.exact+"% exact pixels.");
    return ns;
 }
 async function reload(){
    const token=++state.ticket;state.loaded=[];$("export").disabled=true;controls.forEach(o=>o.dl.disabled=true);
    const rec=lists.get(state.base);$("selected-title").textContent=rec.id+" · "+rec.title;$("dest-size").textContent=rec.size.join(" × ");
    $("source").alt=rec.title+" original art plate";$("source").src=rec.source;
    setStatus("Loading registered plates…");
    try{
       const ims=await Promise.all(ids.map((_,i)=>jpg(asset(i))));
       if(token!==state.ticket)return;
       state.loaded=ims; $("export").disabled=false;controls.forEach(o=>o.dl.disabled=false);
       draw();
    }catch(e){if(token===state.ticket)setStatus("A plate could not load. Switch scene or retry. "+e.message);}
 }
 function save(c,name){
    try{ c.toBlob(blob=>{
       if(!blob){setStatus("Could not encode PNG.");return;}
       const a=node("a");a.download=name;a.href=URL.createObjectURL(blob);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
    },"image/png");}catch{setStatus("Could not export this canvas. Try switching scenes and reloading.");}
 }
 function exportPlate(i){
    const im=state.loaded[i];if(!im)return;const c=node("canvas");c.width=im.naturalWidth;c.height=im.naturalHeight;
    c.getContext("2d").drawImage(im,0,0);save(c,currentData(i).id+"-"+ids[i]+".png");
 }
 function reset(){
    state.donors.fill("");state.visible.fill(true);setSolo(null);
    controls.forEach(o=>{o.select.value="";o.check.checked=true;});
    $("background").value="registered";$("fit").value="contain";$("offset").value=0;reload();
 }
 $("scene").value=state.base;
 $("scene").addEventListener("change",()=>{state.base=$("scene").value;const u=new URL(location.href);u.searchParams.set("scene",state.base);if(/^https?:$/.test(u.protocol))history.replaceState(null,"",u);reset();});
 $("offset").addEventListener("input",draw);
 $("fit").addEventListener("change",draw);
 $("background").addEventListener("change",reload);
 $("reset").addEventListener("click",reset);
 $("export").addEventListener("click",()=>save($("canvas"),"Backrooms-"+state.base+".png"));
 reset();
})();
