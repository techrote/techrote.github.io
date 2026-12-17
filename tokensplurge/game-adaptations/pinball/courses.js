// Authored table layouts. Coordinates are in the fixed 480 × 720 playfield.
// Kept data-only so both the browser and deterministic physics tests can load it.
(() => {
  'use strict';

  const leftFlipper = { id: 'left', x: 174, y: 632, length: 55, rest: 0.46, active: -0.48 };
  const rightFlipper = { id: 'right', x: 306, y: 632, length: 55, rest: 2.68, active: 3.62 };
  const outer = [
    { ax: 18, ay: 36, bx: 462, by: 36 },
    { ax: 18, ay: 36, bx: 18, by: 650 },
    { ax: 462, ay: 36, bx: 462, by: 650 },
    { ax: 18, ay: 650, bx: 142, by: 684 },
    { ax: 462, ay: 650, bx: 338, by: 684 }
  ];
  const flippers = () => [Object.assign({}, leftFlipper), Object.assign({}, rightFlipper)];

  const courses = [
    {
      id: 'orbit-primer',
      title: 'ORBIT PRIMER',
      width: 480, height: 720,
      spawn: { x: 438, y: 610 }, drainY: 696, balls: 3, goalScore: 1400,
      objective: 'Light the three relay targets, then use the bright bumper field to reach 1,400.',
      teaching: 'SPACE launches. Hold a flipper as the ball arrives; short left/right nudges rescue an outlane, but repeated nudges tilt.',
      walls: outer.concat([
        { ax: 404, ay: 650, bx: 404, by: 130 },
        { ax: 352, ay: 42, bx: 453, by: 105 },
        { ax: 58, ay: 92, bx: 58, by: 280 },
        { ax: 58, ay: 92, bx: 104, by: 58 },
        { ax: 75, ay: 470, bx: 150, by: 570 },
        { ax: 405, ay: 470, bx: 330, by: 570 },
        { ax: 100, ay: 590, bx: 155, by: 642 },
        { ax: 380, ay: 590, bx: 325, by: 642 }
      ]),
      bumpers: [
        { x: 185, y: 210, r: 23, points: 150 },
        { x: 295, y: 210, r: 23, points: 150 },
        { x: 240, y: 285, r: 25, points: 200 }
      ],
      flippers: flippers(),
      targets: [
        { id: 'relay-left', x: 116, y: 150, r: 13, points: 200 },
        { id: 'relay-mid', x: 240, y: 116, r: 13, points: 200 },
        { id: 'relay-right', x: 364, y: 150, r: 13, points: 200 }
      ]
    },
    {
      id: 'crossfire-switchyard',
      title: 'CROSSFIRE SWITCHYARD',
      width: 480, height: 720,
      spawn: { x: 438, y: 610 }, drainY: 696, balls: 3, goalScore: 2300,
      objective: 'Clear both switch banks. Their narrow returns feed the center bumper for the fastest route to 2,300.',
      teaching: 'Aim cross-table: a left-flipper shot reaches the right bank and vice versa. Let the ball fall before firing rather than holding both flippers.',
      walls: outer.concat([
        { ax: 404, ay: 650, bx: 404, by: 130 },
        { ax: 352, ay: 42, bx: 453, by: 105 },
        { ax: 74, ay: 78, bx: 146, by: 138 },
        { ax: 406, ay: 78, bx: 334, by: 138 },
        { ax: 72, ay: 248, bx: 148, by: 330 },
        { ax: 408, ay: 248, bx: 332, by: 330 },
        { ax: 112, ay: 438, bx: 174, by: 522 },
        { ax: 368, ay: 438, bx: 306, by: 522 },
        { ax: 86, ay: 576, bx: 154, by: 642 },
        { ax: 394, ay: 576, bx: 326, by: 642 }
      ]),
      bumpers: [
        { x: 240, y: 196, r: 27, points: 250 },
        { x: 170, y: 290, r: 19, points: 175 },
        { x: 310, y: 290, r: 19, points: 175 },
        { x: 240, y: 374, r: 20, points: 225 }
      ],
      flippers: flippers(),
      targets: [
        { id: 'west-a', x: 114, y: 188, r: 12, points: 225 },
        { id: 'west-b', x: 144, y: 214, r: 12, points: 225 },
        { id: 'east-a', x: 366, y: 188, r: 12, points: 225 },
        { id: 'east-b', x: 336, y: 214, r: 12, points: 225 }
      ]
    },
    {
      id: 'vault-after-dark',
      title: 'VAULT AFTER DARK',
      width: 480, height: 720,
      spawn: { x: 438, y: 610 }, drainY: 696, balls: 3, goalScore: 3600,
      objective: 'Open the vault by striking all five seals; then keep the ball in the upper chamber to reach 3,600.',
      teaching: 'The center is valuable but dangerous. Use a light nudge only after a rebound commits to an outlane; save both flippers for the final return.',
      walls: outer.concat([
        { ax: 404, ay: 650, bx: 404, by: 130 },
        { ax: 352, ay: 42, bx: 453, by: 115 },
        { ax: 44, ay: 74, bx: 112, by: 42 },
        { ax: 92, ay: 118, bx: 170, by: 178 },
        { ax: 388, ay: 118, bx: 310, by: 178 },
        { ax: 136, ay: 244, bx: 196, by: 318 },
        { ax: 344, ay: 244, bx: 284, by: 318 },
        { ax: 72, ay: 390, bx: 148, by: 500 },
        { ax: 408, ay: 390, bx: 332, by: 500 },
        { ax: 104, ay: 570, bx: 158, by: 642 },
        { ax: 376, ay: 570, bx: 322, by: 642 }
      ]),
      bumpers: [
        { x: 180, y: 226, r: 21, points: 250 },
        { x: 300, y: 226, r: 21, points: 250 },
        { x: 240, y: 286, r: 28, points: 350 },
        { x: 240, y: 392, r: 18, points: 275 }
      ],
      flippers: flippers(),
      targets: [
        { id: 'seal-nw', x: 126, y: 116, r: 11, points: 300 },
        { id: 'seal-ne', x: 354, y: 116, r: 11, points: 300 },
        { id: 'seal-w', x: 112, y: 334, r: 11, points: 300 },
        { id: 'seal-e', x: 368, y: 334, r: 11, points: 300 },
        { id: 'seal-core', x: 240, y: 158, r: 12, points: 400 }
      ]
    }
  ];

  globalThis.GameCourses = courses;
  if (typeof module !== 'undefined') module.exports = courses;
})();
