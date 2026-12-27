'use strict';
const sys = d => OS.app({ system: true, ...d });
const row = (label, control, sub) => h('div', { class: 'row' }, h('div', { class: 'grow' }, label, sub ? h('small', null, sub) : null), control);
const sw = (key, after) => h('button', { class: 'switch' + (OS.state[key] ? ' on' : ''), 'data-switch': key, 'aria-label': key, onclick: e => { OS.set(key, !OS.state[key]); e.target.classList.toggle('on', OS.state[key]); if (after) after(); } });

/* ---------- Настройки ---------- */
sys({ id: 'settings', name: 'Настройки', icon: '⚙️', color: 'linear-gradient(#9a9aa8,#54545f)', mount(body) {
  const draw = () => {
    const s = OS.state, keep = body.scrollTop;
    const chips = (key, list) => h('div', { class: 'bar' }, list.map(([v, t]) => btn(t, () => { OS.set(key, v); if (key === 'orient' && window.Android) Android.orientation(v); draw(); }, s[key] === v ? 'btn' : 'btn alt')));
    const images = OS.fs.list('/Картинки').filter(f => !f.dir && f.node.c.startsWith('data:image/'));
    body.replaceChildren(h('div', { class: 'pad' },
      h('div', { class: 'card' }, row(s.name, btn('Изменить', () => OS.ask('Имя устройства', s.name, v => { OS.set('name', v); draw(); }), 'btn alt'), 'Имя устройства')),
      h('h4', null, 'Обои'),
      h('div', { class: 'swatches' }, [...Object.entries(OS.WALLS).map(([k, v]) => [k, v]), ...images.map(f => [f.path, `url("${f.node.c}")`])].map(([k, v]) =>
        h('button', { class: 'swatch' + (s.wall === k ? ' on' : ''), 'data-wall': k, 'aria-label': k, style: `background-image:${v};background-size:cover`, onclick: () => { OS.set('wall', k); draw(); } }))),
      h('h4', null, 'Оформление'),
      h('div', { class: 'card' }, row('Тёмная тема', sw('dark')), row('Живые обои', sw('live')), row('Анимации', sw('anim'))),
      h('h4', null, 'Акцентный цвет'),
      h('div', { class: 'bar' }, ['#d97757','#3b82f6','#8b5cf6','#10b981','#ec4899','#f59e0b','#64748b'].map(c => h('button', { class: 'swatch' + (s.accent === c ? ' on' : ''), style: `background:${c};width:38px;height:38px`, 'aria-label': c, onclick: () => { OS.set('accent', c); draw(); } })),
        h('input', { type: 'color', value: s.accent, 'aria-label': 'Свой цвет', onchange: e => { OS.set('accent', e.target.value); draw(); } })),
      h('h4', null, 'Форма значков'), chips('radius', [['28%', 'Сквиркл'], ['50%', 'Круг'], ['8%', 'Квадрат']]),
      h('h4', null, 'Размер значков'), chips('icon', [[50, 'Мелкие'], [58, 'Средние'], [68, 'Крупные']]),
      h('h4', null, 'Режим экрана'), chips('orient', [[0, 'Авто'], [1, 'Телефон'], [2, 'Компьютер']]),
      window.Android ? null : h('small', { class: 'muted' }, 'Переключение ориентации работает в APK.'),
      h('h4', null, 'Звук и вибрация'),
      h('div', { class: 'card' }, row('Звуки', sw('sound')), row('Вибрация', sw('vibro')), row('Не беспокоить', sw('dnd'))),
      h('div', null, 'Яркость', OS.slider('bright', 25)), h('div', null, 'Громкость', OS.slider('volume')),
      h('h4', null, 'Защита'),
      h('div', { class: 'card' }, row('PIN-код', btn(s.pin ? 'Отключить' : 'Задать', () => {
        if (s.pin) return OS.ask('Введи текущий PIN', '', v => { if (v === OS.state.pin) { OS.set('pin', ''); draw(); } else OS.toast('Неверный PIN'); });
        OS.ask('Новый PIN (4 цифры)', '', v => { if (!/^\d{4}$/.test(v)) return OS.toast('Нужно ровно 4 цифры'); OS.set('pin', v); draw(); });
      }, 'btn alt'), s.pin ? 'Включён' : 'Выключен')),
      h('h4', null, 'О системе'),
      h('div', { class: 'card' }, row('CLAUDEOS', h('span', { class: 'muted' }, '1.0')), row('Приложений', h('span', { class: 'muted' }, s.installed.length)), row('Занято файлами', h('span', { class: 'muted' }, (OS.fs.size() / 1024).toFixed(1) + ' КБ'))),
      btn('Сбросить всё', () => OS.menu('Удалить все файлы и настройки?', [['Да, сбросить', () => { localStorage.removeItem('claudeos.v1'); location.reload(); }], ['Отмена', () => {}]]), 'btn alt')));
    body.scrollTop = keep;
  };
  draw();
} });

/* ---------- Файлы ---------- */
let clip = null;
sys({ id: 'files', name: 'Файлы', icon: '📁', color: 'linear-gradient(#5fc3ff,#2474e5)', reopen: true, mount(body, w, arg) {
  let dir = arg && OS.fs.get(arg) ? arg : '/';
  const up = () => { dir = OS.fs.parent(dir); draw(); };
  w.back = () => { if (dir === '/') return false; up(); return true; };
  const actions = f => OS.menu(f.name, [
    ['Открыть', () => open(f)],
    ['Переименовать', () => OS.ask('Новое имя', f.name, n => { if (!OS.fs.move(f.path, dir, n)) OS.toast('Не получилось', 'Недопустимое имя или системная папка'); draw(); })],
    ['Копировать', () => { clip = { path: f.path, cut: false }; draw(); }],
    ['Вырезать', () => { clip = { path: f.path, cut: true }; draw(); }],
    [dir === '/Корзина' ? 'Удалить навсегда' : 'В корзину', () => { if (!OS.fs.remove(f.path)) OS.toast('Нельзя удалить', 'Системная папка'); draw(); }],
    dir === '/Корзина' && ['Восстановить в Загрузки', () => { OS.fs.move(f.path, '/Загрузки'); draw(); }]
  ]);
  const fixed = ['/Корзина', '/Рабочий стол', '/Картинки', '/Документы', '/Загрузки', '/Музыка'];
  const open = f => { if (f.dir) { dir = f.path; draw(); } else OS.openFile(f.path); };
  const draw = () => {
    if (!OS.fs.get(dir)) dir = '/';
    const list = OS.fs.list(dir);
    w.title.textContent = 'Файлы — ' + (OS.fs.base(dir) || 'Моё устройство');
    body.replaceChildren(h('div', { class: 'pad' },
      h('div', { class: 'bar' }, dir !== '/' ? btn('‹ Назад', up, 'btn alt') : null,
        btn('＋ Папка', () => OS.ask('Название папки', 'Новая папка', n => { OS.fs.mkdir(dir, n); draw(); })),
        btn('＋ Файл', () => OS.ask('Название файла', 'Заметка.txt', n => { OS.fs.create(dir, n); draw(); })),
        clip ? btn('Вставить', () => { const ok = clip.cut ? OS.fs.move(clip.path, dir) : OS.fs.copy(clip.path, dir); if (!ok) OS.toast('Не удалось вставить'); if (clip.cut) clip = null; draw(); }, 'btn alt') : null,
        dir === '/Корзина' && list.length ? btn('Очистить', () => { list.forEach(f => OS.fs.remove(f.path)); draw(); }, 'btn alt') : null),
      h('small', { class: 'muted' }, dir),
      list.length ? h('div', { class: 'card' }, list.map(f => h('div', { class: 'row', 'data-file': f.name },
        h('button', { class: 'grow row', style: 'border:0;padding:0', onclick: () => open(f) }, h('span', null, f.dir ? '📁' : f.node.c.startsWith('data:image/') ? '🖼️' : '📄'), h('div', { class: 'grow' }, f.name, h('small', null, f.dir ? Object.keys(f.node.k).length + ' объектов' : f.node.c.length + ' байт'))),
        fixed.includes(f.path) ? null : h('button', { 'aria-label': 'Действия', onclick: () => actions(f) }, '⋯')))) : h('p', { class: 'muted' }, 'Папка пуста')));
  };
  w.on(window, 'focus', draw);
  draw();
} });

/* ---------- Заметки ---------- */
sys({ id: 'notes', name: 'Заметки', icon: '📝', color: 'linear-gradient(#ffd75e,#f4a21b)', reopen: true, mount(body, w, arg) {
  let path = null, timer = null, area = null;
  const flush = () => {
    if (!timer) return; clearTimeout(timer); timer = null;
    if (!OS.fs.write(path, area.value)) path = OS.fs.create('/Документы', OS.fs.base(path), area.value) || path;
  };
  w.cleanup(flush);
  w.on(document, 'visibilitychange', flush);
  const list = () => {
    flush(); path = null; w.title.textContent = 'Заметки';
    const files = OS.fs.list('/Документы').filter(f => !f.dir);
    body.replaceChildren(h('div', { class: 'pad' }, btn('＋ Новая заметка', () => edit(OS.fs.create('/Документы', 'Заметка.txt'))),
      h('div', { class: 'card' }, files.map(f => h('button', { class: 'row', onclick: () => edit(f.path) }, h('div', { class: 'grow' }, f.name, h('small', null, f.node.c.slice(0, 60) || 'Пусто')))))));
  };
  const edit = p => {
    const n = p && OS.fs.get(p); if (!n) return list();
    path = p; w.title.textContent = OS.fs.base(p);
    const count = h('small', { class: 'muted' }, n.c.length + ' симв.');
    area = h('textarea', { style: 'flex:1;width:100%;resize:none;padding:14px;background:var(--card);border-radius:14px', placeholder: 'Пиши здесь…', 'aria-label': 'Текст' });
    area.value = n.c;
    area.oninput = () => { count.textContent = area.value.length + ' симв.'; clearTimeout(timer); timer = setTimeout(flush, 400); };
    body.replaceChildren(h('div', { class: 'pad', style: 'height:100%' }, h('div', { class: 'bar' }, btn('‹ Все заметки', list, 'btn alt'), count), area));
  };
  w.back = () => { if (!path) return false; list(); return true; };
  if (arg) edit(arg); else list();
} });

/* ---------- Калькулятор ---------- */
OS.calc = function (src) {
  const t = src.replace(/,/g, '.').match(/\d+(\.\d*)?|\.\d+|[-+×÷*/%()]/g) || [];
  if (t.join('') !== src.replace(/,/g, '.').replace(/\s/g, '')) return NaN;
  let i = 0;
  const atom = () => {
    const x = t[i++];
    let v = x === '-' ? -atom() : x === '(' ? sum() : /^[\d.]/.test(x || '') ? +x : NaN;
    if (x === '(' && t[i++] !== ')') v = NaN;
    while (t[i] === '%') { i++; v /= 100; }
    return v;
  };
  const prod = () => { let v = atom(); while (['×','÷','*','/'].includes(t[i])) { const op = t[i++], b = atom(); v = op === '×' || op === '*' ? v * b : v / b; } return v; };
  const sum = () => { let v = prod(); while (t[i] === '+' || t[i] === '-') { const op = t[i++], b = prod(); v = op === '+' ? v + b : v - b; } return v; };
  const v = sum();
  return i === t.length ? v : NaN;
};
sys({ id: 'calc', name: 'Калькулятор', icon: '🧮', color: 'linear-gradient(#555,#1c1c1e)', mount(body, w) {
  let expr = '', done = false;
  const out = h('div', { class: 'big', 'data-out': '1', style: 'min-height:70px;padding:8px;word-break:break-all' }, '0');
  const press = k => {
    OS.tone(700, 0.03);
    if (done && /[\d(.]/.test(k)) expr = '';
    done = false;
    if (k === 'C') expr = '';
    else if (k === '⌫') expr = expr.slice(0, -1);
    else if (k === '=') { if (!expr) return; const v = OS.calc(expr); expr = Number.isFinite(v) ? String(+v.toPrecision(12)) : ''; done = true; if (!expr) return void (out.textContent = 'Ошибка'); if (expr.includes('e')) { out.textContent = expr; expr = ''; return; } }
    else if (expr.length < 60) expr += k;
    out.textContent = expr || '0';
  };
  body.append(h('div', { style: 'height:100%;display:flex;flex-direction:column' }, out,
    h('div', { class: 'keys', style: 'flex:1' }, ['C','(',')','÷','7','8','9','×','4','5','6','-','1','2','3','+','%','0','.','=','⌫'].map(k => h('button', { class: /[÷×\-+=]/.test(k) ? 'op' : '', 'data-k': k, onclick: () => press(k) }, k)))));
  w.keys(e => { const k = { Enter: '=', Backspace: '⌫', Escape: 'C', '*': '×', '/': '÷', ',': '.' }[e.key] || e.key; if (/^[\d.()+\-×÷%=C⌫]$/.test(k)) { e.preventDefault(); press(k); } });
} });

/* ---------- Часы: часы, секундомер, таймер ---------- */
OS.timer = { end: 0 };
setInterval(() => { if (OS.timer.end && Date.now() >= OS.timer.end) { OS.timer.end = 0; OS.toast('⏰ Таймер', 'Время вышло!'); OS.vibrate(600); [0, 250, 500].forEach(d => setTimeout(() => OS.tone(1000, 0.2, 'square'), d)); } }, 250);
const mmss = ms => `${String(Math.floor(ms / 60000)).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
sys({ id: 'clock', name: 'Часы', icon: '⏰', color: 'linear-gradient(#2b2b3a,#000)', mount(body, w) {
  let tab = 0, run = 0, total = 0, laps = [];
  const view = h('div', { class: 'pad' }), big = h('div', { class: 'big' }), extra = h('div', { class: 'pad' });
  const elapsed = () => total + (run ? Date.now() - run : 0);
  const tick = () => {
    big.textContent = tab === 0 ? new Date().toLocaleTimeString('ru') : tab === 1 ? mmss(elapsed()) + '.' + Math.floor(elapsed() / 100) % 10 : mmss(Math.ceil(Math.max(0, OS.timer.end - Date.now()) / 1000) * 1000);
  };
  const draw = () => {
    const tabs = h('div', { class: 'bar' }, ['Часы', 'Секундомер', 'Таймер'].map((t, i) => btn(t, () => { tab = i; draw(); }, tab === i ? 'btn' : 'btn alt')));
    if (tab === 0) extra.replaceChildren(h('div', { class: 'card' }, [['Прага','Europe/Prague'],['Москва','Europe/Moscow'],['Лондон','Europe/London'],['Нью-Йорк','America/New_York'],['Токио','Asia/Tokyo']].map(([n, z]) => row(n, h('b', null, new Date().toLocaleTimeString('ru', { timeZone: z, hour: '2-digit', minute: '2-digit' }))))));
    if (tab === 1) extra.replaceChildren(h('div', { class: 'bar' }, btn(run ? 'Стоп' : 'Старт', () => { if (run) { total = elapsed(); run = 0; } else run = Date.now(); draw(); }),
      btn('Круг', () => { if (run) { laps.unshift(big.textContent); draw(); } }, 'btn alt'), btn('Сброс', () => { run = total = 0; laps = []; draw(); }, 'btn alt')),
      h('div', { class: 'card' }, laps.map((l, i) => row('Круг ' + (laps.length - i), h('b', null, l)))));
    if (tab === 2) extra.replaceChildren(h('div', { class: 'bar' }, [1, 3, 5, 10, 25].map(m => btn(m + ' мин', () => { OS.timer.end = Date.now() + m * 60000; tick(); }, 'btn alt')), btn('Отмена', () => { OS.timer.end = 0; tick(); })),
      h('small', { class: 'muted' }, 'Таймер работает, пока CLAUDEOS открыта, даже если закрыть это окно.'));
    view.replaceChildren(tabs, big, extra); tick();
  };
  body.append(view); draw(); w.every(100, tick);
} });

/* ---------- Календарь ---------- */
sys({ id: 'calendar', name: 'Календарь', icon: '📅', color: 'linear-gradient(#ff7b72,#d93a3a)', mount(body) {
  const now = new Date(); let y = now.getFullYear(), m = now.getMonth(), day = now.getDate();
  const draw = () => {
    const first = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
    const key = d => `${y}-${m + 1}-${d}`;
    day = Math.min(day, days);
    const events = OS.state.events[key(day)] || [];
    const shift = n => { const d = new Date(y, m + n, 1); y = d.getFullYear(); m = d.getMonth(); draw(); };
    body.replaceChildren(h('div', { class: 'pad' },
      h('div', { class: 'bar', style: 'justify-content:space-between' }, btn('‹', () => shift(-1), 'btn alt'), h('h3', null, new Date(y, m).toLocaleDateString('ru', { month: 'long', year: 'numeric' })), btn('›', () => shift(1), 'btn alt')),
      h('div', { class: 'cells', style: 'grid-template-columns:repeat(7,1fr);align-self:center' }, ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(d => h('small', { style: 'text-align:center' }, d)), Array.from({ length: first }, () => h('i')),
        Array.from({ length: days }, (_, i) => h('button', { style: i + 1 === day ? 'background:var(--accent);color:#fff;font-size:14px' : 'font-size:14px', onclick: () => { day = i + 1; draw(); } }, i + 1 + (OS.state.events[key(i + 1)] ? '•' : '')))),
      btn('＋ Событие', () => OS.ask(`Событие на ${day}.${m + 1}`, '', t => { OS.set('events', { ...OS.state.events, [key(day)]: [...events, t] }); draw(); })),
      h('div', { class: 'card' }, events.map((t, i) => row(t, h('button', { 'aria-label': 'Удалить', onclick: () => { const all = { ...OS.state.events }, rest = events.filter((_, j) => j !== i); if (rest.length) all[key(day)] = rest; else delete all[key(day)]; OS.set('events', all); draw(); } }, '✕'))))));
  };
  draw();
} });

/* ---------- Галерея и Рисование ---------- */
sys({ id: 'gallery', name: 'Галерея', icon: '🖼️', color: 'linear-gradient(#ff9ac1,#8b5cf6)', reopen: true, mount(body, w, arg) {
  let open = null;
  const images = () => OS.fs.list('/Картинки').filter(f => !f.dir && f.node.c.startsWith('data:image/'));
  const importFile = e => {
    const file = e.target.files[0]; if (!file) return;
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 1000 / Math.max(img.width, img.height));
      const c = h('canvas'); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); OS.fs.create('/Картинки', 'Фото.jpg', c.toDataURL('image/jpeg', 0.8)); draw();
    };
    img.onerror = () => OS.toast('Не удалось открыть картинку');
    img.src = url;
  };
  const show = p => {
    const n = OS.fs.get(p); if (!n) return draw(); open = p;
    body.replaceChildren(h('div', { class: 'pad' }, h('div', { class: 'bar' }, btn('‹', draw, 'btn alt'), btn('Сделать обоями', () => { OS.set('wall', p); OS.toast('Обои изменены'); }),
      btn('Удалить', () => { if (OS.state.wall === p) OS.set('wall', 'sunset'); OS.fs.remove(p); draw(); }, 'btn alt')), h('img', { src: n.c, style: 'width:100%;max-height:70vh;object-fit:contain;border-radius:14px', alt: OS.fs.base(p) })));
  };
  const draw = () => {
    open = null;
    const list = images();
    body.replaceChildren(h('div', { class: 'pad' }, h('label', { class: 'btn', style: 'align-self:flex-start' }, '＋ Фото с телефона', h('input', { type: 'file', accept: 'image/*', style: 'display:none', onchange: importFile })),
      list.length ? h('div', { class: 'thumbs' }, list.map(f => h('button', { onclick: () => show(f.path) }, h('img', { src: f.node.c, alt: f.name })))) : h('p', { class: 'muted' }, 'Нарисуй что-нибудь в «Рисовании» или добавь фото.')));
  };
  w.back = () => { if (!open) return false; draw(); return true; };
  w.on(window, 'focus', draw);
  if (arg) show(arg); else draw();
} });
sys({ id: 'paint', name: 'Рисование', icon: '🎨', color: 'linear-gradient(135deg,#ffcb52,#ff5a78,#5a8bff)', mount(body) {
  const c = h('canvas', { width: 600, height: 800, style: 'background:#fff;border-radius:14px;width:auto;height:auto;max-height:100%;min-height:0' });
  const x = c.getContext('2d');
  let color = '#17161c', size = 8, last = null, undo = [];
  x.fillStyle = '#fff'; x.fillRect(0, 0, 600, 800);
  const pos = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * 600 / r.width, (e.clientY - r.top) * 800 / r.height]; };
  const line = (a, b) => { x.strokeStyle = color; x.lineWidth = size; x.lineCap = 'round'; x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); };
  c.onpointerdown = e => { c.setPointerCapture(e.pointerId); undo.push(x.getImageData(0, 0, 600, 800)); if (undo.length > 15) undo.shift(); last = pos(e); line(last, last); };
  c.onpointermove = e => { if (!last) return; const p = pos(e); line(last, p); last = p; };
  c.onpointerup = c.onpointercancel = () => { last = null; };
  body.append(h('div', { class: 'stage' }, h('div', { class: 'bar' }, ['#17161c','#ef4444','#f59e0b','#10b981','#3b82f6','#8b5cf6','#ffffff'].map(k => h('button', { style: `width:28px;height:28px;border-radius:50%;background:${k};box-shadow:0 0 0 1px var(--dim)`, 'aria-label': k, onclick: () => { color = k; } })),
    h('input', { type: 'range', min: 2, max: 50, value: 8, style: 'width:90px', 'aria-label': 'Толщина', oninput: e => { size = +e.target.value; } })),
    h('div', { class: 'bar' }, btn('↶', () => { const d = undo.pop(); if (d) x.putImageData(d, 0, 0); }, 'btn alt'), btn('Очистить', () => { undo.push(x.getImageData(0, 0, 600, 800)); x.fillStyle = '#fff'; x.fillRect(0, 0, 600, 800); }, 'btn alt'),
      btn('Сохранить', () => { if (OS.fs.create('/Картинки', 'Рисунок.jpg', c.toDataURL('image/jpeg', 0.85))) OS.toast('Сохранено в Картинки'); })),
    h('div', { style: 'flex:1;min-height:0;display:flex;justify-content:center;width:100%' }, c)));
} });

/* ---------- Музыка (синтезатор мелодий) ---------- */
const TRACKS = [
  ['Ночной краб', 'triangle', 260, [220,0,330,294,0,262,247,0,220,262,330,0,392,330,294,0]],
  ['Пиксельный рассвет', 'square', 170, [262,330,392,523,392,330,294,370,440,587,440,370,330,392,494,392]],
  ['Дождь в Праге', 'sine', 380, [392,0,349,330,0,294,262,0,294,330,0,349,330,294,262,0]]
];
const player = OS.player = { i: 0, t: null, n: 0,
  play(i) { this.stop(); this.i = (i + TRACKS.length) % TRACKS.length; const [, type, ms, notes] = TRACKS[this.i]; this.t = setInterval(() => { const f = notes[this.n++ % notes.length]; if (f) OS.tone(f, ms / 700, type, type === 'square' ? 0.4 : 1.4); }, ms); },
  stop() { clearInterval(this.t); this.t = null; this.n = 0; } };
document.addEventListener('visibilitychange', () => { if (document.hidden) player.stop(); });
sys({ id: 'music', name: 'Музыка', icon: '🎵', color: 'linear-gradient(#ff5f8f,#c01c6b)', mount(body, w) {
  let shown = '';
  const draw = () => {
    shown = `${player.i}:${!!player.t}`;
    body.replaceChildren(h('div', { class: 'pad' }, h('div', { style: 'font-size:90px;text-align:center' }, player.t ? '💿' : '🎧'), h('h2', { style: 'text-align:center' }, TRACKS[player.i][0]),
      h('div', { class: 'bar', style: 'justify-content:center' }, btn('⏮', () => { player.play(player.i - 1); draw(); }, 'btn alt'), btn(player.t ? '⏸ Пауза' : '▶ Играть', () => { if (player.t) player.stop(); else player.play(player.i); draw(); }), btn('⏭', () => { player.play(player.i + 1); draw(); }, 'btn alt')),
      OS.slider('volume'), OS.state.sound ? null : h('p', { class: 'muted' }, 'Звуки выключены в настройках.'),
      h('div', { class: 'card' }, TRACKS.map((t, i) => h('button', { class: 'row', onclick: () => { player.play(i); draw(); } }, (i === player.i && player.t ? '▶ ' : '♪ ') + t[0])))));
  };
  draw(); w.every(500, () => { if (shown !== `${player.i}:${!!player.t}`) draw(); }); w.cleanup(() => player.stop());
} });

/* ---------- Терминал ---------- */
sys({ id: 'terminal', name: 'Терминал', icon: '⌨️', color: 'linear-gradient(#333,#050505)', mount(body) {
  let cwd = '/';
  const out = h('div', { 'data-term': '1', style: 'white-space:pre-wrap;word-break:break-word' });
  const input = h('input', { style: 'flex:1;color:inherit;min-width:0', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Команда' });
  const print = t => { out.append(t + '\n'); body.scrollTop = body.scrollHeight; };
  const abs = p => {
    const st = [];
    for (const x of (p.startsWith('/') ? p : cwd + '/' + p).split('/')) { if (x === '..') st.pop(); else if (x && x !== '.') st.push(x); }
    return '/' + st.join('/');
  };
  const run = line => {
    const redirect = line.match(/^echo\s+(.*?)\s*>\s*(.+)$/);
    if (redirect) { const p = abs(redirect[2].replace(/"/g, '')); return void (OS.fs.get(p) ? OS.fs.write(p, redirect[1]) : OS.fs.get(OS.fs.parent(p)) && OS.fs.create(OS.fs.parent(p), OS.fs.base(p), redirect[1])); }
    const [cmd, ...a] = (line.match(/"[^"]*"|\S+/g) || []).map(s => s.replace(/^"|"$/g, ''));
    const fail = () => print('Ошибка: проверь путь или имя');
    const node = a[0] !== undefined ? OS.fs.get(abs(a[0])) : null;
    switch (cmd) {
      case undefined: return;
      case 'help': return print('ls cd pwd cat mkdir touch rm mv cp echo open apps date calc neofetch clear\nИмена с пробелами — в кавычках.');
      case 'ls': { const p = abs(a[0] || '.'); return OS.fs.get(p) && OS.fs.get(p).d ? print(OS.fs.list(p).map(f => f.name + (f.dir ? '/' : '')).join('\n') || '(пусто)') : fail(); }
      case 'cd': { const p = abs(a[0] || '/'); if (OS.fs.get(p) && OS.fs.get(p).d) cwd = p; else fail(); return; }
      case 'pwd': return print(cwd);
      case 'cat': return node && !node.d ? print(node.c.startsWith('data:') ? '(двоичный файл)' : node.c) : fail();
      case 'mkdir': case 'touch': { if (!a[0]) return fail(); const p = abs(a[0]), d = OS.fs.parent(p); if (!OS.fs.get(d) || !OS.fs.get(d).d || !(cmd === 'mkdir' ? OS.fs.mkdir(d, OS.fs.base(p)) : OS.fs.create(d, OS.fs.base(p)))) fail(); return; }
      case 'rm': if (!node || !OS.fs.remove(abs(a[0]))) fail(); return;
      case 'mv': case 'cp': {
        if (!node || !a[1]) return fail();
        const to = abs(a[1]), toNode = OS.fs.get(to);
        const ok = toNode && toNode.d ? (cmd === 'mv' ? OS.fs.move : OS.fs.copy)(abs(a[0]), to) : cmd === 'mv' && !toNode && OS.fs.get(OS.fs.parent(to)) && OS.fs.move(abs(a[0]), OS.fs.parent(to), OS.fs.base(to));
        if (!ok) fail(); return;
      }
      case 'echo': return print(a.join(' '));
      case 'open': return OS.apps[a[0]] ? void OS.open(a[0]) : node ? void OS.openFile(abs(a[0])) : fail();
      case 'apps': return print(OS.state.installed.join(' '));
      case 'date': return print(new Date().toLocaleString('ru'));
      case 'calc': return print(String(OS.calc(a.join(''))));
      case 'neofetch': return print(`  ✳  ${OS.state.name}\n  ОС: CLAUDEOS 1.0\n  Экран: ${innerWidth}×${innerHeight}\n  Режим: ${innerWidth > innerHeight ? 'компьютер' : 'телефон'}\n  Приложений: ${OS.state.installed.length}`);
      case 'clear': return out.replaceChildren();
      default: print(cmd + ': команда не найдена (help)');
    }
  };
  const form = h('form', { style: 'display:flex;gap:8px', onsubmit: e => { e.preventDefault(); print(`${cwd} $ ${input.value}`); run(input.value.trim()); input.value = ''; body.scrollTop = body.scrollHeight; } }, h('span', null, '$'), input);
  body.append(h('div', { style: 'min-height:100%;background:#0c0c10;color:#7ef29a;font:13px monospace;padding:12px', onclick: () => input.focus() }, out, form));
  print('CLAUDEOS terminal. Набери help.');
} });

/* ---------- Магазин ---------- */
sys({ id: 'store', name: 'Магазин', icon: '🛍️', color: 'linear-gradient(#44d6ff,#4f46e5)', mount(body, w) {
  let cat = 'Все', busy = null;
  const draw = () => {
    const apps = Object.values(OS.apps).filter(a => !a.system && (cat === 'Все' || (cat === 'Игры') === !!a.game));
    body.replaceChildren(h('div', { class: 'pad' },
      h('div', { class: 'card', style: 'padding:18px;background:linear-gradient(120deg,var(--accent),#7c5cff);color:#fff' }, h('h2', null, 'Магазин CLAUDEOS'), 'Всё бесплатно и работает без интернета'),
      h('div', { class: 'bar' }, ['Все', 'Игры', 'Программы'].map(c => btn(c, () => { cat = c; draw(); }, c === cat ? 'btn' : 'btn alt'))),
      h('div', { class: 'card' }, apps.map(a => {
        const has = OS.state.installed.includes(a.id);
        return h('div', { class: 'row', 'data-store': a.id }, OS.tile(a.id), h('div', { class: 'grow' }, a.name, h('small', null, a.desc || '')),
          busy === a.id ? h('span', { class: 'muted' }, 'Установка…') : has ? h('div', { class: 'bar' }, btn('Открыть', () => OS.open(a.id)), h('button', { 'aria-label': 'Удалить', onclick: () => { OS.uninstall(a.id); draw(); } }, '🗑')) :
            btn('Получить', () => { if (busy) return; busy = a.id; draw(); const t = setTimeout(() => { busy = null; OS.set('installed', [...OS.state.installed, a.id]); OS.toast('Установлено', a.name); draw(); }, 700); w.cleanup(() => clearTimeout(t)); }, 'btn alt'));
      }))));
  };
  draw(); w.on(window, 'focus', draw);
} });

/* ---------- приложения из магазина ---------- */
OS.app({ id: 'todo', name: 'Задачи', icon: '✅', color: 'linear-gradient(#54e08a,#149a57)', desc: 'Список дел с виджетом', mount(body) {
  const draw = () => {
    const list = OS.state.todos;
    const input = h('input', { class: 'field', placeholder: 'Новая задача', maxlength: 100, style: 'flex:1;width:0;min-width:0' });
    body.replaceChildren(h('div', { class: 'pad' }, h('form', { class: 'bar', onsubmit: e => { e.preventDefault(); const text = input.value.trim(); if (text) { OS.set('todos', [...list, { text }]); draw(); } } }, input, h('button', { class: 'btn', type: 'submit' }, '＋')),
      h('div', { class: 'card' }, list.map((t, i) => h('div', { class: 'row' }, h('button', { class: 'grow', style: 'text-align:left' + (t.done ? ';text-decoration:line-through;opacity:.5' : ''), onclick: () => { OS.set('todos', list.map((x, j) => j === i ? { ...x, done: !x.done } : x)); draw(); } }, (t.done ? '☑ ' : '☐ ') + t.text),
        h('button', { 'aria-label': 'Удалить', onclick: () => { OS.set('todos', list.filter((_, j) => j !== i)); draw(); } }, '✕'))))));
  };
  draw();
} });
OS.app({ id: 'piano', name: 'Пианино', icon: '🎹', color: 'linear-gradient(#eee,#888)', desc: 'Две октавы', mount(body, w) {
  const names = ['До','До#','Ре','Ре#','Ми','Фа','Фа#','Соль','Соль#','Ля','Ля#','Си'];
  const play = i => OS.tone(261.63 * 2 ** (i / 12), 0.6, 'triangle', 1.6);
  body.append(h('div', { class: 'keys', style: 'grid-template-columns:repeat(6,minmax(0,1fr));gap:5px' }, Array.from({ length: 24 }, (_, i) => h('button', { style: names[i % 12].includes('#') ? 'background:#222;color:#fff;font-size:14px' : 'background:#fff;color:#222;font-size:14px', onpointerdown: () => play(i) }, names[i % 12]))));
  w.keys(e => { const i = 'zsxdcvgbhnjmq2w3er5t6y7u'.indexOf(e.key); if (i >= 0 && !e.repeat) play(i); });
} });
OS.app({ id: 'converter', name: 'Конвертер', icon: '📐', color: 'linear-gradient(#5eead4,#0f766e)', desc: 'Длина, вес, температура', mount(body) {
  const K = { 'Длина': { 'м': 1, 'км': 1000, 'см': 0.01, 'дюйм': 0.0254, 'миля': 1609.344 }, 'Вес': { 'кг': 1, 'г': 0.001, 'т': 1000, 'фунт': 0.45359237 }, 'Температура': { '°C': 1, '°F': 1, 'K': 1 } };
  const sel = (list, i = 0) => { const s = h('select', { class: 'field' }, list.map(x => h('option', null, x))); s.selectedIndex = i; return s; };
  const kind = sel(Object.keys(K)), val = h('input', { class: 'field', type: 'number', value: 1, 'aria-label': 'Значение' }), res = h('div', { class: 'big' }), units = h('div', { class: 'bar' });
  let from, to;
  const calc = () => {
    const v = parseFloat(val.value), a = from.value, b = to.value;
    if (!Number.isFinite(v)) return void (res.textContent = '—');
    let out;
    if (kind.value === 'Температура') { const c = a === '°F' ? (v - 32) / 1.8 : a === 'K' ? v - 273.15 : v; out = b === '°F' ? c * 1.8 + 32 : b === 'K' ? c + 273.15 : c; }
    else out = v * K[kind.value][a] / K[kind.value][b];
    res.textContent = +out.toPrecision(8) + ' ' + b;
  };
  const build = () => { const u = Object.keys(K[kind.value]); from = sel(u); to = sel(u, 1); from.onchange = to.onchange = calc; units.replaceChildren(from, to); calc(); };
  kind.onchange = build; val.oninput = calc;
  body.append(h('div', { class: 'pad' }, kind, val, units, res)); build();
} });
