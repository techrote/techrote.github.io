/* Offline, dependency-free replay of the SAME game.js and app.js loaded by index.html. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { Game, BOARDS, W, H } = require('./game.js');
let checks = 0;
function check(condition, message) { assert.ok(condition, message); checks++; }
function equal(actual, expected, message) { assert.deepEqual(actual, expected, message); checks++; }
function action(g, tool, x, y) { g.setTool(tool); g.select(x, y); check(g.apply(), 'route action accepted'); }
function start(level) { const g = new Game(); g.load(level); g.togglePause(); g.frame(0); return g; }
function untilEnd(g, now = 0) {
  while (g.phase === 'running' && now < 90000) { now += 250; g.frame(now); }
  check(g.phase !== 'running', 'route terminates'); return now;
}
const wins = [
  g => { action(g, 'cull', 7, 5); action(g, 'seed', 4, 9); },
  g => { action(g, 'seed', 7, 7); },
  g => { action(g, 'cull', 7, 5); action(g, 'seed', 7, 5); }
];
const wrongs = [
  g => { action(g, 'cull', 2, 2); action(g, 'seed', 4, 9); },
  g => { action(g, 'seed', 4, 1); },
  g => { action(g, 'seed', 7, 5); action(g, 'cull', 7, 5); }
];
const golden = [
  { win: ['won', 16, 12, 0], idle: ['lost', 9, 9, 2], wrong: ['lost', 15, 0, 0] },
  { win: ['won', 10, 12, 0], idle: ['lost', 6, 8, 1], wrong: ['lost', 6, 4, 0] },
  { win: ['won', 10, 12, 0], idle: ['lost', 6, 11, 2], wrong: ['lost', 6, 8, 0] }
];
console.log('LIFE SUPPORT / deterministic replay / coordinates in README are 1-based');
for (let level = 0; level < BOARDS.length; level++) {
  for (const route of ['win', 'idle', 'wrong']) {
    const g = start(level);
    if (route === 'win') wins[level](g);
    if (route === 'wrong') wrongs[level](g);
    const now = untilEnd(g);
    equal([g.phase, g.generation / 4, g.count(), g.oxygen], golden[level][route], `board ${level + 1} ${route} golden outcome`);
    equal(g.phase === 'won' ? g.stable : g.unsafe, g.phase === 'won' ? g.board.target : 6, 'exact terminal goal');
    const terminal = g.snapshot();
    g.frame(now + 1000); g.apply(); g.step(); g.togglePause();
    equal(g.snapshot(), terminal, 'terminal cannot mutate or overrun');
    console.log(`Board ${level + 1} ${route.padEnd(5)} => ${g.phase.toUpperCase()} at ${g.generation / 4}s / gen ${g.generation} / pop ${g.count()} / O2 ${g.oxygen} / stable ${g.stable} / unsafe ${g.unsafe}`);
    if (route === 'win' && level < BOARDS.length - 1) {
      check(g.advance(), 'won board advances');
      const fresh = new Game(); fresh.load(level + 1);
      equal(g.snapshot(), fresh.snapshot(), 'advance resets all board state to planning');
    } else check(!g.advance(), 'no advance after loss or final win');
    g.restart();
    const fresh = new Game(); fresh.load(g.level);
    equal(g.snapshot(), fresh.snapshot(), 'restart fully resets current board');
  }
}

// Time/control contracts on every board, including fractional tick preservation.
for (let level = 0; level < BOARDS.length; level++) {
  const g = new Game(); g.load(level);
  const ready = g.snapshot();
  g.frame(0); g.frame(100000); g.apply(); g.step();
  equal(g.snapshot(), ready, 'planning freezes time/actions'); check(!g.advance(), 'planning cannot skip');
  g.togglePause(); g.frame(100000); g.frame(100125);
  equal(g.generation, 0, 'subtick does not evolve'); equal(g.acc, 125, 'subtick retained');
  g.togglePause(); const frozen = g.snapshot();
  g.frame(200000); g.frame(200500); g.apply(); g.step();
  equal(g.snapshot(), frozen, 'pause freezes time, oxygen, population and goals');
  g.togglePause(); g.frame(300000); g.frame(300125);
  equal(g.generation, 1, 'resume retains remainder without catchup');
  g.visibility(false); const hidden = g.snapshot();
  g.frame(500000); g.apply(); g.togglePause();
  equal(g.snapshot(), hidden, 'hidden document blocks resume/actions/time');
  g.visibility(true); check(g.paused, 'return requires explicit resume');
  g.togglePause(); g.frame(600000); g.frame(602000);
  check(g.paused, 'long frame auto-pauses'); equal(g.generation, 1, 'long gap never fast-forwards');
  const beforeResize = g.snapshot();
  equal(g.resize(), { columns: 16, rows: 12 }, 'fixed logical dimensions');
  equal(g.snapshot(), beforeResize, 'resize is state-neutral');
  g.restart(); g.togglePause(); g.setTool('seed'); g.select(0, 0);
  const invalid = g.snapshot(); check(!g.preview().valid, 'invalid seed preview');
  check(!g.apply(), 'invalid seed rejected'); equal(g.snapshot(), invalid, 'invalid seed free');
  g.setTool('cull'); equal(g.preview().footprint.length, 4, 'edge cull clipped to board');
  g.move(-100, -100); equal(g.cursor, [0, 0], 'cursor lower bound');
  g.move(100, 100); equal(g.cursor, [15, 11], 'cursor upper bound');
}
console.log('PASS all-board planning, pause, hidden tab, long-gap, resize, bounds and invalid-action gates');

// Known Life behavior, not a second implementation of Life.
{
  const g = start(2); g.frame(250);
  const center = [];
  for (let y = 4; y <= 6; y++) for (let x = 6; x <= 8; x++) if (g.cells[y * W + x]) center.push([x, y]);
  equal(center, [[7, 4], [7, 5], [7, 6]], 'blinker rotates under actual B3/S23');
  action(g, 'cull', 7, 5); action(g, 'seed', 7, 5);
  untilEnd(g, 250); equal(g.phase, 'won', 'both blinker phases repairable');
  const a = start(0), b = start(0); wins[0](a); wins[0](b);
  for (let t = 250; t <= 16000; t += 250) a.frame(t);
  for (let t = 50; t <= 16000; t += 50) b.frame(t);
  equal(a.snapshot(), b.snapshot(), 'frame partition does not affect outcome');
  const delayed = start(0);
  delayed.frame(250); delayed.frame(500); action(delayed, 'cull', 7, 5);
  for (let t = 750; t <= 2500; t += 250) delayed.frame(t);
  action(delayed, 'seed', 4, 9); untilEnd(delayed, 2500);
  equal([delayed.phase, delayed.generation, delayed.count()], ['won', 72, 12], 'human-paced tutorial: cull 0.5s, seed 2.5s');
  console.log('PASS B3/S23 blinker, both-phase repair, frame partition, tutorial delayed route (WIN 18s)');
  const g2 = start(1); wins[1](g2);
  const spent = g2.snapshot(); check(!g2.apply(), 'empty oxygen rejects action'); equal(g2.snapshot(), spent, 'empty oxygen cannot mutate');
  for (let t = 250; t <= 1000; t += 250) g2.frame(t);
  equal(g2.stable, 1, 'one safe controlled second credited');
  // Test disturbance fixture: remove one established habitat after a safe second.
  for (const [x, y] of [[7, 7], [8, 7], [7, 8], [8, 8]]) g2.cells[y * W + x] = 0;
  for (let t = 1250; t <= 2000; t += 250) g2.frame(t);
  equal([g2.stable, g2.unsafe], [0, 1], 'stability is continuous, not cumulative');
}

// Minimal DOM/event fixture. Executes app.js itself: no mocked game methods or copied input logic.
// This verifies wiring/focus/state, NOT real browser layout, native event synthesis, or touch hit testing.
function browserFixture() {
  const nodes = new Map(), windowEvents = {}, documentEvents = {};
  let nextFrame;
  const doc = { hidden: false, activeElement: null,
    getElementById: id => nodes.get(id), createElement: tag => new Element(tag),
    querySelector: selector => selector === 'main' ? nodes.get('main') : null,
    addEventListener: (name, fn) => { documentEvents[name] = fn; } };
  class Element {
    constructor(tag) {
      this.tagName = tag; this.children = []; this.attributes = {}; this.style = {};
      this.className = ''; this.textContent = ''; this.hidden = false; this.disabled = false;
      this.classList = { toggle: (name, value) => {
        const classes = new Set(this.className.split(' ').filter(Boolean));
        if (value) classes.add(name); else classes.delete(name);
        this.className = [...classes].join(' ');
      } };
    }
    setAttribute(key, value) { this.attributes[key] = String(value); }
    appendChild(child) { this.children.push(child); child.parent = this; }
    contains(child) { return this === child || this.children.some(c => c.contains(child)); }
    closest(selector) { return selector === this.tagName ? this : this.parent?.closest(selector) || null; }
    focus() { doc.activeElement = this; }
    click() { if (!this.disabled) { this.focus(); this.onclick?.(); } }
  }
  const html = fs.readFileSync(__dirname + '/index.html', 'utf8');
  for (const match of html.matchAll(/<([a-z][a-z0-9]*)\b[^>]*\bid="([^"]+)"/g)) nodes.set(match[2], new Element(match[1]));
  nodes.set('main', new Element('main')); doc.activeElement = nodes.get('main');
  const context = vm.createContext({ console, document: doc,
    addEventListener: (name, fn) => { windowEvents[name] = fn; },
    requestAnimationFrame: fn => { nextFrame = fn; } });
  vm.runInContext(fs.readFileSync(__dirname + '/game.js', 'utf8'), context, { filename: 'game.js' });
  vm.runInContext(fs.readFileSync(__dirname + '/app.js', 'utf8'), context, { filename: 'app.js' });
  const cell = (x, y) => nodes.get('board').children[y].children[x];
  const key = (key, code = key, repeat = false) => windowEvents.keydown({ key, code, repeat, target: doc.activeElement, preventDefault() {} });
  return { nodes, doc, cell, key, events: windowEvents, documentEvents, frame: now => nextFrame(now), click: id => nodes.get(id).click() };
}
{
  const keyboard = browserFixture(), touch = browserFixture();
  keyboard.key('p'); keyboard.frame(0); keyboard.key('x'); keyboard.key(' ', 'Space');
  touch.click('pause'); touch.frame(0); touch.click('cull'); touch.cell(7, 5).click();
  equal(touch.nodes.get('oxygen').textContent, '●●  2/2', 'touch selection previews without spending');
  touch.click('apply');
  keyboard.key('z'); for (let i = 0; i < 3; i++) keyboard.key('ArrowLeft'); for (let i = 0; i < 4; i++) keyboard.key('ArrowDown');
  keyboard.key(' ', 'Space');
  touch.click('seed'); touch.cell(4, 9).click(); touch.click('apply');
  for (const ui of [keyboard, touch]) {
    equal(ui.nodes.get('pop').textContent, '12 / 10–15', 'actual UI repaired population');
    equal(ui.nodes.get('oxygen').textContent, '○○  0/2', 'actual UI action costs');
    const cells = ui.nodes.get('board').children.flatMap(r => r.children);
    equal(cells.filter(c => c.className.includes('preview-seed')).length, 4, 'rendered seed footprint');
    const anchor = ui.cell(4, 9);
    ui.events.resize(); equal(ui.cell(4, 9), anchor, 'resize preserves DOM cell identity/focus');
    equal(ui.nodes.get('pop').textContent, '12 / 10–15', 'resize does not reseed actual UI');
    for (let t = 250; t <= 16000; t += 250) ui.frame(t);
    equal(ui.nodes.get('endtitle').textContent, 'LIFE SUPPORT RESTORED', 'UI win dialog');
    equal(ui.doc.activeElement, ui.nodes.get('next'), 'win focuses advance');
    check(ui.nodes.get('main').inert, 'dialog makes background inert');
  }
  keyboard.key('n'); touch.click('next');
  for (const ui of [keyboard, touch]) {
    equal(ui.nodes.get('mission').textContent, BOARDS[1].name, 'UI advance');
    equal(ui.nodes.get('pause').textContent, 'START (P)', 'advance returns to planning');
    ui.click('pause'); ui.frame(17000); ui.click('pause');
    ui.click('apply'); ui.frame(50000);
    equal(ui.nodes.get('oxygen').textContent, '●  1/1', 'paused Apply disabled');
    ui.click('restart'); equal(ui.nodes.get('pause').textContent, 'START (P)', 'UI restart');
    ui.click('pause'); ui.frame(51000); ui.doc.hidden = true; ui.documentEvents.visibilitychange(); ui.frame(90000);
    equal(ui.nodes.get('pause').textContent, 'RESUME (P)', 'UI visibility auto-pause');
    equal(ui.nodes.get('clock').textContent, '00:00', 'hidden UI no catchup');
  }
  console.log('PASS actual app.js keyboard/click parity, preview, focus, resize, win dialog, advance, restart, pause and visibility wiring');
}
console.log(`PASS ${checks} assertions. No browser layout/rendering claims; see README manual limits.`);
