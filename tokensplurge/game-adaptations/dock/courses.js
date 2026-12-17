// Authored mission data. Coordinates are in the fixed 960 x 600 playfield.
// `angle` is the ship's required forward heading when it captures the port.
(() => {
  'use strict';
  const COURSE = [
    {
      id: 'berth-one', title: '01 / QUIET BERTH',
      objective: 'Learn the closing gate: face the berth and arrive gently.',
      hint: 'UP / DOWN change closing speed. LEFT / RIGHT rotate. SPACE damps spin.',
      width: 960, height: 600,
      ship: { x: 150, y: 300, vx: 0, vy: 0, angle: 0 },
      port: { x: 730, y: 300, vx: 0, vy: 0, angle: 0, r: 28 },
      debris: [], fuel: 100, maxSpeed: 18, maxAngle: 0.18
    },
    {
      id: 'berth-two', title: '02 / DRIFT MATCH',
      objective: 'The berth is translating. First match its sideways drift, then close.',
      hint: 'Read relative speed, not world speed. Brake before the final approach.',
      width: 960, height: 600,
      ship: { x: 150, y: 365, vx: 9, vy: -5, angle: 0 },
      port: { x: 710, y: 300, vx: 9, vy: -5, angle: 0, r: 28 },
      debris: [], fuel: 115, maxSpeed: 16, maxAngle: 0.16
    },
    {
      id: 'berth-three', title: '03 / TURNING WINDOW',
      objective: 'A rotated berth drifts through a debris field. Set heading, then thread the clear lane.',
      hint: 'Approach from below, heading up. Coast through the window; use small RCS corrections.',
      width: 960, height: 600,
      ship: { x: 610, y: 500, vx: -4, vy: 7, angle: -Math.PI / 2 },
      port: { x: 610, y: 175, vx: -4, vy: 7, angle: -Math.PI / 2, r: 28 },
      // The center lane remains clear: each obstacle is outside its 56px safety corridor.
      debris: [
        { x: 480, y: 355, vx: -4, vy: 7, r: 22 },
        { x: 745, y: 270, vx: -4, vy: 7, r: 26 },
        { x: 410, y: 210, vx: -4, vy: 7, r: 20 }
      ],
      fuel: 130, maxSpeed: 14, maxAngle: 0.14
    }
  ];
  globalThis.GameCourses = COURSE;
  if (typeof module !== 'undefined') module.exports = COURSE;
})();
