(function (root) {
  'use strict';

  var STEP = 1 / 120;
  var TAU = Math.PI * 2;
  var SHIP_RADIUS = 11;
  var SHOT_RADIUS = 2;
  var MAX_STEPS = 30;

  function number(value, fallback) {
    return typeof value === 'number' && isFinite(value) ? value : fallback;
  }

  function clamp(value, low, high) {
    return Math.max(low, Math.min(high, value));
  }

  function wrap(value, size) {
    value %= size;
    return value < 0 ? value + size : value;
  }

  function shortest(delta, size) {
    if (delta > size / 2) return delta - size;
    if (delta < -size / 2) return delta + size;
    return delta;
  }

  function copyRock(source, index) {
    return {
      id: source.id == null ? 'rock-' + index : String(source.id),
      x: number(source.x, 0), y: number(source.y, 0),
      vx: number(source.vx, 0), vy: number(source.vy, 0),
      r: Math.max(4, number(source.r, 18)),
      spin: number(source.spin, 0),
      angle: number(source.angle, 0)
    };
  }

  function create(sector) {
    sector = sector || {};
    var w = Math.max(1, number(sector.w, 800));
    var h = Math.max(1, number(sector.h, 600));
    var start = sector.ship || {};
    var rocks = (sector.rocks || []).map(copyRock);
    return {
      phase: rocks.length ? 'play' : 'win',
      w: w, h: h,
      shipStart: { x: wrap(number(start.x, w / 2), w), y: wrap(number(start.y, h / 2), h), angle: number(start.angle, 0) },
      ship: { x: wrap(number(start.x, w / 2), w), y: wrap(number(start.y, h / 2), h), vx: 0, vy: 0, angle: number(start.angle, 0), invulnerable: 0 },
      rocks: rocks,
      shots: [],
      score: 0,
      lives: Math.max(0, Math.floor(number(sector.lives, 3))),
      elapsed: 0,
      feedback: '',
      feedbackTime: 0,
      accumulator: 0,
      fireCooldown: 0,
      nextShotId: 1,
      nextRockId: rocks.length,
      seed: Math.floor(number(sector.seed, 0))
    };
  }

  function unitFromId(id) {
    var hash = 2166136261;
    for (var i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 16777619);
    return ((hash >>> 0) / 4294967296) * TAU;
  }

  function applyWell(body, well, state, scale) {
    if (!well) return;
    var dx = shortest(well.x - body.x, state.w);
    var dy = shortest(well.y - body.y, state.h);
    var distanceSquared = dx * dx + dy * dy;
    if (distanceSquared < 36) return;
    var strength = clamp(number(well.strength, 0), -1, 1);
    var force = strength * scale / Math.max(900, distanceSquared);
    body.vx += dx * force * STEP;
    body.vy += dy * force * STEP;
  }

  function addShot(state) {
    var ship = state.ship;
    var noseX = Math.cos(ship.angle);
    var noseY = Math.sin(ship.angle);
    state.shots.push({
      id: 'shot-' + state.nextShotId++, x: ship.x + noseX * 13, y: ship.y + noseY * 13,
      vx: ship.vx + noseX * 480, vy: ship.vy + noseY * 480, life: 1.1
    });
    state.fireCooldown = 0.14;
  }

  function splitRock(state, rock) {
    state.score += Math.round(100 * (rock.r / 12));
    if (rock.r < 18) return;
    var angle = unitFromId(rock.id + ':' + state.seed);
    var childRadius = Math.max(8, rock.r * 0.58);
    for (var sign = -1; sign <= 1; sign += 2) {
      var px = Math.cos(angle) * sign;
      var py = Math.sin(angle) * sign;
      state.rocks.push({
        id: 'rock-' + state.nextRockId++, x: wrap(rock.x + px * childRadius, state.w), y: wrap(rock.y + py * childRadius, state.h),
        vx: rock.vx + px * (70 + rock.r * 2), vy: rock.vy + py * (70 + rock.r * 2),
        r: childRadius, spin: rock.spin + sign * 2.4, angle: angle
      });
    }
  }

  function loseLife(state) {
    state.lives--;
    state.feedback = state.lives > 0 ? 'Hull hit — retry!' : 'Out of hull — retry';
    state.feedbackTime = 1.2;
    if (state.lives <= 0) {
      state.lives = 0;
      state.phase = 'loss';
      return;
    }
    state.ship.x = state.shipStart.x;
    state.ship.y = state.shipStart.y;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.angle = state.shipStart.angle;
    state.ship.invulnerable = 1;
  }

  function step(state, input) {
    var ship = state.ship;
    var turn = clamp(number(input.turn, 0), -1, 1);
    var thrust = clamp(number(input.thrust, 0), 0, 1);
    var well = input.well && isFinite(input.well.x) && isFinite(input.well.y) ? {
      x: wrap(input.well.x, state.w), y: wrap(input.well.y, state.h), strength: number(input.well.strength, 0)
    } : null;
    ship.angle += turn * 4.8 * STEP;
    ship.vx += Math.cos(ship.angle) * thrust * 300 * STEP;
    ship.vy += Math.sin(ship.angle) * thrust * 300 * STEP;
    applyWell(ship, well, state, 135000);
    var speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 360) { ship.vx *= 360 / speed; ship.vy *= 360 / speed; }
    ship.vx *= 0.995;
    ship.vy *= 0.995;
    ship.x = wrap(ship.x + ship.vx * STEP, state.w);
    ship.y = wrap(ship.y + ship.vy * STEP, state.h);
    ship.invulnerable = Math.max(0, ship.invulnerable - STEP);
    state.fireCooldown = Math.max(0, state.fireCooldown - STEP);
    if (input.fire && state.fireCooldown === 0) addShot(state);

    for (var r = 0; r < state.rocks.length; r++) {
      var rock = state.rocks[r];
      applyWell(rock, well, state, 95000);
      rock.x = wrap(rock.x + rock.vx * STEP, state.w);
      rock.y = wrap(rock.y + rock.vy * STEP, state.h);
      rock.angle += rock.spin * STEP;
    }
    for (var s = state.shots.length - 1; s >= 0; s--) {
      var shot = state.shots[s];
      shot.x = wrap(shot.x + shot.vx * STEP, state.w);
      shot.y = wrap(shot.y + shot.vy * STEP, state.h);
      shot.life -= STEP;
      if (shot.life <= 0) state.shots.splice(s, 1);
    }
    for (s = state.shots.length - 1; s >= 0; s--) {
      shot = state.shots[s];
      for (r = state.rocks.length - 1; r >= 0; r--) {
        rock = state.rocks[r];
        var dx = shortest(shot.x - rock.x, state.w), dy = shortest(shot.y - rock.y, state.h);
        if (dx * dx + dy * dy <= (rock.r + SHOT_RADIUS) * (rock.r + SHOT_RADIUS)) {
          state.shots.splice(s, 1);
          state.rocks.splice(r, 1);
          splitRock(state, rock);
          break;
        }
      }
    }
    if (!state.rocks.length) { state.phase = 'win'; state.feedback = 'Sector clear!'; state.feedbackTime = 2; return; }
    if (!ship.invulnerable) {
      for (r = 0; r < state.rocks.length; r++) {
        rock = state.rocks[r];
        dx = shortest(ship.x - rock.x, state.w); dy = shortest(ship.y - rock.y, state.h);
        if (dx * dx + dy * dy <= (rock.r + SHIP_RADIUS) * (rock.r + SHIP_RADIUS)) { loseLife(state); break; }
      }
    }
    state.elapsed += STEP;
    state.feedbackTime = Math.max(0, state.feedbackTime - STEP);
    if (!state.feedbackTime && state.phase === 'play') state.feedback = '';
  }

  function tick(state, input, dt) {
    if (!state || state.phase !== 'play') return state;
    input = input || {};
    dt = clamp(number(dt, STEP), 0, STEP * MAX_STEPS);
    state.accumulator = Math.min(STEP * MAX_STEPS, number(state.accumulator, 0) + dt);
    var count = 0;
    while (state.accumulator + 1e-10 >= STEP && count < MAX_STEPS && state.phase === 'play') {
      step(state, input);
      state.accumulator -= STEP;
      count++;
    }
    return state;
  }

  var api = { create: create, tick: tick, STEP: STEP };
  root.DebrisSim = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
}(typeof globalThis !== 'undefined' ? globalThis : this));
