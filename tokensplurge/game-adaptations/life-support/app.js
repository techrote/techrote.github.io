/* DOM adapter: all simulation and input gating live in game.js. */
(() => {
  'use strict';
  const { Game, BOARDS, W, H } = LifeSupport;
  const game = new Game(), $ = id => document.getElementById(id), board = $('board');
  const cellButtons = [];
  const finished = () => game.phase === 'won' || game.phase === 'lost';
  let dialogOpen = false;
  for (let y = 0; y < H; y++) {
    const row = document.createElement('div');
    row.className = 'board-row'; row.setAttribute('role', 'row');
    for (let x = 0; x < W; x++) {
      const button = document.createElement('button');
      button.type = 'button'; button.setAttribute('role', 'gridcell');
      button.setAttribute('aria-rowindex', y + 1); button.setAttribute('aria-colindex', x + 1);
      button.onclick = () => { game.select(x, y); render(); };
      row.appendChild(button); cellButtons.push(button);
    }
    board.appendChild(row);
  }
  const time = n => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
  function render() {
    const b = game.board, p = game.preview(), pop = game.count(), end = finished();
    $('progress').textContent = `${game.level + 1} OF ${BOARDS.length}`;
    $('mission').textContent = b.name; $('brief').textContent = b.brief;
    if ($('status').textContent !== game.message) $('status').textContent = game.message;
    $('clock').textContent = time(game.stable); $('goal').textContent = `HOLD / ${time(b.target)}`;
    $('pop').textContent = `${pop} / ${b.low === b.high ? b.low : `${b.low}–${b.high}`}`;
    $('bandfill').style.width = `${Math.min(100, pop / 20 * 100)}%`;
    $('bandfill').style.background = pop >= b.low && pop <= b.high ? 'var(--mint)' : 'var(--danger)';
    $('danger').textContent = `Unsafe ${game.unsafe}/6s · Gen ${game.generation}`;
    $('oxygen').textContent = `${'●'.repeat(game.oxygen)}${'○'.repeat(b.oxygen - game.oxygen)}  ${game.oxygen}/${b.oxygen}`;
    $('oxyfill').style.width = `${game.oxygen / b.oxygen * 100}%`;
    $('oxyfill').style.background = 'var(--amber)';
    $('pause').textContent = game.phase === 'ready' ? 'START (P)' : game.paused ? 'RESUME (P)' : 'PAUSE (P)';
    $('pause').setAttribute('aria-pressed', String(game.paused)); $('pause').disabled = end;
    $('apply').disabled = game.phase !== 'running' || game.paused || !game.visible || !game.oxygen || !p.valid;
    for (const tool of ['seed', 'cull']) {
      $(tool).classList.toggle('active', game.tool === tool);
      $(tool).setAttribute('aria-pressed', String(game.tool === tool));
    }
    const gate = game.phase === 'ready' ? 'Start to apply.' : game.paused ? 'Paused: resume to apply.' : !game.oxygen ? 'Oxygen empty.' : 'Apply costs 1 oxygen.';
    const previewText = `${p.tool.toUpperCase()} C${p.x + 1} R${p.y + 1} · ${p.tool === 'seed' ? '2×2' : '3×3'} · ${p.valid ? `${p.tool === 'seed' ? 'adds' : 'removes'} ${p.affected} now` : 'invalid: choose an amber anchor'} · ${gate}`;
    if ($('preview').textContent !== previewText) $('preview').textContent = previewText;
    const footprint = new Set(p.footprint);
    cellButtons.forEach((button, i) => {
      const x = i % W, y = Math.floor(i / W), cursor = x === p.x && y === p.y;
      const bay = b.bays.some(([bx, by]) => x === bx && y === by);
      button.className = 'cell' + (game.cells[i] ? ' live' : '') + (bay ? ' target' : '') +
        (cursor ? ' cursor' : '') + (footprint.has(i) ? ` preview-${game.tool}${p.valid ? '' : ' invalid'}` : '');
      button.tabIndex = cursor ? 0 : -1;
      button.setAttribute('aria-selected', String(cursor));
      button.setAttribute('aria-label', `Column ${x + 1}, row ${y + 1}, ${game.cells[i] ? 'alive' : 'empty'}${bay ? ', seed anchor' : ''}`);
    });
    $('overlay').classList.toggle('show', end);
    document.querySelector('main').inert = end;
    if (end) {
      const win = game.phase === 'won', last = game.level === BOARDS.length - 1;
      $('endtitle').textContent = win ? (last ? 'CAMPAIGN RESTORED' : 'LIFE SUPPORT RESTORED') : 'LIFE SUPPORT LOST';
      $('endtext').textContent = win ? `${b.name}: ${b.target} continuous stable seconds. ${game.oxygen} oxygen remaining.${last ? ' All three rescues logged.' : ' Next board starts in planning mode.'}` : `${b.name}: population outside ${b.low}–${b.high} for six consecutive seconds. ${b.lesson}`;
      $('next').hidden = !win || last; $('campaign').hidden = !win || !last;
      if (!dialogOpen) (win ? (last ? $('campaign') : $('next')) : $('again')).focus();
    } else if (dialogOpen) $('pause').focus();
    dialogOpen = end;
  }
  function act(fn) { fn(); render(); }
  $('seed').onclick = () => act(() => game.setTool('seed'));
  $('cull').onclick = () => act(() => game.setTool('cull'));
  $('apply').onclick = () => act(() => game.apply());
  $('pause').onclick = () => act(() => game.togglePause());
  $('restart').onclick = $('again').onclick = () => act(() => game.restart());
  $('next').onclick = () => act(() => game.advance());
  $('campaign').onclick = () => act(() => game.load(0));
  for (const [id, dx, dy] of [['up', 0, -1], ['left', -1, 0], ['down', 0, 1], ['right', 1, 0]]) {
    $(id).onclick = () => act(() => game.move(dx, dy));
  }
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const key = e.key.toLowerCase();
    if (finished()) {
      if (key === 'r' && !e.repeat) { e.preventDefault(); act(() => game.restart()); }
      else if (key === 'n' && !e.repeat) { e.preventDefault(); act(() => game.advance()); }
      else if (key === 'tab') {
        const choices = [$('next'), $('again'), $('campaign')].filter(b => !b.hidden);
        const current = choices.indexOf(document.activeElement);
        e.preventDefault(); choices[(current + (e.shiftKey ? choices.length - 1 : 1)) % choices.length].focus();
      }
      return;
    }
    const d = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] }[key];
    if (d) {
      e.preventDefault(); act(() => game.move(...d));
      cellButtons[game.cursor[1] * W + game.cursor[0]].focus();
    } else if (e.code === 'Space') {
      // Native focused controls keep their usual activation. Grid/body Space commits.
      if (e.target.closest('button') && !board.contains(e.target)) return;
      e.preventDefault(); if (!e.repeat) act(() => game.apply());
    } else if (!e.repeat) {
      if (key === 'z' || key === 'x') {
        act(() => game.setTool(key === 'z' ? 'seed' : 'cull'));
        cellButtons[game.cursor[1] * W + game.cursor[0]].focus();
      }
      else if (key === 'p') {
        act(() => game.togglePause());
        cellButtons[game.cursor[1] * W + game.cursor[0]].focus();
      }
      else if (key === 'r') act(() => game.restart());
    }
  });
  document.addEventListener('visibilitychange', () => act(() => game.visibility(!document.hidden)));
  addEventListener('blur', () => { if (game.phase === 'running' && !game.paused) act(() => { game.visibility(false); game.visibility(!document.hidden); }); });
  addEventListener('resize', () => { game.resize(); render(); });
  function loop(now) {
    const generation = game.generation, paused = game.paused;
    game.frame(now);
    if (game.generation !== generation || game.paused !== paused) render();
    requestAnimationFrame(loop);
  }
  game.visibility(!document.hidden); render(); requestAnimationFrame(loop);
})();
