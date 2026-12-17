/* Three deterministic contracts for the shared LanderSim engine. */
(function (root) {
  'use strict';

  // Coordinates are simulation pixels; +y points down.  Each landing plateau is
  // explicitly represented by both pad edges so collision geometry is exact.
  const missions = [
    {
      id: 'arrival',
      name: '01 / QUIET ARRIVAL',
      guide: 'Keep the nose upright. Use short burns to settle on the wide amber pad: watch VY first, then VX.',
      w: 960, h: 640, gravity: 72, thrust: 190, fuel: 108,
      ship: { x: 480, y: 150, vx: 0, vy: 14, angle: 0 },
      terrain: [
        { x: 0, y: 570 }, { x: 180, y: 548 }, { x: 330, y: 535 },
        { x: 390, y: 520 }, { x: 570, y: 520 }, { x: 690, y: 542 },
        { x: 810, y: 558 }, { x: 960, y: 575 }
      ],
      pad: { left: 390, right: 570, y: 520 },
      safe: { vx: 32, vy: 38, angle: 0.20 }
    },
    {
      id: 'crosswind',
      name: '02 / TEST RANGE',
      guide: 'The pad is left of your falling line. Tilt briefly to build drift, then level out before the ridge.',
      w: 960, h: 640, gravity: 84, thrust: 205, fuel: 94,
      ship: { x: 700, y: 126, vx: -18, vy: 10, angle: 0 },
      terrain: [
        { x: 0, y: 582 }, { x: 120, y: 560 }, { x: 230, y: 546 },
        { x: 300, y: 530 }, { x: 410, y: 530 }, { x: 485, y: 558 },
        { x: 590, y: 505 }, { x: 730, y: 548 }, { x: 850, y: 525 },
        { x: 960, y: 570 }
      ],
      pad: { left: 300, right: 410, y: 530 },
      safe: { vx: 25, vy: 31, angle: 0.16 }
    },
    {
      id: 'needle',
      name: '03 / NEEDLE ROUTE',
      guide: 'Commit right early, clear the central rise, then erase sideways speed. The small pad accepts only a quiet touchdown.',
      w: 960, h: 640, gravity: 96, thrust: 220, fuel: 86,
      ship: { x: 230, y: 112, vx: 22, vy: 8, angle: 0 },
      terrain: [
        { x: 0, y: 590 }, { x: 130, y: 552 }, { x: 260, y: 568 },
        { x: 390, y: 500 }, { x: 510, y: 535 }, { x: 630, y: 482 },
        { x: 730, y: 510 }, { x: 800, y: 510 }, { x: 865, y: 548 },
        { x: 960, y: 575 }
      ],
      pad: { left: 730, right: 800, y: 510 },
      safe: { vx: 18, vy: 24, angle: 0.11 }
    }
  ];

  root.LanderMissions = missions;
  if (typeof module === 'object' && module.exports) module.exports = missions;
}(typeof globalThis !== 'undefined' ? globalThis : window));
