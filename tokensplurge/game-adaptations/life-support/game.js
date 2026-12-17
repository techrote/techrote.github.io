/* Fixed-grid B3/S23 rescue engine. Shared verbatim by the browser and Node replay. */
(function (root) {
  'use strict';
  const W = 16, H = 12, TICK_MS = 250, CONTROL_EVERY = 4;
  const block = (x, y) => [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]];
  const habitats = [...block(2, 2), ...block(12, 8)];
  const BOARDS = [
    {
      name: '01 / Drift rescue', low: 10, high: 15, target: 16, oxygen: 2,
      initial: [...habitats, [7, 4], [8, 5], [6, 6], [7, 6], [8, 6]],
      bays: [[4, 9]], cursor: [7, 5],
      brief: 'Cull the five-cell drift at C8 R6, then seed the amber bay at C5 R10. Two actions; hold 10–15 lives for 16 seconds.',
      lesson: 'Cull clears the outlined 3×3 area. Seed fills a marked 2×2 bay. Act promptly: the drift moves every generation.'
    },
    {
      name: '02 / Room to breathe', low: 12, high: 12, target: 10, oxygen: 1,
      initial: habitats, bays: [[4, 1], [7, 7]], cursor: [4, 1],
      brief: 'Only one oxygen action. Add a habitat with room to breathe: choose between two amber bays. Hold exactly 12 lives for 10 seconds.',
      lesson: 'A bay touching the upper habitat overcrowds it. Inspect the full seed footprint before committing.'
    },
    {
      name: '03 / Shared airlock', low: 12, high: 12, target: 10, oxygen: 2,
      initial: [...habitats, [6, 5], [7, 5], [8, 5]],
      bays: [[7, 5]], cursor: [7, 5],
      brief: 'The blinker crosses the only seed bay. Clear its whole envelope at C8 R6, then rebuild at C8 R6. Hold exactly 12 lives for 10 seconds.',
      lesson: 'Order matters here: seeding first wastes the repair when you cull. The same center catches both blinker phases.'
    }
  ];
  const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const idx = (x, y) => y * W + x;
  class Game {
    constructor() { this.visible = true; this.load(0); }
    get board() { return BOARDS[this.level]; }
    load(level) {
      this.level = level;
      this.cells = new Uint8Array(W * H);
      this.board.initial.forEach(([x, y]) => { this.cells[idx(x, y)] = 1; });
      this.cursor = [...this.board.cursor];
      this.tool = 'cull';
      if (level === 1) this.tool = 'seed';
      this.oxygen = this.board.oxygen;
      this.phase = 'ready'; this.paused = false;
      this.stable = 0; this.unsafe = 0; this.generation = 0; this.acc = 0; this.last = null;
      this.message = this.board.lesson;
    }
    count() { return this.cells.reduce((a, b) => a + b, 0); }
    select(x, y) {
      if (!Number.isInteger(x) || !Number.isInteger(y) || !inside(x, y)) return false;
      this.cursor = [x, y]; return true;
    }
    move(dx, dy) {
      this.select(Math.max(0, Math.min(W - 1, this.cursor[0] + dx)), Math.max(0, Math.min(H - 1, this.cursor[1] + dy)));
    }
    setTool(tool) { if (tool === 'seed' || tool === 'cull') this.tool = tool; }
    preview() {
      const [x, y] = this.cursor, seed = this.tool === 'seed';
      const valid = !seed || this.board.bays.some(([bx, by]) => bx === x && by === y);
      const footprint = [];
      for (let dy = seed ? 0 : -1; dy <= 1; dy++) {
        for (let dx = seed ? 0 : -1; dx <= 1; dx++) {
          if (inside(x + dx, y + dy)) footprint.push(idx(x + dx, y + dy));
        }
      }
      const affected = footprint.filter(i => seed ? !this.cells[i] : this.cells[i]).length;
      return { valid, footprint, affected, x, y, tool: this.tool };
    }
    apply() {
      if (this.phase !== 'running' || this.paused || !this.visible) return false;
      if (!this.oxygen) { this.message = 'Oxygen empty. No further interventions.'; return false; }
      const p = this.preview();
      if (!p.valid) { this.message = 'Seed needs an amber bay anchor. No oxygen spent.'; return false; }
      p.footprint.forEach(i => { this.cells[i] = this.tool === 'seed' ? 1 : 0; });
      this.oxygen--;
      this.message = `${this.tool === 'seed' ? 'Seeded' : 'Culled'} C${p.x + 1} R${p.y + 1}. ${this.oxygen} oxygen left. Hold the band.`;
      return true;
    }
    togglePause() {
      if (!this.visible || this.phase === 'won' || this.phase === 'lost') return false;
      if (this.phase === 'ready') this.phase = 'running';
      else this.paused = !this.paused;
      this.last = null;
      this.message = this.paused ? 'Paused — inspect freely; time and interventions are frozen.' : 'Live — apply your repair, then hold the population band.';
      return true;
    }
    visibility(visible) {
      this.visible = visible;
      if (!visible && this.phase === 'running') {
        this.paused = true;
        this.message = 'Paused while away. Resume explicitly when ready.';
      }
      this.last = null;
    }
    restart() { this.load(this.level); }
    advance() {
      if (this.phase !== 'won' || this.level === BOARDS.length - 1) return false;
      this.load(this.level + 1); return true;
    }
    // Layout is presentation only. A resize never changes simulation state or the clock.
    resize() { return { columns: W, rows: H }; }
    frame(now) {
      if (!Number.isFinite(now)) return;
      const dt = this.last === null ? 0 : now - this.last;
      this.last = now;
      if (this.phase !== 'running' || this.paused || !this.visible) return;
      if (dt < 0 || dt > 1000) {
        this.paused = true;
        this.message = 'Paused after a clock gap. Resume when ready; no catch-up time was charged.';
        return;
      }
      this.acc += dt;
      while (this.acc >= TICK_MS && this.phase === 'running') {
        this.acc -= TICK_MS;
        this.step();
      }
    }
    step() {
      if (this.phase !== 'running' || this.paused || !this.visible) return;
      const next = new Uint8Array(W * H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        let n = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if ((dx || dy) && inside(x + dx, y + dy)) n += this.cells[idx(x + dx, y + dy)];
        }
        const i = idx(x, y);
        next[i] = this.cells[i] ? (n === 2 || n === 3) : n === 3;
      }
      this.cells = next;
      this.generation++;
      if (this.generation % CONTROL_EVERY !== 0) return;
      const p = this.count();
      if (p >= this.board.low && p <= this.board.high) { this.stable++; this.unsafe = 0; }
      else { this.stable = 0; this.unsafe++; }
      if (this.stable >= this.board.target) this.phase = 'won';
      else if (this.unsafe >= 6) this.phase = 'lost';
      if (this.phase === 'won' || this.phase === 'lost') { this.acc = 0; this.last = null; }
    }
    snapshot() {
      return { level: this.level, cells: Array.from(this.cells), cursor: [...this.cursor], tool: this.tool,
        oxygen: this.oxygen, phase: this.phase, paused: this.paused, visible: this.visible,
        stable: this.stable, unsafe: this.unsafe, generation: this.generation, acc: this.acc };
    }
  }
  const api = { Game, BOARDS, W, H, TICK_MS, CONTROL_EVERY };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LifeSupport = api;
})(globalThis);
