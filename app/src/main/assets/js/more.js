'use strict';
const center = (...k) => h('div', { class: 'pad', style: 'align-items:center;text-align:center' }, ...k);
const rnd = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;

OS.app({ id: 'passgen', name: 'Пароли', icon: '🔑', color: 'linear-gradient(#fbbf24,#92400e)', desc: 'Надёжные случайные пароли', mount(body) {
  let len = 16;
  const out = h('input', { class: 'field', readonly: '', 'data-pass': '1', style: 'text-align:center;font:18px monospace' }), label = h('b');
  const make = () => { const abc = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%&*?'; out.value = Array.from({ length: len }, () => abc[rnd(abc.length)]).join(''); label.textContent = 'Длина: ' + len; };
  body.append(center(out, label, h('input', { type: 'range', min: 8, max: 32, value: len, 'aria-label': 'Длина', oninput: e => { len = +e.target.value; make(); } }),
    btn('Новый пароль', make), btn('Скопировать', () => { out.select(); const ok = document.execCommand('copy'); OS.toast(ok ? 'Скопировано' : 'Не удалось скопировать'); }, 'btn alt')));
  make();
} });

OS.app({ id: 'dice', name: 'Кубик', icon: '🎲', color: 'linear-gradient(#f87171,#7f1d1d)', desc: 'Кубики и монетка', mount(body) {
  const res = h('div', { 'data-res': '1', style: 'font-size:72px;min-height:96px' }, '🎲');
  const roll = text => { res.textContent = text; OS.tone(500, 0.08); OS.vibrate(40); };
  body.append(center(res, h('div', { class: 'bar' }, btn('1 кубик', () => roll(1 + rnd(6))), btn('2 кубика', () => roll(`${1 + rnd(6)} · ${1 + rnd(6)}`)), btn('Монетка', () => roll(rnd(2) ? 'Орёл' : 'Решка'), 'btn alt'))));
} });

OS.app({ id: 'metronome', name: 'Метроном', icon: '🥁', color: 'linear-gradient(#c084fc,#581c87)', desc: 'Ритм 40–220 ударов', mount(body, w) {
  let bpm = 100, t = null, n = 0;
  const big = h('div', { class: 'big' }), dot = h('div', { style: 'font-size:60px' }, '○'), b = btn('▶ Старт', () => { if (t) stop(); else start(); });
  const stop = () => { clearInterval(t); t = null; b.textContent = '▶ Старт'; dot.textContent = '○'; };
  const start = () => { clearInterval(t); b.textContent = '⏸ Стоп'; t = setInterval(() => { if (document.hidden) return; OS.tone(n % 4 ? 700 : 1100, 0.05, 'square', 0.6); dot.textContent = n++ % 2 ? '○' : '●'; }, 60000 / bpm); };
  const show = () => { big.textContent = bpm; };
  body.append(center(dot, big, h('input', { type: 'range', min: 40, max: 220, value: bpm, 'aria-label': 'Темп', oninput: e => { bpm = +e.target.value; show(); if (t) start(); } }), b));
  w.cleanup(stop); show();
} });

OS.app({ id: 'colors', name: 'Палитра', icon: '🌈', color: 'linear-gradient(135deg,#f43f5e,#facc15,#22d3ee)', desc: 'Подбор цветов', mount(body) {
  const list = h('div', { class: 'card' });
  const make = () => { const base = rnd(360); list.replaceChildren(...[0, 30, 180, 210, 300].map(d => { const c = h('canvas').getContext('2d'); c.fillStyle = `hsl(${(base + d) % 360},70%,55%)`; const hex = c.fillStyle;
    return h('div', { class: 'row' }, h('div', { style: `width:44px;height:44px;border-radius:12px;background:${hex}` }), h('b', { class: 'grow' }, hex), btn('В тему', () => OS.set('accent', hex), 'btn alt')); })); };
  body.append(h('div', { class: 'pad' }, btn('Новая палитра', make), list)); make();
} });

OS.app({ id: 'counter', name: 'Счётчик', icon: '🔢', color: 'linear-gradient(#38bdf8,#075985)', desc: 'Считает что угодно', mount(body) {
  const out = h('div', { class: 'big', style: 'font-size:90px' });
  const set = v => { OS.state.count = Math.max(0, v); OS.save(); out.textContent = OS.state.count; OS.vibrate(15); };
  body.append(center(out, h('button', { class: 'btn', style: 'font-size:40px;width:160px;height:160px', onclick: () => set(OS.state.count + 1) }, '+1'), h('div', { class: 'bar' }, btn('−1', () => set(OS.state.count - 1), 'btn alt'), btn('Сброс', () => set(0), 'btn alt'))));
  out.textContent = OS.state.count = OS.state.count || 0;
} });

OS.app({ id: 'breath', name: 'Дыхание', icon: '🫧', color: 'linear-gradient(#99f6e4,#0d9488)', desc: 'Спокойный ритм 4–4–4', mount(body, w) {
  const circle = h('div', { style: 'width:160px;height:160px;margin:40px;border-radius:50%;background:var(--accent);transition:transform 4s ease-in-out;transform:scale(.6)' }), text = h('h2', null, 'Вдох');
  let step = 0;
  const next = () => { const p = step++ % 3; text.textContent = ['Вдох', 'Задержи', 'Выдох'][p]; circle.style.transform = `scale(${p === 2 ? .6 : 1.15})`; };
  body.append(center(text, circle)); const first = setTimeout(next, 50); w.cleanup(() => clearTimeout(first)); w.every(4000, next);
} });

game('simon', 'Саймон', '🚦', 'linear-gradient(#4ade80,#1d4ed8)', 'Повтори мелодию', g => {
  const seq = []; let pos = 0, lock = true;
  const pads = ['#ef4444', '#22c55e', '#3b82f6', '#eab308'].map((c, i) => h('button', { 'data-cell': i, 'aria-label': 'Цвет ' + (i + 1), style: `background:${c};opacity:.45`, onclick: () => tap(i) }));
  const flash = i => { pads[i].style.opacity = 1; OS.tone([330, 415, 494, 587][i], 0.3); g.after(300, () => { pads[i].style.opacity = .45; }); };
  const round = () => { lock = true; pos = 0; seq.push(rnd(4)); g.msg.textContent = 'Запоминай'; seq.forEach((v, i) => g.after(600 + i * 500, () => flash(v))); g.after(600 + seq.length * 500, () => { lock = false; g.msg.textContent = 'Повтори'; }); };
  const tap = i => { if (lock) return; flash(i); if (seq[pos] !== i) { lock = true; return g.over('Ошибка!'); } if (++pos === seq.length) { lock = true; g.score++; g.after(500, round); } };
  g.area.append(h('div', { class: 'cells', style: 'grid-template-columns:1fr 1fr' }, pads)); round();
});

game('mole', 'Поймай краба', '🦀', 'linear-gradient(#fdba74,#c2410c)', '30 секунд на реакцию', g => {
  let at = -1, left = 30;
  const cells = Array.from({ length: 9 }, (_, i) => h('button', { 'data-cell': i, style: 'font-size:36px', onclick: () => { if (i === at && left > 0) { g.score++; OS.tone(800, 0.05); move(); } } }));
  const move = () => { if (at >= 0) cells[at].textContent = ''; at = (at + 1 + rnd(8)) % 9; cells[at].textContent = '🦀'; };
  g.area.append(h('div', { class: 'cells', style: 'grid-template-columns:repeat(3,1fr)' }, cells));
  move(); g.every(900, move); g.every(1000, () => { g.msg.textContent = `Осталось ${--left} с`; if (left <= 0) g.over('Время вышло!'); });
});
