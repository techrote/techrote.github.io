'use strict';
const controls=document.querySelector('.controls');
const query=document.querySelector('#study-search');
const buttons=[...document.querySelectorAll('[data-filter]')];
const sections=[...document.querySelectorAll('[data-group]')];
const counter=document.querySelector('#result-count');
const empty=document.querySelector('.empty');
let filter='all';
const apply=()=>{
 const words=query.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
 let hits=0;
 for(const section of sections){
   let visible=0;
   for(const card of section.querySelectorAll('.card')){
    const match=(filter==='all'||filter===section.dataset.group)&&words.every(w=>card.dataset.search.includes(w));
    card.hidden=!match; if(match) visible++;
   }
   section.hidden=!visible;hits+=visible;
 }
 counter.textContent=`${hits} ${hits===1?'study':'studies'} shown`;
 empty.hidden=Boolean(hits);
};
query.addEventListener('input',apply);
for(const b of buttons) b.addEventListener('click',()=>{
 filter=b.dataset.filter;
 for(const other of buttons)other.setAttribute('aria-pressed',String(other===b));
 apply();
});
controls.hidden=false;apply();
const dialog=document.querySelector('dialog');
const picture=dialog.querySelector('img');
const title=dialog.querySelector('#light-title');
const original=dialog.querySelector('#original-image');
if(typeof dialog.showModal==='function'){
 for(const src of document.querySelectorAll('[data-preview]')) src.addEventListener('click',e=>{
   if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
   e.preventDefault();
   picture.alt=src.dataset.preview;
   title.textContent=src.dataset.preview;
   original.href=src.href;
   picture.src=src.href;
   dialog.showModal();
 });
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
 dialog.addEventListener('close',()=>{picture.removeAttribute('src');});
}
for(const img of document.querySelectorAll('img[data-preview-image]')) img.addEventListener('error',()=>{
 const a=img.closest('a'); img.remove(); if(a.querySelector('span'))a.querySelector('span').textContent='Open original render';
});
