'use strict';
/* Все игры: общая рамка со счётом, рекордом и кнопкой «Заново». */
const best = id => OS.state.best[id] || 0;
function game(id, name, icon, color, desc, setup) {
  OS.app({ id, name, icon, color, desc, game: true, mount(body, w) {
    let value = 0;
    const score = h('b', { 'data-score': '1' }), record = h('span', { class: 'muted' }), msg = h('div', { class: 'muted', style: 'text-align:center;min-height:18px' });
    const area = h('div', { style: 'flex:1;min-height:0;width:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;container-type:size' });
    let timers = [], frame = 0;
    const stop = () => { timers.forEach(t => { clearInterval(t); clearTimeout(t); }); timers = []; cancelAnimationFrame(frame); };
    const api = {
      w, area, msg,
      get score() { return value; },
      set score(v) { value = v; score.textContent = 'Счёт: ' + v; if (v > best(id)) { OS.state.best[id] = v; OS.save(); } record.textContent = 'Рекорд: ' + best(id); },
      /* таймеры ставятся на паузу, когда окно неактивно */
      every(ms, fn) { timers.push(setInterval(() => { if (w.active()) fn(); }, ms)); },
      after(ms, fn) { timers.push(setTimeout(fn, ms)); },
      loop(fn) { let prev; const step = t => { frame = requestAnimationFrame(step); const dt = Math.min(32, t - (prev || t)) / 16.67; prev = t; if (w.active()) fn(dt); }; frame = requestAnimationFrame(step); },
      over(text) { stop(); msg.textContent = text; OS.vibrate(120); OS.tone(160, 0.3, 'sawtooth'); },
      canvas(wd, ht) { const c = h('canvas', { width: wd, height: ht, style: 'border-radius:14px;background:#101018;max-height:100%;min-height:0;object-fit:contain' }); area.prepend(c); return c; },
      pad(keys) { area.append(h('div', { class: 'bar', style: 'justify-content:center;flex:none' }, keys.map(([t, fn]) => h('button', { class: 'btn alt', 'data-pad': t, style: 'min-width:56px;font-size:20px', onclick: fn }, t)))); },
      key: () => {}
    };
    const restart = () => { stop(); area.replaceChildren(); msg.textContent = ''; api.key = () => {}; api.score = 0; setup(api); };
    w.keys(e => { if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault(); api.key(e.key); });
    w.cleanup(stop);
    body.append(h('div', { class: 'stage' }, h('div', { class: 'bar', style: 'justify-content:space-between;width:100%' }, score, record, btn('Заново', restart)), msg, area));
    restart();
  } });
}
function swipe(el, fn) {
  let x, y;
  el.style.touchAction = 'none';
  el.addEventListener('pointerdown', e => { x = e.clientX; y = e.clientY; });
  el.addEventListener('pointerup', e => { const dx = e.clientX - x, dy = e.clientY - y; if (Math.max(Math.abs(dx), Math.abs(dy)) > 20) fn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : (dy > 0 ? 'ArrowDown' : 'ArrowUp')); });
}
const DIRS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
const arrows = go => [['◀', () => go('ArrowLeft')], ['▲', () => go('ArrowUp')], ['▼', () => go('ArrowDown')], ['▶', () => go('ArrowRight')]];

game('snake', 'Змейка', '🐍', 'linear-gradient(#7be04a,#1f8a3b)', 'Классика: ешь и расти', g => {
  const N = 17, S = 20, c = g.canvas(N * S, N * S), x = c.getContext('2d');
  let body = [[8, 8], [7, 8], [6, 8]], dir = [1, 0], turns = [], food;
  const place = () => { do food = [Math.random() * N | 0, Math.random() * N | 0]; while (body.some(p => p[0] === food[0] && p[1] === food[1])); };
  const draw = () => { x.clearRect(0, 0, c.width, c.height); x.fillStyle = '#ff5d6c'; x.fillRect(food[0] * S + 3, food[1] * S + 3, S - 6, S - 6); body.forEach((p, i) => { x.fillStyle = i ? '#4ac96b' : '#b6ff8a'; x.fillRect(p[0] * S + 1, p[1] * S + 1, S - 2, S - 2); }); };
  const go = k => { const d = DIRS[k]; if (!d) return; const last = turns[turns.length - 1] || dir; if (d[0] + last[0] || d[1] + last[1]) if (turns.length < 3) turns.push(d); };
  place(); draw(); g.key = go; swipe(c, go); g.pad(arrows(go));
  g.every(140, () => {
    dir = turns.shift() || dir;
    const head = [body[0][0] + dir[0], body[0][1] + dir[1]];
    const eat = head[0] === food[0] && head[1] === food[1];
    if (head.some(v => v < 0 || v >= N) || body.slice(0, eat ? body.length : -1).some(p => p[0] === head[0] && p[1] === head[1])) return g.over('Игра окончена');
    body.unshift(head);
    if (eat) { g.score++; OS.tone(900, 0.05); if (body.length === N * N) return g.over('Победа!'); place(); } else body.pop();
    draw();
  });
});

/* сдвиг одной строки 2048 влево */
OS.merge2048 = row => {
  const v = row.filter(Boolean), out = []; let pts = 0;
  for (let i = 0; i < v.length; i++) { if (v[i] === v[i + 1]) { out.push(v[i] * 2); pts += v[i] * 2; i++; } else out.push(v[i]); }
  while (out.length < 4) out.push(0);
  return [out, pts];
};
game('g2048', '2048', '🔢', 'linear-gradient(#ffc24b,#ef6c2f)', 'Складывай плитки', g => {
  let cells = Array(16).fill(0), won = false;
  const grid = h('div', { class: 'cells', style: 'grid-template-columns:repeat(4,1fr);max-width:min(100%,300px)' });
  const add = () => { const free = cells.map((v, i) => v ? -1 : i).filter(i => i >= 0); if (free.length) cells[free[Math.random() * free.length | 0]] = Math.random() < 0.9 ? 2 : 4; };
  const draw = () => grid.replaceChildren(...cells.map(v => h('button', { style: v ? `background:hsl(${50 - Math.log2(v) * 9},85%,${68 - Math.log2(v) * 2}%);color:#222` : '' }, v || '')));
  const move = k => {
    if (!DIRS[k]) return;
    const next = cells.slice(); let pts = 0;
    for (let n = 0; n < 4; n++) {
      const idx = [0, 1, 2, 3].map(i => k === 'ArrowLeft' ? n * 4 + i : k === 'ArrowRight' ? n * 4 + 3 - i : k === 'ArrowUp' ? i * 4 + n : (3 - i) * 4 + n);
      const [line, p] = OS.merge2048(idx.map(i => cells[i])); pts += p; idx.forEach((i, j) => next[i] = line[j]);
    }
    if (next.every((v, i) => v === cells[i])) return;
    cells = next; g.score += pts; add(); draw(); OS.tone(440, 0.03);
    if (!won && cells.includes(2048)) { won = true; g.msg.textContent = '2048! Можно играть дальше'; }
    if (!cells.some((v, i) => !v || (i % 4 < 3 && v === cells[i + 1]) || v === cells[i + 4])) g.over('Ходов больше нет');
  };
  g.area.append(grid); add(); add(); draw(); g.key = move; swipe(grid, move); g.pad(arrows(move));
});

game('tetris', 'Блоки', '🧱', 'linear-gradient(#a78bfa,#4c1d95)', 'Падающие фигуры', g => {
  const W = 10, H = 18, S = 20, c = g.canvas(W * S, H * S), x = c.getContext('2d');
  const SHAPES = [['1111'], ['11', '11'], ['010', '111'], ['100', '111'], ['001', '111'], ['110', '011'], ['011', '110']];
  const COLORS = ['#22d3ee', '#facc15', '#c084fc', '#60a5fa', '#fb923c', '#f87171', '#4ade80'];
  let field = Array.from({ length: H }, () => Array(W).fill(null)), p, dead = false;
  const hit = (m, px, py) => m.some((r, y) => r.some((v, i) => v && (px + i < 0 || px + i >= W || py + y >= H || (field[py + y] && field[py + y][px + i]))));
  const spawn = () => { const n = Math.random() * 7 | 0; p = { m: SHAPES[n].map(r => [...r].map(Number)), c: COLORS[n], x: 3, y: 0 }; if (hit(p.m, p.x, p.y)) { dead = true; g.over('Игра окончена'); } };
  const draw = () => {
    x.clearRect(0, 0, c.width, c.height);
    const cell = (i, y, col) => { x.fillStyle = col; x.fillRect(i * S + 1, y * S + 1, S - 2, S - 2); };
    field.forEach((r, y) => r.forEach((v, i) => v && cell(i, y, v)));
    if (!dead) p.m.forEach((r, y) => r.forEach((v, i) => v && cell(p.x + i, p.y + y, p.c)));
  };
  const down = () => {
    if (dead) return;
    if (!hit(p.m, p.x, p.y + 1)) p.y++;
    else {
      p.m.forEach((r, y) => r.forEach((v, i) => { if (v) field[p.y + y][p.x + i] = p.c; }));
      const rest = field.filter(r => r.some(v => !v)), n = H - rest.length;
      field = [...Array.from({ length: n }, () => Array(W).fill(null)), ...rest];
      if (n) { g.score += [0, 100, 300, 500, 800][n]; OS.tone(800, 0.1); }
      spawn();
    }
    draw();
  };
  const act = k => {
    if (dead) return;
    if (k === 'ArrowLeft' && !hit(p.m, p.x - 1, p.y)) p.x--;
    if (k === 'ArrowRight' && !hit(p.m, p.x + 1, p.y)) p.x++;
    if (k === 'ArrowDown') return down();
    if (k === 'ArrowUp') { const m = p.m[0].map((_, i) => p.m.map(r => r[i]).reverse()); const dx = [0, -1, 1, -2, 2].find(d => !hit(m, p.x + d, p.y)); if (dx !== undefined) { p.m = m; p.x += dx; } }
    if (k === ' ') { while (!hit(p.m, p.x, p.y + 1)) p.y++; return down(); }
    draw();
  };
  spawn(); draw(); g.key = act; g.every(500, down);
  g.pad([['◀', () => act('ArrowLeft')], ['⟳', () => act('ArrowUp')], ['▼', () => act('ArrowDown')], ['⤓', () => act(' ')], ['▶', () => act('ArrowRight')]]);
});

game('mines', 'Сапёр', '💣', 'linear-gradient(#94a3b8,#334155)', 'Найди все безопасные клетки', g => {
  const N = 9, M = 10;
  let mines = null, open = Array(N * N).fill(false), flag = Array(N * N).fill(false), flagMode = false, over = false;
  const grid = h('div', { class: 'cells', style: `grid-template-columns:repeat(${N},1fr);gap:3px;max-width:min(100%,320px)` });
  const near = i => [-1, 0, 1].flatMap(dy => [-1, 0, 1].map(dx => [i % N + dx, (i / N | 0) + dy])).filter(([x, y]) => x >= 0 && y >= 0 && x < N && y < N).map(([x, y]) => y * N + x).filter(j => j !== i);
  const draw = () => grid.replaceChildren(...open.map((o, i) => {
    const count = mines ? near(i).filter(j => mines.has(j)).length : 0;
    const b = h('button', { 'data-cell': i, style: `font-size:15px;${o ? 'background:transparent;box-shadow:none' : 'background:#b9c4d6;color:#000'}`, onclick: () => tap(i) }, over && mines.has(i) ? '💣' : o ? count || '' : flag[i] ? '🚩' : '');
    b.oncontextmenu = e => { e.preventDefault(); mark(i); };
    return b;
  }));
  const mark = i => { if (!over && !open[i]) { flag[i] = !flag[i]; draw(); } };
  const tap = i => {
    if (over || open[i]) return;
    if (flagMode) return mark(i);
    if (flag[i]) return;
    if (!mines) { mines = new Set(); const safe = new Set([i, ...near(i)]); while (mines.size < M) { const j = Math.random() * N * N | 0; if (!safe.has(j)) mines.add(j); } }
    if (mines.has(i)) { over = true; draw(); return g.over('Бум!'); }
    const stack = [i];
    while (stack.length) { const j = stack.pop(); if (open[j]) continue; open[j] = true; g.score++; if (!near(j).some(k => mines.has(k))) stack.push(...near(j).filter(k => !open[k])); }
    if (g.score === N * N - M) { over = true; g.over('Победа! 🎉'); }
    draw();
  };
  g.area.append(grid); draw();
  g.pad([['🚩', () => { flagMode = !flagMode; g.msg.textContent = flagMode ? 'Режим флажков' : ''; }]]);
});

game('flappy', 'Крылья', '🐤', 'linear-gradient(#7dd3fc,#0369a1)', 'Лети между трубами', g => {
  const c = g.canvas(300, 440), x = c.getContext('2d');
  let y = 200, v = 0, pipes = [], t = 0, started = false;
  const draw = () => {
    x.fillStyle = '#7dd3fc'; x.fillRect(0, 0, 300, 440);
    x.fillStyle = '#16a34a'; pipes.forEach(p => { x.fillRect(p.x, 0, 46, p.gap); x.fillRect(p.x, p.gap + 130, 46, 440); });
    x.font = '30px sans-serif'; x.fillStyle = '#000'; x.fillText('🐤', 55, y + 11);
  };
  const flap = () => { started = true; v = -6; OS.tone(600, 0.03); };
  c.onpointerdown = flap; g.key = k => { if (k === ' ' || k === 'ArrowUp') flap(); };
  g.msg.textContent = 'Коснись, чтобы лететь'; draw();
  g.loop(dt => {
    if (!started) return;
    g.msg.textContent = '';
    v += 0.35 * dt; y += v * dt; t -= dt;
    if (t <= 0) { pipes.push({ x: 300, gap: 40 + Math.random() * 230 }); t = 100; }
    pipes.forEach(p => { p.x -= 2.2 * dt; if (!p.done && p.x + 46 < 55) { p.done = true; g.score++; } });
    pipes = pipes.filter(p => p.x > -50);
    draw();
    if (y > 430 || y < 5 || pipes.some(p => p.x < 80 && p.x + 46 > 60 && (y - 10 < p.gap || y + 10 > p.gap + 130))) g.over('Игра окончена');
  });
});

game('breakout', 'Арканоид', '🏓', 'linear-gradient(#f472b6,#9d174d)', 'Разбей все кирпичи', g => {
  const c = g.canvas(300, 420), x = c.getContext('2d');
  let pad = 120, b = { x: 150, y: 380, vx: 2.6, vy: -3.6 }, started = false;
  let bricks = Array.from({ length: 35 }, (_, i) => ({ x: 6 + (i % 7) * 42, y: 30 + (i / 7 | 0) * 20, hue: (i / 7 | 0) * 50 }));
  const draw = () => {
    x.clearRect(0, 0, 300, 420);
    bricks.forEach(k => { x.fillStyle = `hsl(${k.hue},80%,60%)`; x.fillRect(k.x, k.y, 38, 15); });
    x.fillStyle = '#fff'; x.fillRect(pad, 395, 64, 10); x.beginPath(); x.arc(b.x, b.y, 6, 0, 7); x.fill();
  };
  const move = p => { pad = Math.max(0, Math.min(236, p)); };
  c.onpointermove = e => { const r = c.getBoundingClientRect(); move((e.clientX - r.left) * 300 / r.width - 32); };
  c.onpointerdown = e => { started = true; c.onpointermove(e); };
  g.key = k => { started = true; if (k === 'ArrowLeft') move(pad - 30); if (k === 'ArrowRight') move(pad + 30); };
  g.msg.textContent = 'Коснись, чтобы запустить'; draw();
  g.loop(dt => {
    if (!started) return draw();
    g.msg.textContent = '';
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < 6) b.vx = Math.abs(b.vx); if (b.x > 294) b.vx = -Math.abs(b.vx); if (b.y < 6) b.vy = Math.abs(b.vy);
    if (b.vy > 0 && b.y > 389 && b.y < 403 && b.x > pad - 6 && b.x < pad + 70) { b.vy = -Math.abs(b.vy); b.vx = (b.x - pad - 32) / 8; }
    const i = bricks.findIndex(k => b.x > k.x - 6 && b.x < k.x + 44 && b.y > k.y - 6 && b.y < k.y + 21);
    if (i >= 0) { bricks.splice(i, 1); b.vy = -b.vy; g.score += 10; OS.tone(700, 0.04); }
    draw();
    if (!bricks.length) g.over('Победа! 🎉'); else if (b.y > 430) g.over('Мяч потерян');
  });
});

game('ttt', 'Крестики-нолики', '❌', 'linear-gradient(#fb7185,#7c3aed)', 'Против умного компьютера', g => {
  const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  let b = Array(9).fill(''), over = false;
  const grid = h('div', { class: 'cells', style: 'grid-template-columns:repeat(3,1fr);max-width:min(100%,260px)' });
  const win = m => LINES.some(l => l.every(i => b[i] === m));
  const draw = () => grid.replaceChildren(...b.map((v, i) => h('button', { 'data-cell': i, style: 'font-size:36px', onclick: () => tap(i) }, v)));
  const check = () => { if (win('✕')) { over = true; g.score = 1; g.msg.textContent = 'Ты победил!'; } else if (win('◯')) { over = true; g.msg.textContent = 'Компьютер победил'; } else if (b.every(Boolean)) { over = true; g.msg.textContent = 'Ничья'; } };
  const tap = i => {
    if (over || b[i]) return;
    b[i] = '✕'; OS.tone(600, 0.04); check();
    if (!over) {
      const free = b.map((v, j) => v ? -1 : j).filter(j => j >= 0);
      const find = m => free.find(j => { b[j] = m; const r = win(m); b[j] = ''; return r; });
      const move = find('◯') ?? find('✕') ?? (free.includes(4) ? 4 : free[Math.random() * free.length | 0]);
      b[move] = '◯'; check();
    }
    draw();
  };
  g.area.append(grid); draw();
});

game('memory', 'Пары', '🃏', 'linear-gradient(#34d399,#0e7490)', 'Тренировка памяти', g => {
  const faces = ['🦀','🚀','🍕','🎸','🐙','🌵','⚡','🎲'];
  const cards = [...faces, ...faces].map(f => [Math.random(), f]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const shown = new Set(), found = new Set(); let moves = 0;
  const grid = h('div', { class: 'cells', style: 'grid-template-columns:repeat(4,1fr);max-width:min(100%,300px)' });
  const draw = () => grid.replaceChildren(...cards.map((f, i) => h('button', { 'data-cell': i, style: 'font-size:28px', onclick: () => tap(i) }, shown.has(i) || found.has(i) ? f : '❔')));
  const tap = i => {
    if (found.has(i) || shown.has(i) || shown.size > 1) return;
    shown.add(i); draw();
    if (shown.size < 2) return;
    const [a, b] = [...shown]; moves++; g.msg.textContent = 'Ходов: ' + moves;
    if (cards[a] === cards[b]) { found.add(a).add(b); shown.clear(); g.score++; OS.tone(900, 0.08); draw(); if (found.size === 16) g.msg.textContent = `Победа за ${moves} ходов! 🎉`; }
    else g.after(700, () => { shown.clear(); draw(); });
  };
  g.area.append(grid); draw();
});
