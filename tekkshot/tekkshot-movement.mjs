import {accelerate,groundFriction} from './physics.mjs';
import {dot,scale,add,normalize} from './collision.mjs';

export const TEKKSHOT_MOVEMENT_VERSION='tekkshot-ground-drive-1';
export const TEKKSHOT_DEFAULT=Object.freeze({sr50HeadingLock:false,autoBhop:true,jumpBufferSeconds:.12,launchGain:.8,launchHorizontalMax:100,launchVerticalMax:40,approachSeconds:.12});
const limit=(v,min,max)=>Math.max(min,Math.min(max,v));

/** A separate, strictly validated identity. The inherited movement profile is not reinterpreted. */
export function validateTekkshotProfile(value) {
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==Object.keys(TEKKSHOT_DEFAULT).length)throw Error('Invalid Tekkshot movement profile');
  const result={};
  for(const name of ['sr50HeadingLock','autoBhop']){
    if(typeof value[name]!=='boolean')throw Error('Invalid Tekkshot option: '+name);result[name]=value[name];
  }
  for(const [name,lo,hi] of [['jumpBufferSeconds',0,.3],['launchGain',0,2],['launchHorizontalMax',0,200],['launchVerticalMax',0,100],['approachSeconds',.05,.5]]){
    if(!Number.isFinite(value[name])||value[name]<lo||value[name]>hi)throw Error('Invalid Tekkshot option: '+name);result[name]=value[name];
  }
  return Object.freeze(result);
}
const axes=yaw=>[[-Math.sin(yaw),0,-Math.cos(yaw)],[Math.cos(yaw),0,-Math.sin(yaw)]];

/** Drive the two orthogonal components separately. No normalized diagonal command. */
export function driveGround(relative,forward,strafe,basisYaw,sr50,dt,accel=10) {
  const [f,s]=axes(basisYaw);
  const forwardCap=250*Math.abs(forward),sideCap=(sr50?250:200)*Math.abs(strafe);
  let result=[...relative];const budget=250*accel*dt;
  if(forward)result=accelerate(result,scale(f,Math.sign(forward)),forwardCap,budget*Math.abs(forward));
  if(strafe)result=accelerate(result,scale(s,Math.sign(strafe)),sideCap,budget*Math.abs(strafe));
  return result;
}

export function createTekkshotGroundController(profile,dt) {
  let held=false,buffer=0,groundSeconds=0,lockYaw=null,priorSr50=false;
  // Edges/timers are simulation state private to this versioned profile.
  function reset(){held=false;buffer=0;groundSeconds=0;lockYaw=null;priorSr50=false;}
  function step({velocity,grounded,forward,strafe,yaw,input,friction,acceleration,jumpImpulse}){
    const sr50=Boolean(input.sr50);
    if(sr50&&!priorSr50)lockYaw=yaw;
    if(!sr50)lockYaw=null;
    priorSr50=sr50;
    const driveYaw=sr50&&profile.sr50HeadingLock?lockYaw:yaw;
    const pressed=Boolean(input.jump),edge=pressed&&!held;held=pressed;
    if(edge)buffer=profile.jumpBufferSeconds;
    if(!grounded){groundSeconds=0;buffer=Math.max(0,buffer-dt);return null;}
    groundSeconds+=dt;
    const fire=edge||buffer>0||(profile.autoBhop&&pressed);
    if(!fire){
      buffer=Math.max(0,buffer-dt);
      return {velocity:driveGround(groundFriction(velocity,dt,friction),forward,strafe,driveYaw,sr50,dt,acceleration),jump:false};
    }
    // Preserve actual approach velocity on the contact tick; do not inject a new
    // ground acceleration and friction cycle between successful airborne hops.
    buffer=0;
    const speed=Math.hypot(velocity[0],velocity[2]),[f,s]=axes(driveYaw);
    const wish=normalize(add(scale(f,forward),scale(s,strafe)));
    const horizontal=[velocity[0],0,velocity[2]];
    const alignment=speed>0?limit(dot(scale(horizontal,1/speed),wish),0,1):0;
    const approach=groundSeconds-dt>=profile.approachSeconds;
    // Real above-sprint approach speed earns a bounded first-launch bonus.
    // Without an established grounded approach (held bunnyhops), preserve
    // momentum but do not multiply it on each subsequent contact.
    const excess=approach?Math.max(0,speed-250)*alignment:0;
    const horizontalBonus=Math.min(profile.launchHorizontalMax,excess*profile.launchGain);
    const verticalBonus=Math.min(profile.launchVerticalMax,excess*profile.launchGain*.4);
    const result=speed>0?add(velocity,scale(horizontal,horizontalBonus/speed)):[...velocity];
    result[1]=jumpImpulse+verticalBonus;groundSeconds=0;
    return {velocity:result,jump:true,approachSpeed:speed,alignment,bonus:horizontalBonus,verticalBonus};
  }
  return {step,reset};
}
