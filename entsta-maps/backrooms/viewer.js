"use strict";
const raw="https://raw.githubusercontent.com/techrote/entsta-maps/";
const paths=[
"bb60dbc17a0980723a29cf917c89db50f5112a3d/experiments/backing-recovery/2026-12-11T1830Z-quiet-seam-recess/recess-crop.png",
"bab2b969ffd1c288411c01dbfee98bbc5134e031/experiments/layer-variations/2026-12-11T1840Z-quiet-seam-inspection-iris/iris-on-backing.png",
"26a555e0c8288dedee9434e8ff74749a37d9cc29/experiments/layer-separation/2026-12-11T1820Z-quiet-seam-door-leaf/door-layer.png"
];
const $=id=>document.getElementById(id);
function load(path){return new Promise((resolve,reject)=>{const i=new Image();i.crossOrigin="anonymous";i.onload=()=>resolve(i);i.onerror=()=>reject(Error("Pinned image couldn't load"));i.src=raw+path;});}
Promise.all(paths.map(load)).then(([plain,iris,leaf])=>{
 if(plain.naturalWidth!==328||plain.naturalHeight!==389||iris.naturalWidth!==328||iris.naturalHeight!==389||leaf.naturalWidth!==1672||leaf.naturalHeight!==941)throw Error("Source dimensions don't match");
 const ctx=$("plate").getContext("2d");
 const draw=()=>{
   const fitted=$("leaf").checked, alternate=$("iris").checked;
   ctx.clearRect(0,0,328,389);
   ctx.drawImage(alternate?iris:plain,0,0);
   if(fitted)ctx.drawImage(leaf,882,323,328,389,0,0,328,389);
   $("readout").textContent=(fitted?"Leaf fitted · ":"Leaf removed · ")+(alternate?"iris backing":"plain recess")+(fitted&&alternate?" (hidden by the leaf)":"");
 };
 for(const id of ["leaf","iris"])$(id).addEventListener("change",draw);
 $("reset").addEventListener("click",()=>{$("leaf").checked=true;$("iris").checked=false;draw();});
 $("controls").disabled=false;draw();
}).catch(()=>{$("readout").textContent="The layer images did not load. Open the four-state comparison and QA link.";});
