(async()=>{
const q=id=>document.getElementById(id), progress=q('progress'),run=q('run');
const data=await fetch('geometry.json').then(r=>{if(!r.ok)throw Error('Geometry unavailable');return r.json()});
const pts=data.route.map(({px})=>px),zone=data.reveal_polygon_px;
const fmt=pts=>pts.map(p=>p.join(',')).join(' ');
q('routePath').setAttribute('points',fmt(pts));q('zonePath').setAttribute('points',fmt(zone));
const spans=pts.slice(1).map((p,i)=>Math.hypot(p[0]-pts[i][0],p[1]-pts[i][1]));
const total=spans.reduce((a,b)=>a+b,0);
let mode='auto',inside=false,raf=null,start=null,prevLabel='';
function pointAt(fraction){
 let rem=fraction*total;
 for(let i=0;i<spans.length;i++){
  if(rem<=spans[i] || i===spans.length-1){
   const t=Math.min(1,rem/spans[i]);return {p:pts[i].map((v,j)=>v+(pts[i+1][j]-v)*t),i:i+(t>=.999?1:0)};
  }
  rem-=spans[i];
 }
}
function inPolygon([x,y],poly){
 let yes=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [a,b]=poly[i],[c,d]=poly[j];
 if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)yes=!yes}return yes;
}
function draw(){
 const v=Number(progress.value),{p,i}=pointAt(v/100);inside=inPolygon(p,zone);
 const open=mode==='open'||(mode==='auto'&&inside);
 q('stack').dataset.revealed=String(open);q('facade').style.opacity=open?'0':'1';
 q('pawn').setAttribute('cx',String(p[0]));q('pawn').setAttribute('cy',String(p[1]));
 q('modeCaption').textContent=open?'FAÇADE REVEALED':'FAÇADE CLOSED';
 q('percent').textContent=Math.round(v)+'%';
 const label=data.route[i].label+(inside?' · under façade':' · outside reveal zone');
 if(label!==prevLabel){q('location').textContent=label;prevLabel=label;}
 for(const b of q('modes').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
}
function stop(){if(raf!==null)cancelAnimationFrame(raf);raf=null;start=null;run.textContent='Play walkthrough';}
q('modes').addEventListener('click',e=>{const m=e.target.closest('button')?.dataset.mode;if(m){mode=m;draw();}});
progress.addEventListener('input',()=>{stop();draw();});
q('show').addEventListener('change',e=>q('guides').toggleAttribute('hidden',!e.target.checked));
run.addEventListener('click',()=>{
 if(raf!==null){stop();return;}
 mode='auto';progress.value='0';draw();
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){progress.value='42';draw();return;}
 run.textContent='Pause walkthrough';
 function advance(t){if(start===null)start=t;progress.value=String(Math.min(100,(t-start)/95));draw();
  if(Number(progress.value)<100)raf=requestAnimationFrame(advance);else stop();
 }
 raf=requestAnimationFrame(advance);
});
draw();document.body.dataset.ready='true';
})().catch(e=>{document.getElementById('location').textContent='Could not load the reveal geometry.';console.error(e);});
