(function (root) {
  'use strict';

  // Deliberately small, deterministic simulation: all values are world units / seconds.
  var TICK = 1 / 120, MAX_DT = 0.25, MAX_STEPS = 240;
  var SHIP_R = 10, MAX_SPEED = 420, MAX_OMEGA = 5.5;
  var THRUST = 92, STRAFE = 72, TURN = 4.0, BRAKE = 3.8;
  var WALL_RESTITUTION = 0.72, DEBRIS_RESTITUTION = 0.82;

  function finite(n, fallback) { return Number.isFinite(n) ? n : fallback; }
  function number(n, lo, hi, fallback) { return Math.max(lo, Math.min(hi, finite(n, fallback))); }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function wrap(a) { a = (a + Math.PI) % (Math.PI * 2); return a < 0 ? a + Math.PI : a - Math.PI; }
  function copyBody(b, radius) {
    b = b || {};
    return { x: finite(b.x, 0), y: finite(b.y, 0), vx: finite(b.vx, 0), vy: finite(b.vy, 0),
      angle: finite(b.angle, 0), omega: finite(b.omega, 0), r: number(b.r, 1, 100, radius) };
  }
  function limitVelocity(b) {
    var speed = Math.hypot(b.vx, b.vy);
    if (speed > MAX_SPEED) { b.vx *= MAX_SPEED / speed; b.vy *= MAX_SPEED / speed; }
  }
  function bounceWalls(b, state) {
    var hit = false, w = state.width, h = state.height, r = b.r;
    if (b.x < r) { b.x = r; if (b.vx < 0) b.vx = -b.vx * WALL_RESTITUTION; hit = true; }
    if (b.x > w - r) { b.x = w - r; if (b.vx > 0) b.vx = -b.vx * WALL_RESTITUTION; hit = true; }
    if (b.y < r) { b.y = r; if (b.vy < 0) b.vy = -b.vy * WALL_RESTITUTION; hit = true; }
    if (b.y > h - r) { b.y = h - r; if (b.vy > 0) b.vy = -b.vy * WALL_RESTITUTION; hit = true; }
    return hit;
  }
  // Time of impact for two swept discs. Infinity means no contact during this segment.
  function sweptHit(a, b, dt, radius) {
    var px = a.x - b.x, py = a.y - b.y, vx = a.vx - b.vx, vy = a.vy - b.vy;
    var c = px * px + py * py - radius * radius;
    if (c <= 0) return 0;
    var q = vx * vx + vy * vy;
    if (q < 1e-12) return Infinity;
    var d = px * vx + py * vy;
    if (d >= 0) return Infinity;
    var disc = d * d - q * c;
    if (disc < 0) return Infinity;
    var t = (-d - Math.sqrt(disc)) / q;
    return t >= 0 && t <= dt ? t : Infinity;
  }
  function derive(state) {
    var s = state.ship, p = state.port;
    state.relativeSpeed = Math.hypot(s.vx - p.vx, s.vy - p.vy);
    state.angleError = Math.abs(wrap(s.angle - p.angle));
  }
  function lose(state, reason) { state.phase = 'loss'; state.reason = reason; derive(state); }
  function capture(state) {
    derive(state);
    if (state.relativeSpeed <= state.maxSpeed && state.angleError <= state.maxAngle) {
      state.phase = 'win'; state.reason = 'docked';
    } else {
      state.phase = 'loss';
      state.reason = state.relativeSpeed > state.maxSpeed ? 'dock-too-fast' : 'dock-misaligned';
    }
  }
  function advance(b, dt) { b.x += b.vx * dt; b.y += b.vy * dt; }
  function integrate(state, input, dt) {
    var ship = state.ship, port = state.port, debris = state.debris;
    var turn = number(input.turn, -1, 1, 0), thrust = number(input.thrust, -1, 1, 0), strafe = number(input.strafe, -1, 1, 0);
    var fuelUse = (Math.abs(turn) * 1.5 + Math.abs(thrust) * 5 + Math.abs(strafe) * 4 + (input.brake ? 1.25 : 0)) * dt;
    var powered = state.fuel > 0;
    if (powered) {
      var f = Math.min(1, state.fuel / Math.max(fuelUse, 1e-12));
      var ca = Math.cos(ship.angle), sa = Math.sin(ship.angle);
      ship.vx += (ca * thrust * THRUST + -sa * strafe * STRAFE) * dt * f;
      ship.vy += (sa * thrust * THRUST + ca * strafe * STRAFE) * dt * f;
      ship.omega += turn * TURN * dt * f;
      state.fuel = Math.max(0, state.fuel - fuelUse);
    }
    if (input.brake) { ship.vx *= Math.exp(-BRAKE * dt); ship.vy *= Math.exp(-BRAKE * dt); ship.omega *= Math.exp(-6 * dt); }
    ship.omega = clamp(ship.omega, -MAX_OMEGA, MAX_OMEGA);
    ship.angle = wrap(ship.angle + ship.omega * dt);
    limitVelocity(ship);

    // Find the earliest swept contact. This avoids skipping small debris at high closing speed.
    var hitTime = sweptHit(ship, port, dt, ship.r + port.r), hitKind = 'port', hitBody = port, i, t;
    for (i = 0; i < debris.length; i++) {
      t = sweptHit(ship, debris[i], dt, ship.r + debris[i].r);
      if (t < hitTime) { hitTime = t; hitKind = 'debris'; hitBody = debris[i]; }
    }
    if (hitTime !== Infinity) {
      advance(ship, hitTime); advance(port, hitTime); for (i = 0; i < debris.length; i++) advance(debris[i], hitTime);
      if (hitKind === 'port') { capture(state); return; }
      // Resolve normal impulse before declaring loss so collision traces retain physical response.
      var nx = ship.x - hitBody.x, ny = ship.y - hitBody.y, len = Math.hypot(nx, ny) || 1;
      nx /= len; ny /= len;
      var rel = (ship.vx - hitBody.vx) * nx + (ship.vy - hitBody.vy) * ny;
      if (rel < 0) { ship.vx -= (1 + DEBRIS_RESTITUTION) * rel * nx; ship.vy -= (1 + DEBRIS_RESTITUTION) * rel * ny; }
      lose(state, 'debris-impact'); return;
    }
    advance(ship, dt); advance(port, dt); for (i = 0; i < debris.length; i++) advance(debris[i], dt);
    bounceWalls(ship, state); bounceWalls(port, state); for (i = 0; i < debris.length; i++) bounceWalls(debris[i], state);
    derive(state);
  }
  function create(course) {
    course = course || {};
    var state = {
      width: number(course.width, 80, 10000, 960), height: number(course.height, 80, 10000, 600),
      ship: copyBody(course.ship, SHIP_R), port: copyBody(course.port, 18), debris: [],
      fuel: number(course.fuel, 0, 10000, 100), maxSpeed: number(course.maxSpeed, 0.1, MAX_SPEED, 24),
      maxAngle: number(course.maxAngle, 0.001, Math.PI, 0.22), phase: 'play', reason: null,
      relativeSpeed: 0, angleError: 0
    };
    var ds = Array.isArray(course.debris) ? course.debris : [];
    for (var i = 0; i < Math.min(ds.length, 64); i++) state.debris.push(copyBody(ds[i], 12));
    limitVelocity(state.ship); limitVelocity(state.port); for (i = 0; i < state.debris.length; i++) limitVelocity(state.debris[i]);
    bounceWalls(state.ship, state); bounceWalls(state.port, state); for (i = 0; i < state.debris.length; i++) bounceWalls(state.debris[i], state);
    derive(state); return state;
  }
  function step(state, input, dt) {
    if (!state || !state.ship || !state.port || state.phase !== 'play') return state;
    input = input || {}; dt = number(dt, 0, MAX_DT, 0);
    var slices = Math.min(MAX_STEPS, Math.max(1, Math.ceil(dt / TICK)));
    var slice = slices ? dt / slices : 0;
    for (var i = 0; i < slices && state.phase === 'play'; i++) integrate(state, input, slice);
    return state;
  }
  var api = { create: create, step: step };
  root.GamePhysics = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
