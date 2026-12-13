const dock=document.querySelector('#dock'),stage=document.querySelector('#stage'),title=document.querySelector('#dock-title'),edition=document.querySelector('#edition'),status=document.querySelector('#viewer-status'),rig=document.querySelector('#rig'),clips=document.querySelector('#animations'),play=document.querySelector('#play');let current=null,trigger=null,library=null;
function reset(){if(current){current.pause?.();current.remove();}current=null;rig.hidden=true;clips.replaceChildren(new Option('Select a clip',''));play.disabled=true;play.textContent='Play';}
async function inspect(button){const card=button.closest('[data-model]'),key=card.dataset.model;if(!['vellen','asterion','mycelion','synthara','nx7-viper','sx-sigma-dronebinder','kd9-sentinel'].includes(key))return;
trigger?.setAttribute('aria-expanded','false');reset();trigger=button;trigger.setAttribute('aria-expanded','true');
title.textContent=button.dataset.name;edition.textContent=button.dataset.edition;dock.hidden=false;status.textContent='Loading 3D preview…';title.focus();dock.scrollIntoView({block:'start'});
const v=document.createElement('model-viewer');current=v;
v.setAttribute('alt',button.dataset.name+' interactive three-dimensional model');v.setAttribute('camera-controls','');v.setAttribute('touch-action','pan-y');v.setAttribute('environment-image','neutral');v.setAttribute('shadow-intensity','0');v.setAttribute('camera-orbit','25deg 69deg auto');
v.poster=card.dataset.poster;
v.addEventListener('load',()=>{if(v!==current)return;status.textContent='Model loaded.';for(const clip of v.availableAnimations??[])clips.append(new Option(clip,clip));rig.hidden=clips.length<=1;});
v.addEventListener('error',()=>{if(v===current)status.textContent='3D preview unavailable. Use the still, GLB download or Blender link below.';});
stage.append(v);
try{library??=import('./vendor/model-viewer.min.js');await library;await customElements.whenDefined('model-viewer');if(v===current)v.src=card.dataset.src;}
catch{if(v===current)status.textContent='Viewer could not load. The model still and downloads remain available.';}
}
for(const b of document.querySelectorAll('.inspect'))b.addEventListener('click',()=>inspect(b));
document.querySelector('#close').addEventListener('click',()=>{reset();dock.hidden=true;trigger?.setAttribute('aria-expanded','false');trigger?.focus();trigger=null;});
clips.addEventListener('change',()=>{if(!current)return;current.pause?.();if(clips.value){current.animationName=clips.value;current.currentTime=0;}play.textContent='Play';play.disabled=!clips.value;});
play.addEventListener('click',()=>{if(!current||!clips.value)return;if(current.paused){current.play();play.textContent='Pause';}else{current.pause();play.textContent='Play';}});

