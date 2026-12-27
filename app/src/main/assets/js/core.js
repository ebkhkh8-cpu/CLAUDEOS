'use strict';
const OS = window.OS = { apps: {}, wins: [] };
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const k in attrs || {}) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e[k] = v; else if (k === 'html') e.innerHTML = v; else e.setAttribute(k, v);
  }
  e.append(...kids.flat().filter(x => x != null && x !== false));
  return e;
}
const btn = (text, fn, cls = 'btn') => h('button', { class: cls, onclick: fn }, text);

/* ---------- состояние ---------- */
const KEY = 'claudeos.v1';
const DEFAULTS = {
  name: 'Мой CLAUDEOS', dark: false, accent: '#d97757', wall: 'sunset', live: true, radius: '28%', icon: 58,
  anim: true, sound: true, vibro: true, dnd: false, bright: 100, volume: 60, orient: 0, pin: '',
  widgets: ['clock', 'calendar', 'battery', 'notes'],
  dock: ['files', 'store', 'notes', 'settings'],
  installed: ['settings','files','notes','calc','clock','calendar','gallery','paint','music','terminal','store','snake','g2048'],
  folders: [{ id: 'f-games', name: 'Игры', apps: ['snake', 'g2048'] }],
  best: {}, todos: [], events: {}, notif: []
};
function defaultFS() {
  const dir = (kids = {}) => ({ d: 1, k: kids, t: Date.now() });
  const file = c => ({ c, t: Date.now() });
  return dir({
    'Рабочий стол': dir({ 'Привет.txt': file('Добро пожаловать в CLAUDEOS!\n\nПоверни телефон — появится режим компьютера.') }),
    'Документы': dir({ 'Идеи.txt': file('1. Захватить мир\n2. Поспать') }),
    'Картинки': dir(), 'Музыка': dir(), 'Загрузки': dir(), 'Корзина': dir()
  });
}
OS.load = function () {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  OS.state = Object.assign(JSON.parse(JSON.stringify(DEFAULTS)), saved && saved.state);
  OS.root = (saved && saved.fs) || defaultFS();
};
OS.save = function () {
  try { localStorage.setItem(KEY, JSON.stringify({ state: OS.state, fs: OS.root })); return true; }
  catch (e) { OS.toast('Память заполнена', 'Изменение не сохранится. Очисти Корзину.'); return false; }
};
OS.set = function (k, v) { OS.state[k] = v; OS.save(); OS.applyTheme(); OS.render(); };

/* ---------- файловая система ---------- */
const parts = p => p.split('/').filter(Boolean);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const SYSTEM_DIRS = ['/Корзина', '/Рабочий стол', '/Картинки', '/Документы', '/Загрузки', '/Музыка'];
const fs = OS.fs = {
  isSystem: p => SYSTEM_DIRS.includes(p),
  isDir: p => { const n = fs.get(p); return !!n && !!n.d; },
  get(p) { let n = OS.root; for (const x of parts(p)) { if (!n || !n.d || !own(n.k, x)) return null; n = n.k[x]; } return n; },
  join: (a, b) => '/' + parts(a + '/' + b).join('/'),
  parent: p => '/' + parts(p).slice(0, -1).join('/'),
  base: p => parts(p).pop() || '',
  valid: n => !!n && !n.includes('/') && !['.', '..', '__proto__'].includes(n),
  list(p) {
    const n = fs.get(p); if (!n || !n.d) return [];
    return Object.entries(n.k).map(([name, v]) => ({ name, dir: !!v.d, node: v, path: fs.join(p, name) }))
      .sort((a, b) => b.dir - a.dir || a.name.localeCompare(b.name, 'ru'));
  },
  unique(dir, name) {
    const d = fs.get(dir), dot = name.lastIndexOf('.');
    const stem = dot > 0 ? name.slice(0, dot) : name, ext = dot > 0 ? name.slice(dot) : '';
    let out = name, i = 2;
    while (own(d.k, out)) out = `${stem} ${i++}${ext}`;
    return out;
  },
  /* все изменения откатываются, если не поместились в память */
  tx(change) {
    const before = JSON.stringify(OS.root);
    const result = change();
    if (!OS.save()) { OS.root = JSON.parse(before); return null; }
    OS.render(); return result;
  },
  mkdir(dir, name) { if (!fs.valid(name) || !fs.isDir(dir)) return null; return fs.tx(() => { const n = fs.unique(dir, name); fs.get(dir).k[n] = { d: 1, k: {}, t: Date.now() }; return fs.join(dir, n); }); },
  create(dir, name, content = '') { if (!fs.valid(name) || !fs.isDir(dir)) return null; return fs.tx(() => { const n = fs.unique(dir, name); fs.get(dir).k[n] = { c: content, t: Date.now() }; return fs.join(dir, n); }); },
  write(p, content) { const n = fs.get(p); if (!n || n.d) return null; return fs.tx(() => { const f = fs.get(p); f.c = content; f.t = Date.now(); return p; }); },
  move(p, toDir, newName) {
    const node = fs.get(p), dest = fs.get(toDir);
    if (!node || !dest || !dest.d || !parts(p).length || fs.isSystem(p)) return null;
    if (node.d && (toDir + '/').startsWith(p + '/')) return null; // папку нельзя вложить в себя
    const name = newName || fs.base(p);
    if (!fs.valid(name)) return null;
    if (fs.parent(p) === toDir && name === fs.base(p)) return p;
    return fs.tx(() => { const n = fs.unique(toDir, name); fs.get(toDir).k[n] = fs.get(p); delete fs.get(fs.parent(p)).k[fs.base(p)]; return fs.join(toDir, n); });
  },
  copy(p, toDir, newName) {
    const node = fs.get(p); if (!node || !fs.isDir(toDir)) return null;
    const clone = JSON.stringify(node), name = newName || fs.base(p);
    if (!fs.valid(name)) return null;
    return fs.tx(() => { const n = fs.unique(toDir, name); fs.get(toDir).k[n] = JSON.parse(clone); return fs.join(toDir, n); });
  },
  remove(p) {
    if (!fs.get(p) || !parts(p).length || fs.isSystem(p)) return null;
    if (p.startsWith('/Корзина/')) return fs.tx(() => { delete fs.get(fs.parent(p)).k[fs.base(p)]; return true; });
    return fs.move(p, '/Корзина');
  },
  size(n = OS.root) { return n.d ? Object.values(n.k).reduce((s, x) => s + fs.size(x), 0) : n.c.length; }
};

/* ---------- звук и вибрация ---------- */
let actx;
OS.tone = function (freq = 660, dur = 0.08, type = 'sine', gain = 1) {
  if (!OS.state.sound || !OS.state.volume) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0025 * OS.state.volume * gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur);
  } catch (e) {}
};
OS.vibrate = ms => { if (OS.state.vibro && window.Android) Android.vibrate(ms || 20); };
