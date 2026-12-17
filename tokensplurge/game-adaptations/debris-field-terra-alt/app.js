(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const canvas = $('game'), ctx = canvas.getContext('2d');
  const input = { turn: 0, thrust: 0, fire: false, well: null };
  const active = { left: new Set(), right: new Set(), thrust: new Set(), fire: new Set() }, wells = new Map();
  let sectors = [], sectorIndex = 0, state = null, running = false, last = 0, accumulator = 0;
  const ready = () => Array.isArray(window.DebrisSectors) && window.DebrisSim && typeof DebrisSim.create === 'function' && typeof DebrisSim.tick === 'function';
  function setControls() { input.turn = (active.right.size ? 1 : 0) - (active.left.size ? 1 : 0); input.thrust = active.thrust.size ? 1 : 0; input.fire = active.fire.size > 0; }
  function press(action, source) { active[action].add(source); setControls(); }
  function release(action, source) { active[action].delete(source); setControls(); }
  function refreshWell() { const last = Array.from(wells.values()).pop(); input.well = last || null; }
  function clearInputs() { Object.values(active).forEach(set => set.clear()); wells.clear(); input.well = null; setControls(); }
  function sector() { return sectors[sectorIndex]; }
  function syncHud() { const s = state || {}; $('score').textContent = String(s.score || 0).padStart(4, '0'); $('lives').textContent = '◆ '.repeat(Math.max(0, s.lives ?? sector()?.lives ?? 0)).trim() || '—'; }
  function load(n = 0) {
    if (!ready()) return;
    sectors = window.DebrisSectors; sectorIndex = (n + sectors.length) % sectors.length;
    state = DebrisSim.create(sector()); accumulator = 0;
    $('sectorName').textContent = sector().name || `SECTOR ${sectorIndex + 1}`;
    $('guide').textContent = sector().guide || sector().objective || 'Clear the field.';
    $('status').textContent = `SECTOR ${sectorIndex + 1} / ${sectors.length}`; $('retry').disabled = false; syncHud();
  }
  function start() { if (!ready()) return; if (!state) load(); running = true; $('overlay').classList.add('hidden'); $('status').textContent = 'RUN ACTIVE'; last = performance.now(); requestAnimationFrame(frame); canvas.focus?.(); }
  function end(kind) { running = false; $('overlay').classList.remove('hidden'); const win = kind === 'win'; $('overlay').innerHTML = `<p class="eyebrow">${win ? 'SECTOR CLEARED' : 'HULL LOST'}</p><h2>${win ? 'Field quiet.' : 'Try a cleaner line.'}</h2><p>${win && sectorIndex + 1 < sectors.length ? 'Next encounter is armed.' : 'Reset and fly again.'}</p><button id="again" class="primary">${win && sectorIndex + 1 < sectors.length ? 'NEXT SECTOR' : 'RETRY RUN'}</button>`; $('again').onclick = () => { load(win && sectorIndex + 1 < sectors.length ? sectorIndex + 1 : sectorIndex); start(); }; }
  function frame(now) { if (!running) return; accumulator += Math.min(.08, (now - last) / 1000); last = now; while (accumulator >= 1 / 120) { DebrisSim.tick(state, input, 1 / 120); accumulator -= 1 / 120; } draw(); syncHud(); if (state.phase === 'win' || state.phase === 'loss') { end(state.phase); return; } requestAnimationFrame(frame); }
  function poly(points, close = true) { ctx.beginPath(); points.forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p)); if (close) ctx.closePath(); ctx.stroke(); }
  function draw() { const w = canvas.width, h = canvas.height, s = state; ctx.fillStyle = '#050a13'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#263d58'; for (let i = 0; i < 70; i++) ctx.fillRect((i * 137) % w, (i * 83) % h, 1, 1); if (!s) return;
    if (input.well) { ctx.strokeStyle = '#69f4df55'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(input.well.x, input.well.y, 46 + Math.sin(performance.now() / 100) * 4, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = '#69f4df'; ctx.font = '11px system-ui'; ctx.fillText('WELL', input.well.x + 10, input.well.y - 10); }
    (s.shots || []).forEach(b => { ctx.fillStyle = '#f5fbff'; ctx.fillRect(b.x - 2, b.y - 2, 4, 4); });
    (s.rocks || []).forEach(r => { ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.angle || 0); ctx.strokeStyle = r.r > 22 ? '#ff775e' : '#ffbd6b'; ctx.lineWidth = 2; const p = []; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = r.r * (.76 + ((i * 17) % 21) / 100); p.push([Math.cos(a) * q, Math.sin(a) * q]); } poly(p); ctx.restore(); if (sectorIndex === 0 && r.r >= 40) { ctx.strokeStyle = '#69f4df'; ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.arc(r.x, r.y, r.r + 13, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = '#69f4df'; ctx.font = '800 10px system-ui'; ctx.fillText('FIRST SHOT', r.x - 28, r.y - r.r - 20); } });
    if (s.ship) { const q = s.ship; ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.angle || 0); ctx.strokeStyle = q.invulnerable > 0 ? '#69f4df' : '#eaf5ff'; ctx.lineWidth = 2; poly([[15, 0], [-10, 9], [-5, 0], [-10, -9]]); if (input.thrust) { ctx.strokeStyle = '#69f4df'; poly([[-7, 4], [-17, 0], [-7, -4]]); } ctx.restore(); }
    if (s.feedback) { ctx.fillStyle = '#ff775e'; ctx.font = '800 18px system-ui'; ctx.textAlign = 'center'; ctx.fillText(s.feedback, w / 2, 38); ctx.textAlign = 'left'; }
  }
  function coordinate(e) { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * canvas.width / r.width, y: (e.clientY - r.top) * canvas.height / r.height }; }
  function updateWell(e) { const samples = e.getCoalescedEvents ? e.getCoalescedEvents() : [e], sample = samples[samples.length - 1] || e; wells.delete(e.pointerId); wells.set(e.pointerId, { ...coordinate(sample), strength: 1 }); refreshWell(); }
  function dropWell(e) { wells.delete(e.pointerId); refreshWell(); if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId); }
  canvas.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button === 0) { canvas.setPointerCapture(e.pointerId); updateWell(e); } });
  canvas.addEventListener('pointermove', e => { if (canvas.hasPointerCapture(e.pointerId)) updateWell(e); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => canvas.addEventListener(type, dropWell));
  document.querySelectorAll('[data-control]').forEach(b => { const action = b.dataset.control, source = e => `button:${e.pointerId}`; const down = e => { if (e.pointerType === 'mouse' && e.button !== 0) return; e.preventDefault(); b.setPointerCapture(e.pointerId); press(action, source(e)); }; const up = e => { release(action, source(e)); if (b.hasPointerCapture(e.pointerId)) b.releasePointerCapture(e.pointerId); }; b.addEventListener('pointerdown', down); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => b.addEventListener(type, up)); });
  const keys = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'thrust', KeyW: 'thrust', Space: 'fire' };
  addEventListener('keydown', e => { if (keys[e.code]) { e.preventDefault(); press(keys[e.code], `key:${e.code}`); } }); addEventListener('keyup', e => { if (keys[e.code]) release(keys[e.code], `key:${e.code}`); });
  addEventListener('blur', clearInputs); document.addEventListener('visibilitychange', () => { if (document.hidden) clearInputs(); });
  $('launch').onclick = () => { $('gameWrap').scrollIntoView({ behavior: 'smooth', block: 'center' }); start(); }; $('overlayStart').onclick = start; $('retry').onclick = () => { load(sectorIndex); start(); }; $('how').onclick = () => $('instructions').scrollIntoView({ behavior: 'smooth' });
  if (ready()) load(); else { $('status').textContent = 'CONTRACT ERROR'; $('overlay').innerHTML = '<p class="eyebrow">FLIGHT CONSOLE</p><h2>Module contract unavailable.</h2><p>Reload this local page with its required engine and sector scripts.</p>'; }
})();
