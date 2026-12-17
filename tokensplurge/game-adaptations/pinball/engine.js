/* Deterministic, DOM-free pinball simulation. */
(function (root) {
  'use strict';
  var FIXED = 1 / 120, MAX_FRAME = 0.2, MAX_TICKS = 24, GRAVITY = 700;
  var MAX_SPEED = 1350, BALL_R = 7, EPS = 1e-7;
  function n(v, fallback) { return typeof v === 'number' && isFinite(v) ? v : fallback; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function copyPoint(p) { return { x: n(p && p.x, 240), y: n(p && p.y, 90) }; }
  function cloneCourse(c) {
    c = c || {};
    return {
      id: c.id || 'table', width: clamp(n(c.width, 480), 80, 2000), height: clamp(n(c.height, 720), 80, 3000),
      spawn: copyPoint(c.spawn), drainY: n(c.drainY, n(c.height, 720) + 12), goalScore: Math.max(0, n(c.goalScore, 5000)), balls: clamp(Math.floor(n(c.balls, 3)), 1, 99),
      walls: (c.walls || []).map(function (w) { return { ax:n(w.ax,0), ay:n(w.ay,0), bx:n(w.bx,0), by:n(w.by,0) }; }),
      bumpers: (c.bumpers || []).map(function (b) { return { x:n(b.x,240), y:n(b.y,250), r:clamp(n(b.r,18),2,100), points:Math.max(0,Math.floor(n(b.points,100))) }; }),
      targets: (c.targets || []).map(function (t, i) { return { id:t.id == null ? String(i) : String(t.id), x:n(t.x,240), y:n(t.y,300), r:clamp(n(t.r,12),2,80), points:Math.max(0,Math.floor(n(t.points,250))) }; }),
      flippers: (c.flippers || []).map(function (f, i) { return { id:f.id == null ? String(i) : String(f.id), x:n(f.x,240), y:n(f.y,610), length:clamp(n(f.length,72),12,180), rest:n(f.rest,0), active:n(f.active,0) }; })
    };
  }
  function makeBall(course) { return { x:clamp(course.spawn.x, BALL_R, course.width-BALL_R), y:clamp(course.spawn.y, BALL_R, course.height-BALL_R), vx:0, vy:0, r:BALL_R }; }
  function create(course) {
    var c = cloneCourse(course);
    return { course:c, ball:makeBall(c), flippers:c.flippers.map(function(f){ return {id:f.id,x:f.x,y:f.y,length:f.length,angle:f.rest,_omega:0}; }), score:0, balls:c.balls, phase:'ready', tilt:0, tiltLock:0, targetHits:{}, _acc:0 };
  }
  function capSpeed(b) { var s=Math.hypot(b.vx,b.vy); if (s > MAX_SPEED) { b.vx*=MAX_SPEED/s; b.vy*=MAX_SPEED/s; } }
  function separateCircle(b, x, y, r, restitution, boost) {
    var dx=b.x-x, dy=b.y-y, d=Math.hypot(dx,dy), want=b.r+r;
    if (d >= want) return false;
    var nx=d > EPS ? dx/d : 0, ny=d > EPS ? dy/d : -1;
    b.x=x+nx*(want+0.01); b.y=y+ny*(want+0.01);
    var vn=b.vx*nx+b.vy*ny;
    if (vn < 0) { b.vx-=(1+restitution)*vn*nx; b.vy-=(1+restitution)*vn*ny; }
    if (boost) { b.vx+=nx*boost; b.vy+=ny*boost; }
    return true;
  }
  function segment(b, ax, ay, bx, by, radius, vx, vy) {
    var dx=bx-ax, dy=by-ay, len2=dx*dx+dy*dy;
    if (len2 < EPS) return separateCircle(b,ax,ay,radius,.72,0);
    var t=clamp(((b.x-ax)*dx+(b.y-ay)*dy)/len2,0,1), cx=ax+dx*t, cy=ay+dy*t;
    var ex=b.x-cx, ey=b.y-cy, d=Math.hypot(ex,ey), want=b.r+radius;
    if (d >= want) return false;
    var nx=d>EPS ? ex/d : -dy/Math.sqrt(len2), ny=d>EPS ? ey/d : dx/Math.sqrt(len2);
    b.x=cx+nx*(want+0.01); b.y=cy+ny*(want+0.01);
    var rvx=b.vx-vx, rvy=b.vy-vy, vn=rvx*nx+rvy*ny;
    if(vn < 0) { b.vx-=(1.6)*vn*nx; b.vy-=(1.6)*vn*ny; }
    return true;
  }
  function moveFlippers(s, input, dt) {
    s.flippers.forEach(function(f, i) {
      var spec=s.course.flippers[i], pressed=(i===0 ? input.left : i===1 ? input.right : false) && s.tiltLock<=0;
      var target=pressed ? spec.active : spec.rest, delta=target-f.angle, limit=22*dt;
      delta=clamp(delta,-limit,limit); f.angle+=delta; f._omega=delta/dt;
    });
  }
  function collide(s) {
    var b=s.ball, c=s.course, i;
    if (b.x < b.r) { b.x=b.r; if(b.vx<0)b.vx=-b.vx*.72; }
    if (b.x > c.width-b.r) { b.x=c.width-b.r; if(b.vx>0)b.vx=-b.vx*.72; }
    if (b.y < b.r) { b.y=b.r; if(b.vy<0)b.vy=-b.vy*.72; }
    for(i=0;i<c.walls.length;i++) segment(b,c.walls[i].ax,c.walls[i].ay,c.walls[i].bx,c.walls[i].by,2,0,0);
    for(i=0;i<c.bumpers.length;i++) if(separateCircle(b,c.bumpers[i].x,c.bumpers[i].y,c.bumpers[i].r,1,115)) s.score+=c.bumpers[i].points;
    for(i=0;i<c.targets.length;i++) { var t=c.targets[i]; if(!s.targetHits[t.id] && separateCircle(b,t.x,t.y,t.r,.82,45)) { s.targetHits[t.id]=true; s.score+=t.points; } }
    for(i=0;i<s.flippers.length;i++) { var f=s.flippers[i], ex=f.x+Math.cos(f.angle)*f.length, ey=f.y+Math.sin(f.angle)*f.length, midx=f.x+(ex-f.x)*.5, midy=f.y+(ey-f.y)*.5; segment(b,f.x,f.y,ex,ey,6,-f._omega*(midy-f.y),f._omega*(midx-f.x)); }
    capSpeed(b);
  }
  function tick(s, input) {
    var c=s.course, b=s.ball, nudge=clamp(n(input.nudge,0),-1,1);
    s.tiltLock=Math.max(0,s.tiltLock-FIXED); s.tilt=Math.max(0,s.tilt-FIXED*.22);
    s.tilt+=Math.abs(nudge)*FIXED*.42;
    if(s.tilt>=1) { s.tilt=0; s.tiltLock=3; }
    moveFlippers(s,input,FIXED);
    if(s.phase==='ready') { b.x=clamp(c.spawn.x,b.r,c.width-b.r); b.y=clamp(c.spawn.y,b.r,c.height-b.r); b.vx=0;b.vy=0; if(input.launch) { s.phase='play'; b.vy=-975; b.vx=nudge*90; } return; }
    if(s.phase!=='play') return;
    var speed=Math.hypot(b.vx,b.vy), steps=clamp(Math.ceil((speed*FIXED)/(b.r*.42)),1,8), h=FIXED/steps;
    for(var k=0;k<steps;k++) { b.vx+=nudge*260*h; b.vy+=GRAVITY*h; b.x+=b.vx*h; b.y+=b.vy*h; collide(s); if(b.y>c.drainY+b.r) break; }
    if(b.y>c.drainY+b.r) { s.balls--; if(s.balls<=0) s.phase='loss'; else { s.phase='ready'; s.ball=makeBall(c); } }
    if(s.phase==='play' && s.score>=c.goalScore) s.phase='win';
  }
  function step(s, input, dt) {
    if(!s || !s.course || !s.ball) return s;
    input=input||{}; dt=clamp(n(dt,0),0,MAX_FRAME); s._acc=clamp(n(s._acc,0)+dt,0,MAX_FRAME);
    var count=0; while(s._acc+1e-10>=FIXED && count++<MAX_TICKS) { tick(s,input); s._acc-=FIXED; }
    if(count>=MAX_TICKS) s._acc=0;
    return s;
  }
  var api={create:create,step:step}; root.GamePhysics=api; if(typeof module!=='undefined'&&module.exports) module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
