'use strict';
const WALLS = {
  sunset: 'linear-gradient(135deg,#ff9a5a,#d9577f,#5b3a9e)', ocean: 'linear-gradient(160deg,#0f2b5b,#1477a8,#59d3c5)',
  aurora: 'linear-gradient(140deg,#07131f,#0e5c55,#59c98a,#2a1b52)', clay: 'linear-gradient(150deg,#f2c9a0,#d97757,#7a3b2e)',
  night: 'radial-gradient(circle at 70% 15%,#4a3f8f,#14122b 55%,#05050c)', candy: 'linear-gradient(135deg,#a18cff,#ff8fc7,#ffd28a)',
  forest: 'linear-gradient(170deg,#b7d98b,#3f7d4e,#10261c)', mono: 'linear-gradient(135deg,#555,#111)'
};
OS.WALLS = WALLS;
OS.app = def => { OS.apps[def.id] = def; };
const isDesktop = () => innerWidth > innerHeight;

OS.tile = id => { const a = OS.apps[id]; return h('div', { class: 'tile', style: `background:${a.color}` }, a.icon); };

/* долгое нажатие и правый клик */
function hold(el, fn) {
  let timer, fired = false, x, y;
  el.addEventListener('pointerdown', e => { fired = false; x = e.clientX; y = e.clientY; clearTimeout(timer); timer = setTimeout(() => { fired = true; OS.vibrate(30); fn(); }, 500); });
  el.addEventListener('pointermove', e => { if (Math.hypot(e.clientX - x, e.clientY - y) > 10) clearTimeout(timer); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => el.addEventListener(n, () => clearTimeout(timer)));
  el.addEventListener('contextmenu', e => { e.preventDefault(); clearTimeout(timer); if (!fired) { fired = true; fn(); } });
  el.addEventListener('click', e => { if (fired) { e.stopImmediatePropagation(); fired = false; } }, true);
}
OS.hold = hold;

/* ---------- всплывающие окна ---------- */
OS.sheet = function (title, ...content) {
  const bg = h('div', { class: 'sheet-bg' }, h('div', { class: 'sheet' }, title ? h('h3', null, title) : null, content));
  bg.onclick = e => { if (e.target === bg) bg.remove(); };
  $('#layer').append(bg);
  return () => bg.remove();
};
OS.menu = function (title, items) {
  const close = OS.sheet(title, h('div', { class: 'card' }, items.filter(Boolean).map(([label, fn]) => h('button', { class: 'row', onclick: () => { close(); fn(); } }, label))));
};
OS.ask = function (title, value, done) {
  const input = h('input', { class: 'field', value, maxlength: 80 });
  const form = h('form', { class: 'bar', onsubmit: e => { e.preventDefault(); close(); const v = input.value.trim(); if (v) done(v); } },
    h('button', { class: 'btn', type: 'submit' }, 'Готово'), h('button', { class: 'btn alt', type: 'button', onclick: () => close() }, 'Отмена'));
  const close = OS.sheet(title, input, form);
  input.focus(); input.select();
};
OS.toast = function (title, text = '') {
  const s = OS.state;
  s.notif.unshift({ title, text, t: Date.now() }); s.notif.length = Math.min(s.notif.length, 20);
  if (s.dnd) return;
  const t = h('div', { class: 'toast' }, h('b', null, title), h('div', { class: 'muted' }, text));
  $('#toasts').append(t); setTimeout(() => t.remove(), 3000);
};

/* ---------- окна приложений ---------- */
let z = 1;
const visible = () => OS.wins.filter(w => !w.el.classList.contains('min')).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex);
OS.top = () => visible()[0];
OS.focus = w => { w.el.classList.remove('min'); w.el.style.zIndex = ++z; OS.renderDock(); };
OS.open = function (id, arg) {
  const app = OS.apps[id];
  if (!app || !OS.state.installed.includes(id)) return OS.toast('Приложение не установлено', 'Загляни в Магазин');
  $('#layer').replaceChildren();
  let w = OS.wins.find(x => x.id === id);
  if (w) { if (arg !== undefined && app.reopen) { w.destroy(); return OS.open(id, arg); } OS.focus(w); if (w.refresh) w.refresh(); return w; }
  const cleanups = [];
  const title = h('span', { class: 'title' }, app.name), body = h('div', { class: 'body' });
  const el = h('section', { class: 'win', 'data-app': id });
  w = { id, el, body, title,
    cleanup: fn => cleanups.push(fn),
    every(ms, fn) { const t = setInterval(fn, ms); cleanups.push(() => clearInterval(t)); },
    on(target, name, fn) { target.addEventListener(name, fn); cleanups.push(() => target.removeEventListener(name, fn)); },
    /* клавиши получает только активное окно, не поверх меню */
    keys(fn) { w.on(window, 'keydown', e => { if (OS.top() === w && !$('#layer').children.length && $('#lock').classList.contains('off')) fn(e); }); },
    active: () => !document.hidden && !el.classList.contains('min') && OS.top() === w && $('#lock').classList.contains('off') && !$('#layer').children.length,
    destroy() {
      cleanups.splice(0).forEach(f => f()); el.remove();
      OS.wins = OS.wins.filter(x => x !== w); OS.renderDock();
    }
  };
  const min = () => { el.classList.add('min'); OS.renderDock(); };
  const head = h('div', { class: 'head' },
    h('div', { class: 'lights' }, h('button', { 'aria-label': 'Закрыть', onclick: () => w.destroy() }), h('button', { 'aria-label': 'Свернуть', onclick: min }), h('button', { 'aria-label': 'Развернуть', onclick: () => el.classList.toggle('max') })),
    title, h('button', { class: 'phoneonly', onclick: () => w.destroy(), 'aria-label': 'Закрыть' }, '✕'));
  const grip = h('div', { class: 'grip' });
  el.append(head, body, grip);
  const n = OS.wins.length % 6, ww = Math.min(innerWidth * 0.7, app.game ? 460 : 640), wh = innerHeight - (innerHeight <= 500 ? 92 : 140);
  Object.assign(el.style, { left: Math.max(8, (innerWidth - ww) / 2 + n * 24 - 60) + 'px', top: (innerHeight <= 500 ? 32 : 40 + n * 12) + 'px', width: ww + 'px', height: Math.max(220, wh) + 'px' });
  el.addEventListener('pointerdown', () => { if (el.style.zIndex != z) OS.focus(w); });
  drag(head, el, (dx, dy, s) => { el.style.left = Math.min(innerWidth - 80, Math.max(80 - s.w, s.x + dx)) + 'px'; el.style.top = Math.min(innerHeight - 60, Math.max(30, s.y + dy)) + 'px'; });
  drag(grip, el, (dx, dy, s) => { el.style.width = Math.max(260, s.w + dx) + 'px'; el.style.height = Math.max(180, s.h + dy) + 'px'; });
  if (app.game && isDesktop() && innerHeight <= 500) el.classList.add('max');
  $('#windows').append(el);
  OS.wins.push(w); OS.focus(w);
  app.mount(body, w, arg);
  OS.tone(520, 0.05);
  return w;
};
function drag(handle, el, move) {
  handle.addEventListener('pointerdown', e => {
    if (!isDesktop() || e.target.closest('button') || el.classList.contains('max')) return;
    const s = { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }, px = e.clientX, py = e.clientY;
    handle.setPointerCapture(e.pointerId);
    handle.onpointermove = m => move(m.clientX - px, m.clientY - py, s);
    handle.onpointerup = handle.onpointercancel = () => { handle.onpointermove = null; };
  });
}
OS.home = () => { $('#layer').replaceChildren(); OS.wins.forEach(w => w.el.classList.add('min')); OS.renderDock(); };
OS.back = function () {
  if (!$('#lock').classList.contains('off')) return;
  const layer = $('#layer').lastElementChild; if (layer) return layer.remove();
  const w = OS.top(); if (!w) return;
  if (w.back && w.back()) return;
  w.el.classList.add('min'); OS.renderDock();
};
OS.recents = function () {
  const close = OS.sheet('Запущенные приложения', OS.wins.length ? h('div', { class: 'recent' }, OS.wins.map(w => h('div', null,
    OS.tile(w.id), OS.apps[w.id].name, btn('Открыть', () => { close(); OS.open(w.id); }), btn('Закрыть', () => { close(); w.destroy(); OS.recents(); }, 'btn alt')))) : h('p', { class: 'muted' }, 'Ничего не запущено'),
    OS.wins.length ? btn('Закрыть всё', () => { close(); OS.wins.slice().forEach(w => w.destroy()); }) : null);
};

/* ---------- виджеты ---------- */
const WIDGETS = OS.WIDGETS = {
  clock: ['Часы', 'clock', () => { const d = new Date(); return [h('b', { class: 'w-time' }, d.toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' })), h('small', null, OS.state.name)]; }],
  calendar: ['Календарь', 'calendar', () => { const d = new Date(); return [h('small', null, d.toLocaleDateString('ru', { weekday: 'long' })), h('b', null, d.getDate()), h('small', null, d.toLocaleDateString('ru', { month: 'long', year: 'numeric' }))]; }],
  battery: ['Батарея', 'settings', () => [h('small', null, 'Заряд'), h('b', null, OS.battery == null ? '—' : OS.battery + '%'), h('small', null, OS.charging ? 'Заряжается ⚡' : 'CLAUDEOS')]],
  notes: ['Документы', 'files', () => [h('small', null, 'Последние файлы'), ...OS.fs.list('/Документы').filter(f => !f.dir).slice(0, 3).map(f => h('div', null, '📄 ' + f.name))]],
  todo: ['Задачи', 'todo', () => { const left = OS.state.todos.filter(t => !t.done); return [h('small', null, 'Осталось задач'), h('b', null, left.length), h('small', null, left[0] ? left[0].text : 'Всё сделано')]; }],
  storage: ['Память', 'files', () => [h('small', null, 'Занято файлами'), h('b', null, (OS.fs.size() / 1024).toFixed(1)), h('small', null, 'КБ')]]
};
OS.widgetPicker = () => OS.menu('Виджеты', Object.entries(WIDGETS).map(([id, [name]]) => [(OS.state.widgets.includes(id) ? '✓ Убрать: ' : '＋ Добавить: ') + name,
  () => { const w = OS.state.widgets; OS.set('widgets', w.includes(id) ? w.filter(x => x !== id) : [...w, id]); OS.widgetPicker(); }]));

/* ---------- иконки и папки ---------- */
function appIcon(id, folder) {
  const b = h('button', { class: 'icon', 'data-open': id, onclick: () => OS.open(id) }, OS.tile(id), h('span', null, OS.apps[id].name));
  hold(b, () => appMenu(id, folder));
  return b;
}
function appMenu(id, folder) {
  const s = OS.state, docked = s.dock.includes(id);
  const without = () => s.folders.map(f => ({ ...f, apps: f.apps.filter(a => a !== id) })).filter(f => f.apps.length);
  OS.menu(OS.apps[id].name, [
    ['Открыть', () => OS.open(id)],
    [docked ? 'Убрать из дока' : 'Добавить в док', () => { if (!docked && s.dock.length >= 5) return OS.toast('Док заполнен', 'Максимум 5 значков'); OS.set('dock', docked ? s.dock.filter(x => x !== id) : [...s.dock, id]); }],
    folder ? ['Убрать из папки', () => OS.set('folders', without())] : ['Переместить в папку…', () => OS.menu('Куда?', [
      ...s.folders.map(f => ['📁 ' + f.name, () => OS.set('folders', without().map(x => x.id === f.id ? { ...x, apps: [...x.apps, id] } : x))]),
      ['＋ Новая папка', () => OS.ask('Название папки', 'Папка', name => OS.set('folders', [...without(), { id: 'f-' + Date.now(), name, apps: [id] }]))]
    ])],
    !OS.apps[id].system && ['Удалить приложение', () => OS.uninstall(id)]
  ]);
}
OS.uninstall = function (id) {
  const s = OS.state;
  OS.wins.filter(w => w.id === id).forEach(w => w.destroy());
  s.dock = s.dock.filter(x => x !== id);
  s.folders = s.folders.map(f => ({ ...f, apps: f.apps.filter(a => a !== id) })).filter(f => f.apps.length);
  OS.set('installed', s.installed.filter(x => x !== id));
};
function folderIcon(f) {
  const open = () => {
    const close = OS.sheet(f.name, h('div', { class: 'grid', onclick: () => close() }, f.apps.map(id => appIcon(id, f))),
      btn('Переименовать', () => { close(); OS.ask('Название папки', f.name, name => OS.set('folders', OS.state.folders.map(x => x.id === f.id ? { ...x, name } : x))); }, 'btn alt'));
  };
  return h('button', { class: 'icon', 'data-folder': f.id, onclick: open }, h('div', { class: 'tile folder' }, f.apps.slice(0, 4).map(OS.tile)), h('span', null, f.name));
}
function fileIcon(f) {
  const b = h('button', { class: 'icon', onclick: () => OS.openFile(f.path) }, h('div', { class: 'tile', style: `background:${f.dir ? '#4aa8ff' : '#8d8a99'}` }, f.dir ? '📁' : f.node.c.startsWith('data:image/') ? '🖼️' : '📄'), h('span', null, f.name));
  hold(b, () => OS.menu(f.name, [['Открыть', () => OS.openFile(f.path)], ['В корзину', () => OS.fs.remove(f.path)]]));
  return b;
}
OS.openFile = function (p) {
  const n = OS.fs.get(p); if (!n) return OS.toast('Файл не найден');
  if (n.d) return OS.open('files', p);
  if (n.c.startsWith('data:image/')) return OS.open('gallery', p);
  return OS.open('notes', p);
};

OS.renderDock = function () {
  const desk = isDesktop();
  const ids = [...OS.state.dock];
  if (desk) OS.wins.forEach(w => { if (!ids.includes(w.id)) ids.push(w.id); });
  const items = ids.filter(id => OS.apps[id] && OS.state.installed.includes(id)).map(id => {
    const w = OS.wins.find(x => x.id === id);
    const b = h('button', { class: 'icon' + (w ? ' running' : ''), 'data-dock': id, title: OS.apps[id].name, onclick: () => {
      if (desk && w && OS.top() === w) { w.el.classList.add('min'); OS.renderDock(); } else OS.open(id);
    } }, OS.tile(id));
    hold(b, () => appMenu(id));
    return b;
  });
  if (desk) items.unshift(h('button', { class: 'icon', 'data-launchpad': '1', onclick: OS.launchpad }, h('div', { class: 'tile', style: 'background:linear-gradient(#aab,#667)' }, '⊞')));
  $('#dock').replaceChildren(...items);
};
const allIcons = () => {
  const inFolder = OS.state.folders.flatMap(f => f.apps);
  return [...OS.state.folders.map(folderIcon), ...OS.state.installed.filter(id => OS.apps[id] && !inFolder.includes(id)).map(id => appIcon(id))];
};
OS.launchpad = function () {
  const search = h('input', { class: 'field', placeholder: 'Поиск приложений и файлов' });
  const grid = h('div', { class: 'grid' });
  const walk = p => OS.fs.list(p).flatMap(f => [f, ...(f.dir ? walk(f.path) : [])]);
  const draw = () => {
    const q = search.value.trim().toLowerCase();
    grid.replaceChildren(...(q ? [...OS.state.installed.filter(id => OS.apps[id] && OS.apps[id].name.toLowerCase().includes(q)).map(id => appIcon(id)),
      ...walk('/').filter(f => f.name.toLowerCase().includes(q)).slice(0, 12).map(fileIcon)] : allIcons()));
  };
  search.oninput = draw; draw();
  OS.sheet('', search, grid);
};
OS.render = function () {
  const desk = isDesktop();
  document.body.classList.toggle('desktop', desk);
  document.body.classList.toggle('phone', !desk);
  const widgets = h('div', { class: 'widgets' }, OS.state.widgets.filter(id => WIDGETS[id]).map(id => {
    const [, app, draw] = WIDGETS[id];
    const el = h('div', { class: 'widget' + (id === 'notes' ? ' wide' : ''), 'data-widget': id, onclick: () => { if (OS.state.installed.includes(app)) OS.open(app); } }, draw());
    hold(el, OS.widgetPicker);
    return el;
  }));
  const grid = h('div', { class: 'grid' }, desk ? OS.fs.list('/Рабочий стол').map(fileIcon) : allIcons());
  $('#home').replaceChildren(widgets, grid);
  OS.renderDock(); OS.renderBar();
};
OS.renderBar = function () {
  const d = new Date();
  const time = d.toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' });
  const bat = OS.battery == null ? '' : `${OS.charging ? '⚡' : '🔋'}${OS.battery}%`;
  const desk = isDesktop(), top = OS.top();
  $('#bar').replaceChildren(
    h('div', { class: 'side' }, desk ? [btn('✳ CLAUDEOS', systemMenu, ''), btn('Файл', () => OS.open('files'), ''), btn('Окно', OS.recents, ''), h('span', null, top ? OS.apps[top.id].name : '')] : h('span', null, time)),
    h('div', { class: 'side' }, desk ? btn('🔍', OS.launchpad, '') : null, OS.state.dnd ? '🌙' : null, btn(`🔔${OS.state.notif.length || ''}`, notifications, ''), btn(`${bat} ☰`, OS.control, ''), desk ? h('span', null, d.toLocaleDateString('ru', { weekday: 'short', day: 'numeric', month: 'short' }) + ' ' + time) : null));
};
function systemMenu() {
  OS.menu('CLAUDEOS 1.0', [['Настройки', () => OS.open('settings')], ['Виджеты', OS.widgetPicker], ['Новая папка на столе', () => OS.ask('Название', 'Новая папка', n => OS.fs.mkdir('/Рабочий стол', n))],
    ['Заблокировать', OS.lock], ['Свернуть всё', OS.home]]);
}
function notifications() {
  const n = OS.state.notif;
  const close = OS.sheet('Уведомления', n.length ? h('div', { class: 'card' }, n.map(x => h('div', { class: 'row' }, h('div', { class: 'grow' }, x.title, h('small', null, x.text))))) : h('p', { class: 'muted' }, 'Пока пусто'),
    btn('Очистить', () => { close(); OS.set('notif', []); }, 'btn alt'));
}
OS.slider = (key, min = 0, max = 100) => h('input', { type: 'range', min, max, value: OS.state[key], 'aria-label': key, oninput: e => { OS.state[key] = +e.target.value; OS.applyTheme(); }, onchange: () => OS.save() });
OS.control = function () {
  const toggle = (label, key) => h('button', { class: OS.state[key] ? 'on' : '', onclick: () => { OS.set(key, !OS.state[key]); close(); OS.control(); } }, label);
  const close = OS.sheet('Пункт управления', h('div', { class: 'quick' },
    toggle('🌙 Тёмная тема', 'dark'), toggle('🔕 Не беспокоить', 'dnd'), toggle('🔊 Звуки', 'sound'), toggle('📳 Вибрация', 'vibro'), toggle('✨ Анимации', 'anim'), toggle('🌊 Живые обои', 'live'),
    h('button', { onclick: () => { close(); OS.lock(); } }, '🔒 Блокировка'), h('button', { onclick: () => { close(); OS.widgetPicker(); } }, '🧩 Виджеты'), h('button', { onclick: () => { close(); OS.open('settings'); } }, '⚙️ Настройки')),
    h('div', null, '☀️ Яркость', OS.slider('bright', 25)), h('div', null, '🔊 Громкость', OS.slider('volume')));
};
OS.applyTheme = function () {
  const s = OS.state, st = document.documentElement.style;
  document.body.classList.toggle('dark', s.dark);
  document.body.classList.toggle('still', !s.anim);
  st.setProperty('--accent', s.accent); st.setProperty('--radius', s.radius); st.setProperty('--icon', s.icon + 'px');
  const wall = $('#wall'), img = s.wall.startsWith('/') ? OS.fs.get(s.wall) : null;
  wall.style.backgroundImage = img && !img.d ? `url("${img.c}")` : WALLS[s.wall] || WALLS.sunset;
  wall.classList.toggle('live', s.live && !img);
  $('#dim').style.opacity = (100 - s.bright) / 130;
};
OS.lock = function () {
  const lock = $('#lock'); $('#layer').replaceChildren();
  let typed = '';
  const unlock = () => { lock.classList.add('off'); OS.tone(880, 0.1); };
  const dots = h('div', { class: 'big' });
  const press = d => {
    typed += d; dots.textContent = '●'.repeat(typed.length);
    if (typed.length < 4) return;
    if (typed === OS.state.pin) unlock(); else { OS.vibrate(200); typed = ''; dots.textContent = 'Неверно'; }
  };
  const now = new Date();
  lock.replaceChildren(
    h('div', null, h('div', { class: 'time', 'data-time': '1' }, now.toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' })), h('div', { style: 'text-align:center' }, now.toLocaleDateString('ru', { weekday: 'long', day: 'numeric', month: 'long' }))),
    OS.state.pin ? h('div', null, dots, h('div', { class: 'pin' }, [1,2,3,4,5,6,7,8,9,'⌫',0].map(k => h('button', { onclick: () => { if (k === '⌫') { typed = typed.slice(0, -1); dots.textContent = '●'.repeat(typed.length); } else press(String(k)); } }, k))))
      : h('button', { class: 'btn', 'data-unlock': '1', onclick: unlock }, 'Разблокировать ↑'));
  let y = null;
  lock.onpointerdown = e => { y = e.clientY; };
  lock.onpointerup = e => { if (!OS.state.pin && y != null && y - e.clientY > 70) unlock(); };
  lock.classList.remove('off');
};
OS.boot = function () {
  OS.load();
  if (!OS.state.pack2) {
    OS.state.installed = [...new Set([...OS.state.installed, 'passgen', 'dice', 'metronome', 'colors', 'counter', 'breath', 'simon', 'mole'])];
    OS.state.pack2 = true; OS.save();
  }
  OS.state.installed = OS.state.installed.filter(id => OS.apps[id]);
  OS.applyTheme(); OS.render(); OS.lock();
  if (window.Android) Android.orientation(OS.state.orient);
  $('#nav').onclick = e => { const n = e.target.dataset.nav; if (n === 'back') OS.back(); if (n === 'home') OS.home(); if (n === 'recent') OS.recents(); };
  hold($('#home'), () => { if (isDesktop()) systemMenu(); });
  let wasDesk = isDesktop();
  addEventListener('resize', () => { if (isDesktop() !== wasDesk) { wasDesk = isDesktop(); $('#layer').replaceChildren(); OS.render(); } });
  let minute = new Date().getMinutes();
  setInterval(() => { const m = new Date().getMinutes(); if (m !== minute) { minute = m; OS.render(); const t = $('[data-time]'); if (t) t.textContent = new Date().toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' }); } }, 1000);
  if (navigator.getBattery) navigator.getBattery().then(b => {
    const upd = () => { OS.battery = Math.round(b.level * 100); OS.charging = b.charging; OS.render(); };
    b.onlevelchange = b.onchargingchange = upd; upd();
  }).catch(() => {});
};
