import {createSimulation} from './simulation.mjs';
import {TEKKSHOT_DEFAULT} from './tekkshot-movement.mjs';
import {yard} from './tekkshot-yard.mjs';
import {createWorldRenderer} from './render-world.mjs';
import {createPresentationBuffer} from './presentation.mjs';

const $=id=>document.getElementById(id);
let world,sim,presentation,lookYaw=0,lookPitch=0,last=performance.now(),accumulator=0,playing=false,keyboardMode=false,paused=true,jumpTap=false;
const pressed=new Set(),sensitivity=.0025;
function numeric(id,fallback){const input=$(id),value=input.valueAsNumber;return Number.isFinite(value)?Math.max(Number(input.min),Math.min(Number(input.max),value)):fallback;}
function selectedProfile(){return {...TEKKSHOT_DEFAULT,sr50HeadingLock:$('lock').checked,autoBhop:$('auto').checked,jumpBufferSeconds:numeric('buffer',TEKKSHOT_DEFAULT.jumpBufferSeconds),launchGain:numeric('gain',TEKKSHOT_DEFAULT.launchGain),launchHorizontalMax:numeric('horizontal',TEKKSHOT_DEFAULT.launchHorizontalMax),launchVerticalMax:numeric('vertical',TEKKSHOT_DEFAULT.launchVerticalMax)};}
function newSimulation(){
  sim=createSimulation(yard,{hz:Number($('hz').value),launch:0,...($('profile').value==='tekkshot'?{tekkshotProfile:selectedProfile()}: {})});
  presentation=createPresentationBuffer(sim.state);lookYaw=sim.state.yaw;lookPitch=sim.state.pitch;accumulator=0;jumpTap=false;pressed.clear();
  $('launch').textContent='No launch recorded';updateHUD();
}
function updateHUD(){
  const s=sim.state,p=sim.settings.tekkshotProfile;
  $('speed').textContent=Math.hypot(s.velocity[0],s.velocity[2]).toFixed(1);
  $('drive').textContent=s.contact+' // '+(p?(pressed.has('ShiftLeft')||pressed.has('ShiftRight')?'SR50':'SR40'):'CLASSIC');
  $('stats').textContent='Tick '+s.tick+' | VY '+s.velocity[1].toFixed(1)+' | Falls '+s.falls;
  $('identity').textContent=sim.settings.physicsVersion+' / '+sim.settings.hz+' Hz';
  for(const event of s.events)if(event.type==='jump')$('launch').textContent=event.approachSpeed===undefined?'Classic jump':'Launch '+event.approachSpeed.toFixed(1)+' +'+event.bonus.toFixed(1)+' | Y +'+event.verticalBonus.toFixed(1);
}
function pause(){
  playing=false;keyboardMode=false;paused=true;accumulator=0;jumpTap=false;pressed.clear();sim?.clearTekkshotInput?.();
  document.body.classList.remove('playing');updateHUD();
  if(document.pointerLockElement)document.exitPointerLock();
}
function begin(keyboard){
  playing=true;keyboardMode=keyboard;paused=false;
  document.body.classList.add('playing');world.canvas.focus();
  if(!keyboard)try{
    const result=world.canvas.requestPointerLock();
    if(result?.catch)result.catch(()=>{pause();$('notice').textContent='Mouse capture denied. Try keyboard-only entry.';});
  }catch{pause();$('notice').textContent='Mouse capture unavailable. Try keyboard-only entry.';}
}
const axis=(positive,negative)=>Number(pressed.has(positive))-Number(pressed.has(negative));
function tick(){
  if(keyboardMode){lookYaw-=axis('ArrowRight','ArrowLeft')*2*sim.settings.dt;lookPitch=Math.max(-1.45,Math.min(1.45,lookPitch+axis('ArrowUp','ArrowDown')*1.5*sim.settings.dt));}
  sim.step({forward:axis('KeyW','KeyS'),strafe:axis('KeyD','KeyA'),yaw:lookYaw,pitch:lookPitch,jump:jumpTap||pressed.has('Space'),sr50:pressed.has('ShiftLeft')||pressed.has('ShiftRight')});
  jumpTap=false;lookYaw=sim.state.yaw;lookPitch=sim.state.pitch;presentation.advance(sim.state);updateHUD();
}
function frame(now){
  const dt=Math.min(.1,Math.max(0,(now-last)/1000));last=now;
  if(playing&&!document.hidden&&(keyboardMode||document.pointerLockElement===world.canvas)){
    accumulator+=dt;while(accumulator>=sim.settings.dt){tick();accumulator-=sim.settings.dt;}
  }
  world.render(presentation.sample(paused?1:accumulator/sim.settings.dt),{yaw:lookYaw,pitch:lookPitch,fov:95,effects:.15,atmosphere:false});
  requestAnimationFrame(frame);
}
document.addEventListener('keydown',e=>{
  if(!playing)return;
  if(['KeyW','KeyA','KeyS','KeyD','Space','ShiftLeft','ShiftRight','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyR','Escape'].includes(e.code))e.preventDefault();
  if(e.code==='Escape'){pause();return;}
  if(e.code==='KeyR'&&!e.repeat){newSimulation();return;}
  if(e.code==='Space'&&!e.repeat)jumpTap=true;
  pressed.add(e.code);
});
document.addEventListener('keyup',e=>pressed.delete(e.code));
document.addEventListener('mousemove',e=>{if(playing&&document.pointerLockElement===world.canvas){lookYaw-=e.movementX*sensitivity;lookPitch=Math.max(-1.45,Math.min(1.45,lookPitch-e.movementY*sensitivity));}});
document.addEventListener('pointerlockchange',()=>{if(playing&&!keyboardMode&&document.pointerLockElement!==world.canvas)pause();});
document.addEventListener('pointerlockerror',()=>{pause();$('notice').textContent='Mouse capture unavailable; keyboard-only entry remains available.';});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)pause();});
window.addEventListener('blur',()=>{if(playing)pause();});
window.addEventListener('resize',()=>world?.resize());
try{
  const initialBackend=new URLSearchParams(location.search).get('renderer')==='webgl'?'webgl':'webgpu';
  $('backend').value=initialBackend;
  world=createWorldRenderer({container:$('world'),pixelRatio:1,backend:initialBackend});
  world.onCanvasChange(()=>{if(playing)pause();});
  newSimulation();world.load(yard,{name:yard.name,mode:'lab',theme:0});
  const ready=await world.ready;
  $('notice').textContent='Backend: '+ready.activeBackend+' | Keyboard-only: arrows look, WASD move.';
  $('play').disabled=$('keyboard').disabled=false;
  $('play').onclick=()=>begin(false);$('keyboard').onclick=()=>begin(true);
  for(const id of ['profile','hz','lock','auto','buffer','gain','horizontal','vertical'])$(id).onchange=()=>{newSimulation();};
  $('backend').onchange=async()=>{pause();$('play').disabled=$('keyboard').disabled=true;
    try{const result=await world.setBackend($('backend').value);$('notice').textContent='Backend: '+result.activeBackend;}
    finally{$('play').disabled=$('keyboard').disabled=false;}
  };
  requestAnimationFrame(frame);
}catch(error){$('notice').textContent='Renderer initialization failed: '+error.message+' (classic reference remains separately available).';}
