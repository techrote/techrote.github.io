/* Deterministic encounter fixtures for DebrisSim. Coordinates are in sector pixels. */
(function (root) {
  'use strict';

  const DebrisSectors = [
    {
      id: 'first-split',
      name: '01 / FIRST SPLIT',
      guide: 'ANCHOR: ship (144,270), first target (648,270). Face right, fire once; then thread and clear its faster fragments to win.',
      w: 960, h: 540,
      ship: { x: 144, y: 270, angle: 0 },
      rocks: [
        { x: 648, y: 270, vx: -14, vy: 0, r: 42, spin: 0.18 }
      ],
      lives: 3,
      objective: 'Destroy the single large rock and both resulting fragments. Goal geometry: zero rocks.'
    },
    {
      id: 'well-corridor',
      name: '02 / BEND THE CORRIDOR',
      guide: 'ANCHOR: ship (160,270); gravity well marker (480,270); crossing rock (760,270). Hold the well at the marker to bend the rock away, then clear both targets.',
      w: 960, h: 540,
      ship: { x: 160, y: 270, angle: 0 },
      rocks: [
        { x: 760, y: 270, vx: -78, vy: 0, r: 34, spin: -0.24 },
        { x: 694, y: 112, vx: -28, vy: 34, r: 24, spin: 0.31 }
      ],
      lives: 3,
      objective: 'Use the gravity well at (480,270) to make a safe opening, then leave zero rocks.'
    },
    {
      id: 'crossfire-pocket',
      name: '03 / CROSSFIRE POCKET',
      guide: 'ANCHOR: ship (180,270), safe pocket (330,430), well marker (600,270). Clear the fast crossfire; use the well to separate converging rocks before committing.',
      w: 960, h: 540,
      ship: { x: 180, y: 270, angle: 0 },
      rocks: [
        { x: 744, y: 126, vx: -76, vy: 42, r: 38, spin: 0.16 },
        { x: 740, y: 414, vx: -82, vy: -48, r: 30, spin: -0.28 },
        { x: 500, y: 84, vx: 18, vy: 76, r: 22, spin: 0.39 },
        { x: 542, y: 456, vx: -14, vy: -72, r: 20, spin: -0.35 }
      ],
      lives: 2,
      objective: 'Survive the converging crossfire and clear every rock. Goal geometry: zero rocks.'
    }
  ];

  root.DebrisSectors = DebrisSectors;
  if (typeof module !== 'undefined' && module.exports) module.exports = DebrisSectors;
})(typeof globalThis !== 'undefined' ? globalThis : this);
