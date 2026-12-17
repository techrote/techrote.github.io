(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const canvas = $('game'), ctx = canvas.getContext('2d');
  const overlay = $('overlay'), action = $('action'), restart = $('restart');
  const panelKicker = $('panel-kicker'), panelTitle = $('panel-title'), panelCopy = $('panel-copy');
  const keys = new Set(), touch = { turn: 0, thrust: 0, strafe: 0, brake: false };
  const W = 960, H = 600, step = 1 / 120;
  let state, courseIndex = 0, running = false, accumulator = 0, last = 0, animation = 0, cue = '', stars = [], actionArmed = false;
  const physics = globalThis.GamePhysics, courses = globalThis.GameCourses;

  for (let i = 0; i < 115; i++) stars.push({ x: (i * 179) % W, y: (i * 97) % H, a: .18 + ((i * 47) % 60) / 100, r: i % 9 ? 1 : 1.6 });
  function moduleProblem() {
    panelKicker.textContent = 'FLIGHT COMPUTER OFFLINE'; panelTitle.textContent = 'MODULES NOT READY';
    panelCopy.textContent = 'The docking engine and mission courses must load before this simulator can begin.';
    action.hidden = true; overlay.hidden = false; $('cue').textContent = 'WAITING FOR MISSION MODULES';
  }
  if (!physics || typeof physics.create !== 'function' || typeof physics.step !== 'function' || !Array.isArray(courses) || !courses.length) { moduleProblem(); return; }

  function currentCourse() { return courses[courseIndex]; }
  function clearInputs() {
    keys.clear(); touch.turn = 0; touch.thrust = 0; touch.strafe = 0; touch.brake = false;
    document.querySelectorAll('[data-control].active').forEach(button => button.classList.remove('active'));
  }
  function failureText(reason) {
    return ({
      'dock-too-fast': 'Closing speed exceeded the capture limit. Brake earlier and match the port’s drift.',
      'dock-misaligned': 'The docking rings were not square. Rotate onto the gold approach axis before contact.',
      'debris-impact': 'Debris impact detected. Use the clear lane and make smaller lateral corrections.'
    })[reason] || 'Reset your approach. Slow down, align, and match the port drift.';
  }
  function titleCasePhase() { return `MISSION ${String(courseIndex + 1).padStart(2, '0')}`; }
  function setOverlay(kind, reason = '') {
    actionArmed = false;
    overlay.hidden = false;
    if (kind === 'start') {
      panelKicker.textContent = 'PRECISION RCS DOCKING'; panelTitle.textContent = currentCourse().title || 'READY TO DOCK?';
      panelCopy.textContent = currentCourse().objective || 'Match the port’s drift, face its approach line, and make contact gently.'; action.innerHTML = 'START MISSION <span>→</span>';
    } else if (kind === 'loss') {
      panelKicker.textContent = 'HULL INTEGRITY COMPROMISED'; panelTitle.textContent = 'DOCKING FAILED';
      panelCopy.textContent = failureText(reason); action.innerHTML = 'RETRY MISSION <span>↻</span>';
    } else if (kind === 'win' && courseIndex < courses.length - 1) {
      panelKicker.textContent = 'CAPTURE CONFIRMED'; panelTitle.textContent = 'PORT SECURED';
      panelCopy.textContent = 'Excellent control. The next flight adds another variable.'; action.innerHTML = 'NEXT MISSION <span>→</span>';
    } else {
      panelKicker.textContent = 'SALVAGE COMPLETE'; panelTitle.textContent = 'ALL PORTS SECURED';
      panelCopy.textContent = 'Three clean approaches. Replay the course whenever you are ready.'; action.innerHTML = 'REPLAY FROM START <span>↻</span>';
    }
  }
  function loadCourse(index) {
    clearInputs(); courseIndex = index; state = physics.create(currentCourse()); accumulator = 0; running = false;
    $('mission-label').textContent = titleCasePhase(); $('mission-title').textContent = currentCourse().title || 'DOCKING RUN';
    setOverlay('start'); render();
  }
  function start() { clearInputs(); overlay.hidden = true; running = true; cue = 'MATCH DRIFT · ENTER ON THE GOLD AXIS'; last = performance.now(); if (!animation) animation = requestAnimationFrame(frame); }
  function input() {
    const left = keys.has('ArrowLeft') || keys.has('KeyA'), right = keys.has('ArrowRight') || keys.has('KeyD');
    const up = keys.has('ArrowUp') || keys.has('KeyW'), down = keys.has('ArrowDown') || keys.has('KeyS');
    const strafeLeft = keys.has('KeyQ'), strafeRight = keys.has('KeyE');
    return { turn: touch.turn || (right ? 1 : left ? -1 : 0), thrust: touch.thrust || (up ? 1 : down ? -1 : 0), strafe: touch.strafe || (strafeRight ? 1 : strafeLeft ? -1 : 0), brake: touch.brake || keys.has('Space') };
  }
  function updateCue() {
    if (!state || state.phase !== 'play') return;
    const angle = Math.abs(state.angleError || 0) * 57.2958, speed = state.relativeSpeed || 0;
    cue = speed > currentCourse().maxSpeed ? 'BRAKE: RELATIVE SPEED TOO HIGH' : angle > currentCourse().maxAngle * 57.2958 ? 'ROTATE: ALIGN WITH PORT AXIS' : 'APPROACH WINDOW GREEN · HOLD COURSE';
  }
  function frame(now) {
    animation = requestAnimationFrame(frame);
    const elapsed = Math.min(.05, (now - last) / 1000); last = now;
    if (running) {
      accumulator += elapsed;
      while (accumulator >= step) { physics.step(state, input(), step); accumulator -= step; }
      updateCue();
      if (state.phase === 'loss') { running = false; clearInputs(); setOverlay('loss', state.reason); }
      if (state.phase === 'win') { running = false; clearInputs(); setOverlay('win'); }
    }
    render();
  }
  const wrap = a => { a %= Math.PI * 2; return a > Math.PI ? a - Math.PI * 2 : a < -Math.PI ? a + Math.PI * 2 : a; };
  function line(x1, y1, x2, y2, color, width = 1) { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
  function drawPort(p) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    ctx.strokeStyle = '#ffcd65'; ctx.lineWidth = 3; ctx.shadowColor = '#ffcd65'; ctx.shadowBlur = 10;
    ctx.strokeRect(-7, -p.r, 14, p.r * 2); ctx.beginPath(); ctx.moveTo(-26, -p.r - 11); ctx.lineTo(-7, -p.r); ctx.lineTo(-26, p.r + 11); ctx.lineTo(-7, p.r); ctx.stroke();
    ctx.restore(); ctx.shadowBlur = 0;
    ctx.save(); ctx.setLineDash([5, 9]); line(p.x, p.y, p.x + Math.cos(p.angle) * 250, p.y + Math.sin(p.angle) * 250, '#ffcd654d'); ctx.restore();
  }
  function drawShip(s) {
    const active = input(); ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.angle); ctx.shadowColor = '#65f5f5'; ctx.shadowBlur = 9;
    ctx.fillStyle = '#dffcff'; ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(-10, 10); ctx.lineTo(-5, 0); ctx.lineTo(-10, -10); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#46e8ef'; ctx.fillRect(-5, -3, 7, 6);
    ctx.fillStyle = '#ff8a61'; if (active.thrust > 0) ctx.fillRect(-18, -3, 10, 6); if (active.thrust < 0) ctx.fillRect(12, -3, 8, 6); if (active.strafe) ctx.fillRect(-3, active.strafe > 0 ? -15 : 10, 5, 6); ctx.restore();
  }
  function render() {
    ctx.clearRect(0, 0, W, H); ctx.fillStyle = '#030812'; ctx.fillRect(0, 0, W, H);
    stars.forEach((s, i) => { ctx.globalAlpha = s.a; ctx.fillStyle = i % 11 ? '#c4ebff' : '#6de9ed'; ctx.fillRect(s.x, s.y, s.r, s.r); }); ctx.globalAlpha = 1;
    if (!state) return;
    const p = state.port, s = state.ship;
    if (p && s) {
      ctx.fillStyle = '#173251'; ctx.fillRect(p.x + 14, p.y - 100, 35, 200); ctx.strokeStyle = '#4c7189'; ctx.strokeRect(p.x + 14, p.y - 100, 35, 200);
      (state.debris || []).forEach(d => { ctx.fillStyle = '#45566b'; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#8294a4'; ctx.stroke(); });
      drawPort(p); const rvx = s.vx - p.vx, rvy = s.vy - p.vy; line(s.x, s.y, s.x + rvx * 1.6, s.y + rvy * 1.6, '#58e7ed77', 2); drawShip(s);
    }
    const speed = state.relativeSpeed || 0, align = Math.abs(state.angleError || 0) * 57.2958, range = p && s ? Math.hypot(s.x - p.x, s.y - p.y) : 0;
    $('speed').textContent = speed.toFixed(1); $('align').textContent = `${align.toFixed(1)}°`; $('range').textContent = range.toFixed(0); $('fuel').textContent = `${Math.ceil(state.fuel || 0)}%`;
    $('fuel-bar').style.width = `${Math.max(0, Math.min(100, state.fuel || 0))}%`;
    $('speed-state').textContent = speed <= currentCourse().maxSpeed ? 'CAPTURE SAFE' : `LIMIT ${currentCourse().maxSpeed}`;
    $('align-state').textContent = align <= currentCourse().maxAngle * 57.2958 ? 'SQUARE' : 'ADJUST'; $('range-state').textContent = range < 100 ? 'FINAL APPROACH' : 'CLOSING';
    $('cue').textContent = cue || 'AWAITING PILOT'; $('status').textContent = state.phase === 'play' ? 'RCS ACTIVE' : 'AWAITING PILOT';
  }
  action.addEventListener('pointerdown', () => { actionArmed = !overlay.hidden; });
  action.addEventListener('click', event => {
    const keyboard = event.detail === 0;
    if (!keyboard && !actionArmed) return;
    actionArmed = false;
    if (state.phase === 'win') { loadCourse(courseIndex === courses.length - 1 ? 0 : courseIndex + 1); start(); } else { if (state.phase === 'loss') state = physics.create(currentCourse()); start(); }
  });
  restart.addEventListener('click', () => loadCourse(courseIndex));
  window.addEventListener('keydown', e => { if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault(); keys.add(e.code); if ((e.code === 'Enter' || e.code === 'Space') && !running && !e.repeat) action.click(); });
  window.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur', clearInputs);
  document.querySelectorAll('[data-control]').forEach(button => {
    const control = button.dataset.control, value = control === 'brake' ? true : Number(button.dataset.value);
    const set = on => { touch[control] = on ? value : (control === 'brake' ? false : 0); button.classList.toggle('active', on); };
    button.addEventListener('pointerdown', e => { e.preventDefault(); button.setPointerCapture(e.pointerId); set(true); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => button.addEventListener(type, () => set(false)));
  });
  loadCourse(0); animation = requestAnimationFrame(frame);
})();
