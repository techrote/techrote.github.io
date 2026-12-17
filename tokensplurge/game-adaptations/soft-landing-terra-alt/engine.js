/* Fixed-step, dependency-free lander simulation. */
(function (root) {
  'use strict';

  var STEP = 1 / 120;
  var TURN_RATE = 2.7;
  var FUEL_BURN = 18;
  var EPSILON = 1e-9;

  function clamp(value, low, high) {
    return Math.max(low, Math.min(high, Number.isFinite(value) ? value : 0));
  }

  function wrap(angle) {
    angle = (Number.isFinite(angle) ? angle : 0) % (Math.PI * 2);
    return angle > Math.PI ? angle - Math.PI * 2 : angle < -Math.PI ? angle + Math.PI * 2 : angle;
  }

  function groundAt(terrain, x) {
    if (x < terrain[0].x || x > terrain[terrain.length - 1].x) return null;
    for (var i = 1; i < terrain.length; i++) {
      var right = terrain[i];
      if (x <= right.x) {
        var left = terrain[i - 1];
        var span = right.x - left.x;
        return span === 0 ? right.y : left.y + (right.y - left.y) * ((x - left.x) / span);
      }
    }
    return terrain[terrain.length - 1].y;
  }

  function end(state, phase, reason) {
    state.phase = phase;
    state.reason = reason;
    return state;
  }

  function crashReason(ship, safe) {
    if (Math.abs(ship.vy) > safe.vy) return 'too-fast';
    if (Math.abs(ship.vx) > safe.vx) return 'too-much-drift';
    if (Math.abs(wrap(ship.angle)) > safe.angle) return 'too-tilted';
    return 'missed-pad';
  }

  function create(mission) {
    if (!mission || !mission.ship || !Array.isArray(mission.terrain) || mission.terrain.length < 2 || !mission.pad || !mission.safe) {
      throw new TypeError('A mission needs ship, terrain, pad, and safe values.');
    }
    var terrain = mission.terrain.map(function (point) { return { x: point.x, y: point.y }; }).sort(function (a, b) { return a.x - b.x; });
    for (var i = 1; i < terrain.length; i++) {
      if (!(terrain[i].x > terrain[i - 1].x)) throw new RangeError('Terrain x coordinates must be strictly increasing.');
    }
    var copiedMission = Object.assign({}, mission, {
      ship: Object.assign({}, mission.ship),
      terrain: terrain,
      pad: Object.assign({}, mission.pad),
      safe: Object.assign({}, mission.safe)
    });
    return {
      phase: 'flight',
      reason: null,
      ship: {
        x: mission.ship.x, y: mission.ship.y,
        vx: mission.ship.vx, vy: mission.ship.vy,
        angle: wrap(mission.ship.angle)
      },
      remainingFuel: Math.max(0, mission.fuel),
      input: { steer: 0, burn: 0 },
      mission: copiedMission
    };
  }

  function tick(state, input, dt) {
    if (!state || state.phase !== 'flight') return state;
    if (dt === undefined) dt = STEP;
    if (!Number.isFinite(dt) || Math.abs(dt - STEP) > EPSILON) throw new RangeError('LanderSim.tick requires a fixed 1/120 second step.');

    var mission = state.mission;
    var ship = state.ship;
    var control = input || {};
    var steer = clamp(control.steer, -1, 1);
    var burn = clamp(control.burn, 0, 1);
    state.input = { steer: steer, burn: burn };

    ship.angle = wrap(ship.angle + steer * TURN_RATE * STEP);
    var actualBurn = state.remainingFuel > 0 ? burn : 0;
    var fuelUsed = Math.min(state.remainingFuel, actualBurn * FUEL_BURN * STEP);
    state.remainingFuel -= fuelUsed;
    // A partial final fuel slice produces a matching partial thrust slice.
    var thrustRatio = actualBurn === 0 ? 0 : fuelUsed / (FUEL_BURN * STEP);
    var ax = Math.sin(ship.angle) * mission.thrust * thrustRatio;
    var ay = mission.gravity - Math.cos(ship.angle) * mission.thrust * thrustRatio;
    ship.vx += ax * STEP;
    ship.vy += ay * STEP;
    ship.x += ship.vx * STEP;
    ship.y += ship.vy * STEP;

    if (ship.x < 0 || ship.x > mission.w || ship.y < 0 || ship.y > mission.h) return end(state, 'crashed', 'out-of-bounds');
    var ground = groundAt(mission.terrain, ship.x);
    if (ground === null) return end(state, 'crashed', 'out-of-bounds');
    if (ship.y < ground) return state;

    ship.y = ground;
    var onPad = ship.x >= mission.pad.left && ship.x <= mission.pad.right && Math.abs(ground - mission.pad.y) < EPSILON;
    var safe = mission.safe;
    if (onPad && Math.abs(ship.vx) <= safe.vx && Math.abs(ship.vy) <= safe.vy && Math.abs(wrap(ship.angle)) <= safe.angle) {
      ship.vx = 0;
      ship.vy = 0;
      ship.angle = 0;
      return end(state, 'landed', 'soft-landing');
    }
    return end(state, 'crashed', crashReason(ship, safe));
  }

  var api = { STEP: STEP, create: create, tick: tick };
  root.LanderSim = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
}(typeof globalThis !== 'undefined' ? globalThis : this));
