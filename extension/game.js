(function () {
function vdI18n(dict) {
  const KEY = 'valofyDesktop.lang';
  let lang = dict.lang === 'de' ? 'de' : 'en';
  try { const v = localStorage.getItem(KEY); if (v === 'de' || v === 'en') lang = v; } catch {}
  const norm = (s) => s.replace(/\s+/g, ' ').trim();
  const EX = new Map();
  for (const [k, v] of Object.entries(dict.exact || {})) EX.set(norm(k), v);
  for (const [k, v] of Object.entries(dict.words || {})) if (!EX.has(k)) EX.set(k, v);
  const PAT = (dict.patterns || []).map(([r, v]) => { try { return [new RegExp(r), v]; } catch { return null; } }).filter(Boolean);
  const LETTER = /[A-Za-zÄÖÜäöüß]/;
  const core = (n) => { const e = EX.get(n); if (e != null) return e; for (const [r, v] of PAT) if (r.test(n)) return n.replace(r, v); return null; };
  const tr = (s) => {
    if (lang !== 'en' || typeof s !== 'string' || !LETTER.test(s)) return s;
    const n = norm(s); const o = core(n); if (o == null) return s;
    return /^\s*/.exec(s)[0] + o + /\s*$/.exec(s)[0];
  };
  const ROOT = '[data-vd-settings],[data-vdx-panel],[data-vd-dev],[data-vd-fps],[data-vd-inv],[data-vd-rev],[data-vd-kt],[data-vd-i18n]';
  const ATTRS = ['title', 'aria-label', 'placeholder'];
  const SKIP = new Set(['STYLE', 'SCRIPT', 'TEXTAREA']);
  const T = new WeakMap(); // Textknoten -> { src, out }
  const A = new WeakMap(); // Element -> { attr: { src, out } }
  const inRoot = (el) => !!(el && el.closest && el.closest(ROOT));
  const doText = (node) => {
    const p = node.parentElement; if (!p || SKIP.has(p.tagName)) return;
    const cur = node.data, r = T.get(node);
    if (r && cur === r.out) return;
    const out = tr(cur);
    if (out === cur) { if (r) T.delete(node); return; }
    T.set(node, { src: cur, out }); node.data = out;
  };
  const doAttr = (el, a) => {
    const cur = el.getAttribute(a); if (cur == null) return;
    let m = A.get(el); const r = m && m[a];
    if (r && cur === r.out) return;
    const out = tr(cur);
    if (out === cur) { if (r) delete m[a]; return; }
    if (!m) A.set(el, (m = {}));
    m[a] = { src: cur, out }; el.setAttribute(a, out);
  };
  const doTree = (r) => {
    for (const a of ATTRS) if (r.hasAttribute(a)) doAttr(r, a);
    const tw = document.createTreeWalker(r, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let n;
    while ((n = tw.nextNode())) {
      if (n.nodeType === 3) doText(n);
      else for (const a of ATTRS) if (n.hasAttribute(a)) doAttr(n, a);
    }
  };
  const walk = (node) => {
    if (node.nodeType === 3) { if (inRoot(node.parentElement)) doText(node); return; }
    if (node.nodeType !== 1) return;
    if (node.closest(ROOT)) { doTree(node); return; }
    for (const r of node.querySelectorAll(ROOT)) doTree(r);
  };
  let mo = null;
  const onMut = (list) => {
    for (const m of list) {
      if (m.type === 'childList') { for (const n of m.addedNodes) walk(n); }
      else if (m.type === 'characterData') { if (inRoot(m.target.parentElement)) doText(m.target); }
      else if (m.type === 'attributes') { if (inRoot(m.target)) doAttr(m.target, m.attributeName); }
    }
    if (mo) mo.takeRecords(); // eigene Aenderungen nicht nochmal verarbeiten
  };
  const start = () => {
    if (mo || !document.documentElement) return;
    mo = new MutationObserver(onMut);
    mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    walk(document.documentElement);
  };
  const stop = () => { if (mo) { mo.disconnect(); mo = null; } };
  const restore = () => {
    for (const r of document.querySelectorAll(ROOT)) {
      const tw = document.createTreeWalker(r, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
      let n = r;
      do {
        if (n.nodeType === 3) { const x = T.get(n); if (x && n.data === x.out) n.data = x.src; T.delete(n); }
        else { const m = A.get(n); if (m) { for (const a in m) if (n.getAttribute(a) === m[a].out) n.setAttribute(a, m[a].src); A.delete(n); } }
      } while ((n = tw.nextNode()));
    }
  };
  const apply = () => { if (lang === 'en') start(); else { stop(); restore(); } };
  const set = (l) => {
    l = l === 'de' ? 'de' : 'en';
    if (l === lang) return lang;
    lang = l;
    try { localStorage.setItem(KEY, l); } catch {}
    apply();
    try { window.vdDesktop && window.vdDesktop.lang && window.vdDesktop.lang(l); } catch {}
    window.dispatchEvent(new Event('valofy-desktop-settings'));
    return lang;
  };
  Object.defineProperty(window, '__vdLang', { value: { get: () => lang, set, t: tr } });
  Object.defineProperty(window, '__vdT', { value: tr });
  if (document.documentElement) apply();
  else { const w = new MutationObserver(() => { if (!document.documentElement) return; w.disconnect(); apply(); }); w.observe(document, { childList: true }); }
  return lang;
}
function crosshairFix() {
  const SVG = 'svg[class*="crosshairSvg"]';
  const style = document.createElement('style');
  style.textContent = '[class*="_crosshair_"] { filter: none !important; }';

  // Pro Element: was React gesetzt hat (orig) und was wir gesetzt haben (applied).
  const state = new WeakMap();
  const read = (el, names) => {
    let s = state.get(el);
    if (!s) { s = { orig: {}, applied: {} }; state.set(el, s); }
    for (const n of names) {
      const v = el.getAttribute(n);
      if (v !== s.applied[n]) s.orig[n] = v;
    }
    return s;
  };
  const write = (el, s, n, value) => {
    const v = String(value);
    s.applied[n] = v;
    if (el.getAttribute(n) !== v) el.setAttribute(n, v);
  };

  // Horizontale Streckung, die auf das Crosshair wirkt (Valofy-Fill oder F8-Stretch).
  const stretchOf = (svg) => {
    const host = svg.parentElement && svg.parentElement.parentElement;
    if (!host || !host.offsetWidth) return 1;
    const r = host.getBoundingClientRect().width / host.offsetWidth;
    return r > 0.2 && r < 5 && Math.abs(r - 1) > 0.001 ? r : 1;
  };

  // Kante (Abstand d von der Crosshair-Mitte, in Bildschirmpixeln) auf das Pixelraster
  // legen, symmetrisch zur Mitte. Ungerade Dicke: Mitte liegt in der Mitte eines
  // Pixels (wie in Valorant), Kanten auf x.5-Abstaenden. Gerade Dicke: Mitte auf einer
  // Pixelgrenze.
  const snap = (d, odd) => {
    const sign = d < 0 ? -1 : 1;
    const a = Math.abs(d);
    return sign * (odd ? Math.round(a - 0.5) + 0.5 : Math.round(a));
  };

  const offsets = new WeakMap();
  const fix = (svg) => {
    if (svg.dataset.vdx) return; // Valorant-Crosshair zeichnet selbst
    const s = read(svg, ['width', 'height', 'viewBox']);
    if (s.orig.viewBox !== '0 0 120 120') return;
    const t = Number(s.orig.width) / 120;
    const ty = Number(s.orig.height) / 120;
    if (!(t > 0 && ty > 0)) return;
    const sx = stretchOf(svg);

    const rects = [];
    let thin = Infinity;
    for (const rect of svg.querySelectorAll('rect')) {
      const rs = read(rect, ['x', 'y', 'width', 'height']);
      const v = ['x', 'y', 'width', 'height'].map((n) => Number(rs.orig[n]));
      if (!v.every(Number.isFinite)) continue;
      rects.push([rect, rs, ...v]);
      if (v[2] > 0 && v[3] > 0) thin = Math.min(thin, v[2] * t, v[3] * ty);
    }
    const odd = Number.isFinite(thin) && Math.round(thin) % 2 === 1;

    const W = 2 * Math.round(60 * t * sx) + 2;
    const H = 2 * Math.round(60 * ty) + 2;
    const cx = W / 2 + (odd ? 0.5 : 0);
    const cy = H / 2 + (odd ? 0.5 : 0);
    write(svg, s, 'width', W);
    write(svg, s, 'height', H);
    write(svg, s, 'viewBox', `0 0 ${W} ${H}`);
    for (const [rect, rs, x, y, w, h] of rects) {
      const left = cx + snap((x - 60) * t * sx, odd);
      const right = cx + snap((x + w - 60) * t * sx, odd);
      const top = cy + snap((y - 60) * ty, odd);
      const bottom = cy + snap((y + h - 60) * ty, odd);
      write(rect, rs, 'x', left);
      write(rect, rs, 'y', top);
      write(rect, rs, 'width', w > 0 ? Math.max(1, right - left) : 0);
      write(rect, rs, 'height', h > 0 ? Math.max(1, bottom - top) : 0);
    }

    // Das SVG selbst kann auf einem halben Bildschirmpixel liegen (z.B. Fensterhoehe
    // 1079). Dann um den Rest verschieben, sonst verschwimmt jede 1-Pixel-Linie.
    const prev = offsets.get(svg) || [0, 0];
    const b = svg.getBoundingClientRect();
    const baseX = b.left - prev[0];
    const baseY = b.top - prev[1];
    const ox = Math.round(baseX) - baseX;
    const oy = Math.round(baseY) - baseY;
    offsets.set(svg, [ox, oy]);
    const parts = [];
    if (Math.abs(ox) > 0.01 || Math.abs(oy) > 0.01) parts.push(`translate(${ox / sx}px, ${oy}px)`);
    if (sx !== 1) parts.push(`scaleX(${1 / sx})`);
    const tf = parts.join(' ');
    if (svg.style.transform !== tf) svg.style.transform = tf;
  };
  const fixAll = () => { for (const svg of document.querySelectorAll(SVG)) fix(svg); };
  const onMutations = (list) => {
    const todo = new Set();
    for (const m of list) {
      const el = m.target.nodeType === 1 ? m.target : m.target.parentElement;
      const svg = el && el.closest(SVG);
      if (svg) todo.add(svg);
      for (const n of m.addedNodes) {
        if (n.nodeType !== 1) continue;
        if (n.matches(SVG)) todo.add(n);
        for (const x of n.querySelectorAll(SVG)) todo.add(x);
      }
    }
    for (const svg of todo) fix(svg);
  };

  const setup = () => {
    const root = document.documentElement;
    root.appendChild(style);
    new MutationObserver(onMutations).observe(root, {
      childList: true, subtree: true, attributes: true,
      attributeFilter: ['x', 'y', 'width', 'height', 'viewBox'],
    });
    window.addEventListener('resize', fixAll);
    // Streckung aendert sich auch ohne Fenster-Resize (Einstellungen, F8).
    setInterval(fixAll, 1000);
    fixAll();
  };
  if (document.documentElement) setup();
  else {
    const wait = new MutationObserver(() => {
      if (!document.documentElement) return;
      wait.disconnect();
      setup();
    });
    wait.observe(document, { childList: true });
  }
}
function valorantCrosshair() {
  const KEY = 'valofyDesktop.crosshair';
  const NS = 'http://www.w3.org/2000/svg';
  const COLORS = ['#FFFFFF', '#00FF00', '#7FFF00', '#DFFF00', '#FFFF00', '#00FFFF', '#FF00FF', '#FF0000'];
  const COLOR_NAMES = ['Weiß', 'Grün', 'Gelbgrün', 'Grüngelb', 'Gelb', 'Cyan', 'Pink', 'Rot', 'Eigene'];

  // ---------- Datenmodell + Code ----------
  const INNER = { show: true, opacity: 0.8, length: 6, vSeparate: false, vLength: 6, thickness: 2, offset: 3, moveError: false, moveMult: 1, fireError: true, fireMult: 1 };
  const OUTER = { show: true, opacity: 0.35, length: 2, vSeparate: false, vLength: 2, thickness: 2, offset: 10, moveError: true, moveMult: 1, fireError: true, fireMult: 1 };
  const SECTION = { color: 0, custom: 'FFFFFFFF', outlines: true, outlineOpacity: 0.5, outlineThickness: 1, dot: false, dotOpacity: 1, dotThickness: 2, fade: true, spectated: true, overrideFireOffset: false };
  const SNIPER = { color: 7, custom: 'FFFFFFFF', dot: true, thickness: 1, opacity: 0.75 };
  const TOP = { advanced: false, adsPrimary: true };
  // Code-Schluessel (Valorant-Exportformat)
  const TOP_KEYS = [['p', 'adsPrimary', 'b'], ['s', 'advanced', 'b']];
  const SEC_KEYS = [['c', 'color', 'i'], ['u', 'custom', 'h'], ['h', 'outlines', 'b'], ['t', 'outlineThickness', 'n'], ['o', 'outlineOpacity', 'n'],
    ['d', 'dot', 'b'], ['z', 'dotThickness', 'n'], ['a', 'dotOpacity', 'n'], ['f', 'fade', 'b'], ['s', 'spectated', 'b'], ['m', 'overrideFireOffset', 'b']];
  const LINE_KEYS = [['b', 'show', 'b'], ['t', 'thickness', 'n'], ['l', 'length', 'n'], ['v', 'vLength', 'n'], ['g', 'vSeparate', 'b'], ['o', 'offset', 'n'],
    ['a', 'opacity', 'n'], ['m', 'moveError', 'b'], ['e', 'moveMult', 'n'], ['f', 'fireError', 'b'], ['s', 'fireMult', 'n']];
  const SNIPER_KEYS = [['c', 'color', 'i'], ['t', 'custom', 'h'], ['d', 'dot', 'b'], ['s', 'thickness', 'n'], ['o', 'opacity', 'n']];
  const RANGE = {
    opacity: [0, 1], length: [0, 20], vLength: [0, 20], thickness: [0, 10], offset: [0, 40], moveMult: [0, 3], fireMult: [0, 3],
    outlineOpacity: [0, 1], outlineThickness: [1, 6], dotOpacity: [0, 1], dotThickness: [1, 6], color: [0, 8],
  };
  const SNIPER_RANGE = { color: [0, 8], thickness: [0, 4], opacity: [0, 1] };

  const clone = (o) => JSON.parse(JSON.stringify(o));
  const newSection = () => ({ ...clone(SECTION), inner: clone(INNER), outer: clone(OUTER), extra: [] });
  const newProfile = () => ({ ...clone(TOP), primary: newSection(), ads: newSection(), sniper: { ...clone(SNIPER), extra: [] }, extra: [] });
  const clamp = (v, [a, b]) => Math.min(b, Math.max(a, v));
  const hex = (v) => {
    const s = String(v || '').replace(/^#/, '').toUpperCase();
    if (/^[0-9A-F]{8}$/.test(s)) return s;
    if (/^[0-9A-F]{6}$/.test(s)) return `${s}FF`;
    return null;
  };
  const fmt = (v) => String(Number(Number(v).toFixed(3)));

  const setVal = (obj, prop, type, raw, range) => {
    if (type === 'b') { obj[prop] = raw !== '0'; return true; }
    if (type === 'h') { const h = hex(raw); if (h) obj[prop] = h; return !!h; }
    const n = Number(raw);
    if (!Number.isFinite(n)) return false;
    obj[prop] = range ? clamp(type === 'i' ? Math.round(n) : n, range) : n;
    return true;
  };

  // Valorant-Code -> Profil (null, wenn kein Crosshair-Code)
  function parse(code) {
    if (typeof code !== 'string') return null;
    const parts = code.trim().replace(/;$/, '').split(';').map((s) => s.trim());
    if (parts.length < 2 || !/^\d+$/.test(parts[0])) return null;
    const p = newProfile();
    let sec = null; // null = Allgemein, sonst 'P' | 'A' | 'S'
    let known = 0;
    let customFlag = { P: false, A: false, S: false };
    for (let i = 1; i < parts.length; i += 1) {
      const k = parts[i];
      if (k === 'P' || k === 'A' || k === 'S') { sec = k; known += 1; continue; }
      const v = parts[i + 1];
      if (v === undefined || v === 'P' || v === 'A' || v === 'S') break;
      i += 1;
      if (sec === null) {
        const m = TOP_KEYS.find(([c]) => c === k);
        if (m && setVal(p, m[1], m[2], v)) known += 1; else p.extra.push([k, v]);
        continue;
      }
      if (sec === 'S') {
        const s = p.sniper;
        if (k === 'b') { customFlag.S = v !== '0'; known += 1; continue; }
        if (k === 'u') { const h = hex(v); if (h) { s.custom = h; known += 1; continue; } }
        const m = SNIPER_KEYS.find(([c]) => c === k);
        if (m && setVal(s, m[1], m[2], v, SNIPER_RANGE[m[1]])) known += 1; else s.extra.push([k, v]);
        continue;
      }
      const s = sec === 'P' ? p.primary : p.ads;
      if (/^[01][a-z]$/.test(k)) {
        const L = k[0] === '0' ? s.inner : s.outer;
        const m = LINE_KEYS.find(([c]) => c === k[1]);
        if (m && setVal(L, m[1], m[2], v, RANGE[m[1]])) known += 1; else s.extra.push([k, v]);
        continue;
      }
      if (k === 'b') { customFlag[sec] = v !== '0'; known += 1; continue; }
      const m = SEC_KEYS.find(([c]) => c === k);
      if (m && setVal(s, m[1], m[2], v, RANGE[m[1]])) known += 1; else s.extra.push([k, v]);
    }
    if (customFlag.P) p.primary.color = 8;
    if (customFlag.A) p.ads.color = 8;
    if (customFlag.S) p.sniper.color = 8;
    return known ? p : null;
  }

  // Profil -> Valorant-Code (nur Abweichungen vom Standard, wie Valorant)
  function serialize(p) {
    const out = ['0'];
    const diff = (obj, def, keys, prefix = '') => {
      for (const [c, prop, type] of keys) {
        const v = obj[prop];
        if (type === 'h') continue;
        if (type === 'b') { if (!!v !== !!def[prop]) out.push(prefix + c, v ? '1' : '0'); } else if (Number(v) !== Number(def[prop])) out.push(prefix + c, fmt(v));
      }
    };
    diff(p, TOP, TOP_KEYS);
    for (const [k, v] of p.extra) out.push(k, v);
    const section = (s) => {
      const start = out.length;
      diff(s, SECTION, SEC_KEYS);
      if (s.color === 8) { const i = out.indexOf('c', start); out.splice(i + 2, 0, 'u', s.custom); }
      diff(s.inner, INNER, LINE_KEYS, '0');
      diff(s.outer, OUTER, LINE_KEYS, '1');
      for (const [k, v] of s.extra) out.push(k, v);
      return out.length > start;
    };
    out.push('P');
    section(p.primary);
    out.push('A');
    if (!section(p.ads)) out.pop();
    out.push('S');
    const st = out.length;
    diff(p.sniper, SNIPER, SNIPER_KEYS);
    if (p.sniper.color === 8) { const i = out.indexOf('c', st); out.splice(i + 2, 0, 't', p.sniper.custom); }
    for (const [k, v] of p.sniper.extra) out.push(k, v);
    if (out.length === st) out.pop();
    return out.join(';');
  }

  // Valofys gespeichertes Crosshair (nur Primaer) uebernehmen
  function fromValofy() {
    try {
      const v = JSON.parse(localStorage.getItem('valofy-aim-crosshair-v1') || 'null');
      if (!v || typeof v !== 'object') return null;
      const p = newProfile();
      const s = p.primary;
      const num = (x, d) => (typeof x === 'number' && Number.isFinite(x) ? x : d);
      const bool = (x, d) => (typeof x === 'boolean' ? x : d);
      s.color = Math.round(clamp(num(v.colorIndex, 0), [0, 8]));
      s.custom = hex(v.customColor) || s.custom;
      s.outlines = bool(v.outlines, true); s.outlineThickness = num(v.outlineThickness, 1); s.outlineOpacity = num(v.outlineOpacity, 0.5);
      s.dot = bool(v.centerDot, false); s.dotThickness = num(v.centerDotSize, 2); s.dotOpacity = num(v.centerDotOpacity, 1);
      s.fade = bool(v.fadeOnFire, true); s.overrideFireOffset = bool(v.overrideFiringErrorOffset, false);
      const line = (L, src, d) => {
        if (!src || typeof src !== 'object') return;
        L.show = bool(src.show, d.show); L.thickness = num(src.thickness, d.thickness); L.length = num(src.length, d.length);
        L.vSeparate = bool(src.verticalLengthOverride, false); L.vLength = num(src.verticalLength, L.length); L.offset = num(src.offset, d.offset);
        L.opacity = num(src.opacity, d.opacity); L.moveError = bool(src.movementError, d.moveError); L.moveMult = num(src.movementErrorMultiplier, 1);
        L.fireError = bool(src.firingError, d.fireError); L.fireMult = num(src.firingErrorMultiplier, 1);
      };
      line(s.inner, v.innerLines, INNER);
      line(s.outer, v.outerLines, OUTER);
      return p;
    } catch { return null; }
  }

  // ---------- Speicher ----------
  const load = () => {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && Array.isArray(s.profiles) && s.profiles.length) {
        s.profiles = s.profiles.filter((p) => p && typeof p.code === 'string' && parse(p.code));
        if (s.profiles.length) {
          s.active = Math.min(Math.max(0, s.active | 0), s.profiles.length - 1);
          s.enabled = s.enabled !== false;
          s.scaleRender = s.scaleRender !== false;
          return s;
        }
      }
    } catch {}
    const v = fromValofy();
    const profiles = [{ name: 'Valorant Standard', code: serialize(newProfile()) }];
    if (v) profiles.unshift({ name: 'Aus Valofy übernommen', code: serialize(v) });
    return { v: 1, enabled: true, scaleRender: true, active: 0, profiles };
  };
  let state = load();
  let model = parse(state.profiles[state.active].code);
  const save = () => {
    state.profiles[state.active].code = serialize(model);
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
    dirty = true;
    window.dispatchEvent(new Event('valofy-desktop-settings'));
  };
  const selectProfile = (i) => {
    state.active = clamp(i, [0, state.profiles.length - 1]);
    model = parse(state.profiles[state.active].code) || newProfile();
    save();
  };

  // ---------- Bewegungs-/Feuerfehler (nachgebildet) ----------
  // Grad wie Valorant (Vandal-aehnlich), umgerechnet ueber 103° horizontales FOV (16:9).
  const ERR = { run: 3.0, walk: 1.0, crouch: 1.0, air: 6.0, shot: 0.4, fireMax: 3.0, recoverDelay: 0.08, recoverRate: 8, interval: 1 / 9.75 };
  const DEFAULT_BINDS = { forward: ['KeyW'], back: ['KeyS'], left: ['KeyA'], right: ['KeyD'], walk: ['ShiftLeft'], crouch: ['ControlLeft', 'KeyC'], jump: ['Space'], primaryWeapon: ['Digit1'], secondaryWeapon: ['Digit2'], knife: ['Digit3'] };
  let binds = DEFAULT_BINDS;
  let bindsAt = 0;
  const readBinds = () => {
    if (performance.now() - bindsAt < 2000) return;
    bindsAt = performance.now();
    try {
      const b = JSON.parse(localStorage.getItem('valofy-aim-keybindings-v1') || 'null');
      const src = b && b.bindings;
      binds = Object.fromEntries(Object.keys(DEFAULT_BINDS).map((k) => [k, Array.isArray(src && src[k]) ? src[k].filter(Boolean) : DEFAULT_BINDS[k]]));
    } catch { binds = DEFAULT_BINDS; }
  };
  const norm = (c) => (c === 'ShiftRight' ? 'ShiftLeft' : c === 'ControlRight' ? 'ControlLeft' : c);
  const held = new Set();
  let airUntil = 0;
  let firing = false;
  let nextShot = 0;
  let lastShot = -1;
  let knife = false;
  const dyn = { moveDeg: 0, fireDeg: 0 };
  const is = (action, code) => (binds[action] || []).includes(code);
  const inGame = () => !!document.pointerLockElement;
  window.addEventListener('keydown', (e) => {
    if (!inGame()) return;
    readBinds();
    const c = norm(e.code);
    held.add(c);
    if (e.repeat) return;
    if (is('jump', c) && performance.now() > airUntil) airUntil = performance.now() + 620;
    if (is('knife', c)) knife = true;
    if (is('primaryWeapon', c) || is('secondaryWeapon', c)) knife = false;
  }, true);
  window.addEventListener('keyup', (e) => { held.delete(norm(e.code)); }, true);
  window.addEventListener('blur', () => { held.clear(); firing = false; });
  document.addEventListener('pointerlockchange', () => { if (!inGame()) { held.clear(); firing = false; } });
  window.addEventListener('mousedown', (e) => { if (e.button === 0 && inGame()) { firing = true; nextShot = 0; } }, true);
  window.addEventListener('mouseup', (e) => { if (e.button === 0) firing = false; }, true);

  const any = (action) => (binds[action] || []).some((c) => held.has(c));
  let lastT = performance.now();
  const stepDyn = (now) => {
    const dt = Math.min(0.1, Math.max(0, (now - lastT) / 1000));
    lastT = now;
    const moving = any('forward') || any('back') || any('left') || any('right');
    let target = 0;
    if (now < airUntil) target = ERR.air;
    else if (moving) target = any('crouch') ? ERR.crouch : any('walk') ? ERR.walk : ERR.run;
    dyn.moveDeg += (target - dyn.moveDeg) * (1 - Math.exp(-dt / 0.07));
    if (dyn.moveDeg < 0.01) dyn.moveDeg = 0;
    const t = now / 1000;
    if (firing && inGame() && !knife) {
      if (t >= nextShot) { dyn.fireDeg = Math.min(ERR.fireMax, dyn.fireDeg + ERR.shot); lastShot = t; nextShot = t + ERR.interval; }
    } else if (dyn.fireDeg > 0 && t - lastShot > ERR.recoverDelay) {
      dyn.fireDeg = Math.max(0, dyn.fireDeg - ERR.recoverRate * dt);
    }
  };
  // Grad -> Bildschirmpixel (Hoehe hPx), 103° horizontal bei 16:9
  const degToPx = (deg, hPx) => (Math.tan((deg * Math.PI) / 180) / Math.tan((51.5 * Math.PI) / 180)) * (hPx * 8 / 9);

  // ---------- Geometrie ----------
  // Liefert Rechtecke in Bildschirmpixeln um die Mitte (0,0). unit = Bildschirmpixel pro
  // Crosshair-Pixel, sx = horizontale Streckung, err = { move, fire } in Bildschirmpixeln.
  const colorOf = (idx, custom) => (idx === 8 ? { rgb: `#${custom.slice(0, 6)}`, alpha: parseInt(custom.slice(6, 8), 16) / 255 } : { rgb: COLORS[idx] || COLORS[0], alpha: 1 });
  function shapes(kind, s, err, unit, sx) {
    const groups = [];
    let outlineRects = [];
    let outlineOpacity = 0;
    const thick = [];
    if (kind === 'sniper') {
      if (s.dot && s.thickness > 0) {
        const z = Math.max(1, Math.round(s.thickness)); const lo = Math.floor(z / 2);
        const c = colorOf(s.color, s.custom);
        groups.push({ fill: c.rgb, opacity: s.opacity * c.alpha, rects: [[-lo, -lo, z - lo, z - lo]], fade: 1 });
      }
    } else {
      const c = colorOf(s.color, s.custom);
      const fireLevel = Math.min(1, err.fireDeg / ERR.fireMax);
      const line = (L) => {
        if (!L.show || L.thickness <= 0) return null;
        const fire = L.fireError ? (err.fire * L.fireMult) / unit : 0;
        const move = L.moveError ? (err.move * L.moveMult) / unit : 0;
        const off = (s.overrideFireOffset ? Math.max(L.offset, fire) : L.offset + fire) + move;
        // wie Valorant: jede Groesse einzeln auf ganze Crosshair-Pixel, Innenkante genau bei "Abstand"
        const t = Math.round(L.thickness); const o = Math.max(0, Math.round(off)); const len = Math.round(L.length); const vl = Math.round(L.vSeparate ? L.vLength : L.length);
        if (t <= 0) return null;
        // Mitte = Pixelecke; quer: floor(t/2) nach oben/links, Rest nach unten/rechts (ungerade Dicke
        // liegt damit eine halbe Einheit versetzt, wie in Valorant)
        const lo = Math.floor(t / 2), hi = t - lo;
        const r = [];
        if (len > 0) r.push([o, -lo, o + len, hi], [-(o + len), -lo, -o, hi]);
        if (vl > 0) r.push([-lo, -(o + vl), hi, -o], [-lo, o, hi, o + vl]);
        if (!r.length) return null;
        thick.push(t);
        const fade = s.fade && L.fireError ? 1 - 0.7 * fireLevel : 1;
        return { fill: c.rgb, opacity: L.opacity * c.alpha * fade, rects: r, fade };
      };
      const outer = line(s.outer);
      const inner = line(s.inner);
      let dot = null;
      const dz = Math.round(s.dotThickness);
      if (s.dot && dz > 0) {
        const lo = Math.floor(dz / 2);
        dot = { fill: c.rgb, opacity: s.dotOpacity * c.alpha, rects: [[-lo, -lo, dz - lo, dz - lo]], fade: 1 };
      }
      // Reihenfolge wie Valorant: aeussere Linien, innere Linien, Mittelpunkt - jedes Element mit
      // eigener Umrandung direkt darunter. Spaetere Umrandungen liegen ueber frueheren Linien
      // (z.B. der Rand des Punkts ueber kurzen inneren Linien -> Ring-Crosshairs).
      for (const g of [outer, inner, dot]) if (g) groups.push(g);
      if (s.outlines) {
        const ot = Math.max(1, Math.round(s.outlineThickness || 1));
        for (const g of groups) g.outline = { fill: '#000000', opacity: s.outlineOpacity * g.fade, rects: g.rects.map(([a, b, cc, d]) => [a - ot, b - ot, cc + ot, d + ot]) };
      }
    }
    void outlineRects; void outlineOpacity; void thick;
    // Wie Valorant: Form in ganzen Crosshair-Pixeln (Render-Aufloesung) bauen, dann das fertige Bild
    // als Ganzes auf Bildschirmpixel skalieren (statt jede Kante einzeln zu skalieren und zu runden)
    const kx = unit * (sx || 1), ky = unit;
    const sc = (r) => [r[0] * kx, r[1] * ky, r[2] * kx, r[3] * ky];
    if (kx !== 1 || ky !== 1) for (const g of groups) { g.rects = g.rects.map(sc); if (g.outline) g.outline.rects = g.outline.rects.map(sc); }
    let ext = 4;
    for (const g of groups) for (const r of [...g.rects, ...(g.outline ? g.outline.rects : [])]) ext = Math.max(ext, ...r.map(Math.abs));
    return { odd: false, groups, ext, crisp: !Number.isInteger(kx) || !Number.isInteger(ky) };
  }

  // Zeichnet in ein <g> (SVG-Einheiten = Bildschirmpixel); gibt Groesse W zurueck.
  let drawMaskN = 0;
  function draw(g, sh) {
    const half = Math.ceil(sh.ext) + 2;
    const W = half * 2 + 2;
    const cx = W / 2 + (sh.odd ? 0.5 : 0);
    const rect = ([a, c, b, d]) => `<rect x="${cx + a}" y="${cx + c}" width="${b - a}" height="${d - c}"/>`;
    const crisp = sh.crisp ? ' shape-rendering="crispEdges"' : '';
    let html = '';
    if (!g.__mid) g.__mid = `vdxm${++drawMaskN}`;
    sh.groups.forEach((grp, i) => {
      if (!grp) return;
      // Umrandung des Elements als Ring (eigene Flaechen ausgespart, damit halbtransparente Linien
      // nicht durch das Schwarz darunter dunkler wirken), darueber die Flaechen
      const ol = grp.outline;
      if (ol && ol.opacity > 0) {
        const id = `${g.__mid}-${i}`;
        html += `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${W}"><rect x="0" y="0" width="${W}" height="${W}" fill="#fff"/><g fill="#000"${crisp}>${grp.rects.map(rect).join('')}</g></mask>`;
        html += `<g fill="${ol.fill}" opacity="${Math.round(ol.opacity * 1000) / 1000}" mask="url(#${id})"${crisp}>${ol.rects.map(rect).join('')}</g>`;
      }
      if (grp.opacity > 0) html += `<g fill="${grp.fill}" opacity="${Math.round(grp.opacity * 1000) / 1000}"${crisp}>${grp.rects.map(rect).join('')}</g>`;
    });
    if (g.__html !== html) { g.innerHTML = html; g.__html = html; }
    return W;
  }

  // Welches Crosshair gerade gilt
  const adsActive = () => { const h = document.querySelector('[data-testid="ads-hud"]'); return !!h && h.dataset.ads === 'on'; };
  const activeSection = () => (adsActive() && !model.adsPrimary ? model.ads : model.primary);

  // Bildschirmpixel pro Crosshair-Pixel: wie Valorant waechst das Crosshair, wenn mit
  // niedrigerer Aufloesung gerendert wird (Valofy "Aufloesung").
  const renderUnit = () => {
    if (!state.scaleRender) return 1;
    try {
      const p = JSON.parse(localStorage.getItem('valofy-aim-performance-v1') || '{}');
      const r = Number(p.renderResolution);
      if (!(r > 0)) return 1;
      const h = window.innerHeight * (window.devicePixelRatio || 1);
      return Math.max(0.5, Math.min(4, h / r));
    } catch { return 1; }
  };
  let unitCache = 1;
  let unitAt = 0;

  // ---------- Im Spiel: Valofys Crosshair-SVG uebernehmen ----------
  const HOST = '[class*="_crosshair_"][aria-hidden="true"]';
  const SVG = 'svg[class*="crosshairSvg"]';
  const style = document.createElement('style');
  style.textContent = `svg[data-vdx] > :not([data-vdx-g]) { display: none !important; }
svg[data-vdx] { overflow: visible; }`;
  const managed = new Map(); // svg -> { orig, g, last }
  let dirty = true;
  const take = (svg) => {
    if (managed.has(svg) || !svg.parentElement || !svg.parentElement.matches(HOST)) return;
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('data-vdx-g', '');
    svg.appendChild(g);
    managed.set(svg, { orig: { width: svg.getAttribute('width'), height: svg.getAttribute('height'), viewBox: svg.getAttribute('viewBox'), transform: svg.style.transform }, g, last: '' });
    svg.dataset.vdx = '1';
  };
  const release = (svg) => {
    const m = managed.get(svg);
    if (!m) return;
    managed.delete(svg);
    m.g.remove();
    for (const n of ['width', 'height', 'viewBox']) if (m.orig[n] != null) svg.setAttribute(n, m.orig[n]);
    svg.style.transform = m.orig.transform || '';
    delete svg.dataset.vdx;
    window.dispatchEvent(new Event('resize')); // crosshairFix richtet Valofys Crosshair wieder aus
  };
  const scan = () => {
    if (!state.enabled) { for (const svg of [...managed.keys()]) release(svg); return; }
    for (const svg of document.querySelectorAll(SVG)) take(svg);
  };

  const place = (svg, m, sh, W) => {
    const dpr = window.devicePixelRatio || 1;
    const host = svg.parentElement;
    // Gesamtskalierung des HUD (z.B. Stretch): wird aufgehoben, Streckung steckt in sx
    let kx = 1; let ky = 1;
    if (host && host.offsetWidth && host.offsetHeight) {
      const r = host.getBoundingClientRect();
      kx = r.width / host.offsetWidth; ky = r.height / host.offsetHeight;
      if (!(kx > 0.2 && kx < 5)) kx = 1;
      if (!(ky > 0.2 && ky < 5)) ky = 1;
    }
    const size = W / dpr;
    const ws = String(size);
    if (svg.getAttribute('width') !== ws) svg.setAttribute('width', ws);
    if (svg.getAttribute('height') !== ws) svg.setAttribute('height', ws);
    const vb = `0 0 ${W} ${W}`;
    if (svg.getAttribute('viewBox') !== vb) svg.setAttribute('viewBox', vb);
    // Auf ganze Bildschirmpixel schieben (sonst verschwimmen 1-Pixel-Linien)
    const prev = m.shift || [0, 0];
    const b = svg.getBoundingClientRect();
    const bx = (b.left - prev[0]) * dpr; const by = (b.top - prev[1]) * dpr;
    const ox = (Math.round(bx) - bx) / dpr; const oy = (Math.round(by) - by) / dpr;
    m.shift = [ox, oy];
    const tf = `translate(${ox / kx}px, ${oy / ky}px) scale(${1 / ky}, ${1 / ky})`; // HUD-Hoehe aufheben, Breite bleibt gestreckt (kx/ky)
    if (svg.style.transform !== tf) svg.style.transform = tf;
    svg.style.transformOrigin = 'center';
    return kx / ky;
  };

  const frame = (now) => {
    requestAnimationFrame(frame);
    stepDyn(now);
    if (now - unitAt > 1000) { unitAt = now; const u = renderUnit(); if (u !== unitCache) { unitCache = u; dirty = true; } }
    const hPx = window.innerHeight * (window.devicePixelRatio || 1);
    const err = { move: degToPx(dyn.moveDeg, hPx), fire: degToPx(dyn.fireDeg, hPx), fireDeg: dyn.fireDeg };
    for (const [svg, m] of managed) {
      if (!svg.isConnected) { managed.delete(svg); continue; }
      // wie Valorant bei gestreckter Aufloesung: Form pixelgenau zeichnen, das fertige Bild strecken
      const sec = activeSection();
      const sh = shapes('main', sec, err, unitCache, 1);
      const W = draw(m.g, sh);
      // Ausrichten (misst Layout) nur bei Formaenderung oder hoechstens alle 0,5 s, nicht pro Bild:
      // erzwungenes Layout in jedem Frame kostet Zeit direkt vor dem Bild (Eingabeverzoegerung).
      const key = `${W}|${m.g.__html}|${window.innerWidth}x${window.innerHeight}`;
      if (key !== m.placeKey || now - (m.placeAt || 0) > 500) { m.placeKey = key; m.placeAt = now; m.sx = place(svg, m, sh, W); }
    }
    if (panel) panelFrame(now, err);
  };

  // ---------- Einstellungsfenster (F3) ----------
  const css = document.createElement('style');
  css.textContent = `
[data-vdx-panel] { position: fixed; inset: 0; margin: 0; width: 100vw; height: 100vh; max-width: none; max-height: none; border: 0; padding: 0;
  background: rgba(8,10,14,.86); backdrop-filter: blur(6px); color: #ece8e1; font: 13px/1.4 system-ui, sans-serif; overflow-y: auto; }
[data-vdx-panel]::backdrop { background: transparent; }
[data-vdx-panel] * { box-sizing: border-box; }
[data-vdx-panel] .x-wrap { max-width: 1180px; margin: 4vh auto 40px; padding: 0 28px; }
[data-vdx-panel] .x-head { display: flex; align-items: center; gap: 14px; margin-bottom: 4px; }
[data-vdx-panel] h2 { margin: 0; font-size: 26px; letter-spacing: .05em; text-transform: uppercase; }
[data-vdx-panel] .x-sub { opacity: .6; margin-bottom: 18px; }
[data-vdx-panel] button, [data-vdx-panel] select, [data-vdx-panel] input[type=text], [data-vdx-panel] input[type=number] {
  font: inherit; color: inherit; background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.22); border-radius: 4px; padding: 4px 9px; }
[data-vdx-panel] select option { background: #1c1f26; }
[data-vdx-panel] button { cursor: pointer; }
[data-vdx-panel] button:hover { background: rgba(255,255,255,.14); }
[data-vdx-panel] button[data-on] { background: #ff4655; border-color: #ff4655; color: #fff; }
[data-vdx-panel] .x-close { margin-left: auto; }
[data-vdx-panel] .x-grid { display: grid; grid-template-columns: 400px minmax(0, 1fr); gap: 24px; align-items: start; }
[data-vdx-panel] .x-side { position: sticky; top: 16px; display: grid; gap: 14px; }
[data-vdx-panel] .x-box { background: rgba(255,255,255,.045); border: 1px solid rgba(255,255,255,.08); border-radius: 6px; padding: 12px; display: grid; gap: 9px; }
[data-vdx-panel] .x-stage { position: relative; height: 230px; border-radius: 4px; overflow: hidden; }
[data-vdx-panel] .x-stage svg { display: block; position: absolute; left: 50%; top: 50%; }
[data-vdx-panel] .x-bar { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
[data-vdx-panel] .x-sw { width: 20px; height: 20px; padding: 0; border-radius: 3px; border: 2px solid rgba(255,255,255,.3); }
[data-vdx-panel] .x-sw[data-on] { border-color: #fff; }
[data-vdx-panel] .x-label { font-size: 11px; text-transform: uppercase; letter-spacing: .07em; opacity: .6; }
[data-vdx-panel] .x-row2 { display: flex; gap: 6px; }
[data-vdx-panel] .x-row2 > input[type=text] { flex: 1; min-width: 0; font-family: ui-monospace, Consolas, monospace; font-size: 12px; }
[data-vdx-panel] .x-msg { font-size: 12px; min-height: 1.2em; }
[data-vdx-panel] .x-msg[data-err] { color: #ff6b75; }
[data-vdx-panel] .x-tabs { display: flex; gap: 2px; border-bottom: 2px solid rgba(255,255,255,.1); margin-bottom: 4px; }
[data-vdx-panel] .x-tabs button { border: 0; border-radius: 0; background: none; padding: 9px 16px; text-transform: uppercase; letter-spacing: .06em; font-weight: 600; opacity: .6;
  border-bottom: 2px solid transparent; margin-bottom: -2px; }
[data-vdx-panel] .x-tabs button[data-on] { opacity: 1; color: #fff; background: none; border-bottom-color: #ff4655; }
[data-vdx-panel] .x-sec { margin: 18px 0 6px; font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: #ff4655; }
[data-vdx-panel] .x-r { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 12px; align-items: center; padding: 7px 10px; border-radius: 4px; background: rgba(255,255,255,.035); margin-bottom: 3px; }
[data-vdx-panel] .x-r[data-off] { opacity: .38; pointer-events: none; }
[data-vdx-panel] .x-r .x-c { display: flex; align-items: center; gap: 8px; justify-content: flex-end; }
[data-vdx-panel] .x-r input[type=range] { flex: 1; accent-color: #ff4655; }
[data-vdx-panel] .x-r input[type=number] { width: 72px; text-align: right; font-variant-numeric: tabular-nums; }
[data-vdx-panel] .x-seg { display: inline-flex; border: 1px solid rgba(255,255,255,.22); border-radius: 4px; overflow: hidden; }
[data-vdx-panel] .x-seg button { border: 0; border-radius: 0; padding: 4px 14px; background: none; }
[data-vdx-panel] .x-seg button[data-on] { background: #ff4655; }
[data-vdx-panel] .x-colors { display: flex; flex-wrap: wrap; gap: 5px; justify-content: flex-end; }
[data-vdx-panel] .x-col { width: 22px; height: 22px; padding: 0; border-radius: 3px; border: 2px solid rgba(255,255,255,.25); }
[data-vdx-panel] .x-col[data-on] { border-color: #fff; box-shadow: 0 0 0 2px #ff4655; }
[data-vdx-panel] .x-note { font-size: 12px; opacity: .65; padding: 6px 10px; }
[data-vdx-panel] .x-hex { width: 104px; font-family: ui-monospace, Consolas, monospace; text-transform: uppercase; }`;

  let panel = null;
  let tab = 'primary';
  let bg = '#3b4250';
  let zoom = 1;
  let simMove = false;
  let simFire = false;
  let simFireDeg = 0;
  let simMoveDeg = 0;
  let syncs = [];
  let preview = null;

  const panelFrame = (now, _err) => {
    if (!preview) return;
    const dt = 1 / 60;
    simMoveDeg += ((simMove ? ERR.run : 0) - simMoveDeg) * (1 - Math.exp(-dt / 0.07));
    const t = now / 1000;
    if (simFire) simFireDeg = (Math.sin(t * 2.2) * 0.5 + 0.5) * ERR.fireMax; else simFireDeg = Math.max(0, simFireDeg - ERR.recoverRate * dt);
    const dpr = window.devicePixelRatio || 1;
    const hPx = window.innerHeight * dpr;
    const sec = tab === 'ads' ? (model.adsPrimary ? model.primary : model.ads) : tab === 'sniper' ? model.sniper : model.primary;
    const unit = unitCache * zoom;
    const err = { move: degToPx(simMoveDeg, hPx) * zoom, fire: degToPx(simFireDeg, hPx) * zoom, fireDeg: simFireDeg };
    const sh = shapes(tab === 'sniper' ? 'sniper' : 'main', sec, err, unit, 1);
    const W = draw(preview.g, sh);
    const svg = preview.svg;
    const size = W / dpr;
    svg.setAttribute('width', String(size)); svg.setAttribute('height', String(size)); svg.setAttribute('viewBox', `0 0 ${W} ${W}`);
    svg.style.margin = `${-size / 2}px 0 0 ${-size / 2}px`;
    const prev = preview.shift || [0, 0];
    const b = svg.getBoundingClientRect();
    const bx = (b.left - prev[0]) * dpr; const by = (b.top - prev[1]) * dpr;
    preview.shift = [(Math.round(bx) - bx) / dpr, (Math.round(by) - by) / dpr];
    svg.style.transform = `translate(${preview.shift[0]}px, ${preview.shift[1]}px)`;
  };

  const el = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'on') for (const [ev, fn] of Object.entries(v)) e.addEventListener(ev, fn);
      else if (k === 'class') e.className = v;
      else if (v === true) e.setAttribute(k, '');
      else if (v !== false && v != null) e.setAttribute(k, v);
    }
    for (const kid of kids) if (kid != null) e.append(kid);
    return e;
  };
  const changed = () => { save(); refresh(); };
  const refresh = () => { for (const f of syncs) f(); };

  // Zeilen-Bausteine
  const row = (label, control, enabledFn) => {
    const r = el('div', { class: 'x-r' }, el('span', {}, label), el('div', { class: 'x-c' }, control));
    if (enabledFn) syncs.push(() => r.toggleAttribute('data-off', !enabledFn()));
    return r;
  };
  const toggle = (label, get, set, enabledFn, labels = ['Aus', 'An']) => {
    const off = el('button', { type: 'button' }, labels[0]);
    const on = el('button', { type: 'button' }, labels[1]);
    off.addEventListener('click', () => { set(false); changed(); });
    on.addEventListener('click', () => { set(true); changed(); });
    syncs.push(() => { const v = !!get(); on.toggleAttribute('data-on', v); off.toggleAttribute('data-on', !v); });
    return row(label, el('span', { class: 'x-seg' }, off, on), enabledFn);
  };
  const slider = (label, get, set, [min, max], step, enabledFn) => {
    const range = el('input', { type: 'range', min, max, step });
    const num = el('input', { type: 'number', min, max, step: 'any' });
    const put = (v, from) => {
      const n = Number(v);
      if (!Number.isFinite(n)) return;
      set(clamp(n, [min, max]));
      save();
      for (const f of syncs) if (f.el !== from) f();
    };
    range.addEventListener('input', () => put(range.value, range));
    num.addEventListener('change', () => put(num.value, num));
    const s1 = () => { range.value = String(get()); };
    s1.el = range;
    const s2 = () => { if (document.activeElement !== num) num.value = fmt(get()); };
    s2.el = num;
    syncs.push(s1, s2);
    return row(label, [range, num].reduce((f, x) => (f.append(x), f), document.createDocumentFragment()), enabledFn);
  };
  const colorRow = (label, obj, enabledFn) => {
    const box = el('div', { class: 'x-colors' });
    const btns = COLORS.map((c, i) => {
      const b = el('button', { type: 'button', class: 'x-col', title: COLOR_NAMES[i], style: `background:${c}` });
      b.addEventListener('click', () => { obj.color = i; changed(); });
      box.append(b);
      return b;
    });
    const cb = el('button', { type: 'button', class: 'x-col', title: 'Eigene Farbe (Hex)', style: 'background:conic-gradient(red,yellow,lime,cyan,blue,magenta,red)' });
    cb.addEventListener('click', () => { obj.color = 8; changed(); });
    box.append(cb);
    const hexIn = el('input', { type: 'text', class: 'x-hex', maxlength: 9, spellcheck: 'false', title: 'RRGGBB oder RRGGBBAA' });
    const pick = el('input', { type: 'color', style: 'width:30px;height:24px;padding:0;border:0;background:none' });
    hexIn.addEventListener('change', () => { const h = hex(hexIn.value); if (h) { obj.custom = h; obj.color = 8; changed(); } else hexIn.value = obj.custom; });
    pick.addEventListener('input', () => { obj.custom = pick.value.slice(1).toUpperCase() + obj.custom.slice(6, 8); obj.color = 8; save(); refresh(); });
    syncs.push(() => {
      btns.forEach((b, i) => b.toggleAttribute('data-on', obj.color === i));
      cb.toggleAttribute('data-on', obj.color === 8);
      if (document.activeElement !== hexIn) hexIn.value = obj.custom;
      pick.value = `#${obj.custom.slice(0, 6).toLowerCase()}`;
    });
    const wrap = el('div', { style: 'display:grid;gap:6px;justify-items:end' }, box, el('div', { class: 'x-bar' }, el('span', { class: 'x-label' }, 'Eigene'), pick, hexIn));
    return row(label, wrap, enabledFn);
  };

  const linesBlock = (title, getL, enabled, isOuter) => {
    const L = () => getL();
    const on = () => enabled() && L().show;
    return [
      el('div', { class: 'x-sec' }, title),
      toggle(isOuter ? 'Äußere Linien anzeigen' : 'Innere Linien anzeigen', () => L().show, (v) => { L().show = v; }, enabled),
      slider('Deckkraft', () => L().opacity, (v) => { L().opacity = v; }, [0, 1], 0.001, on),
      // wie in Valorant: Laenge mit Schloss -> horizontal (X) und vertikal (Y) getrennt
      toggle('Länge X/Y getrennt', () => L().vSeparate, (v) => { if (v && !L().vSeparate) L().vLength = L().length; L().vSeparate = v; }, on),
      slider('Länge (X, waagerecht)', () => L().length, (v) => { L().length = v; if (!L().vSeparate) L().vLength = v; }, [0, 20], 1, on),
      slider('Länge (Y, senkrecht)', () => (L().vSeparate ? L().vLength : L().length), (v) => { L().vLength = v; }, [0, 20], 1, () => on() && L().vSeparate),
      slider('Dicke', () => L().thickness, (v) => { L().thickness = v; }, [0, 10], 1, on),
      slider('Abstand (Offset)', () => L().offset, (v) => { L().offset = v; }, [0, isOuter ? 40 : 20], 1, on),
      toggle('Bewegungsfehler', () => L().moveError, (v) => { L().moveError = v; }, on),
      slider('Bewegungsfehler-Multiplikator', () => L().moveMult, (v) => { L().moveMult = v; }, [0, 3], 0.1, () => on() && L().moveError),
      toggle('Feuerfehler', () => L().fireError, (v) => { L().fireError = v; }, on),
      slider('Feuerfehler-Multiplikator', () => L().fireMult, (v) => { L().fireMult = v; }, [0, 3], 0.1, () => on() && L().fireError),
    ];
  };
  const sectionBlock = (getS, enabled) => {
    const S = () => getS();
    const proxy = new Proxy({}, { get: (_t, k) => S()[k], set: (_t, k, v) => { S()[k] = v; return true; } });
    return [
      el('div', { class: 'x-sec' }, 'Crosshair'),
      colorRow('Crosshair-Farbe', proxy, enabled),
      toggle('Umrandungen', () => S().outlines, (v) => { S().outlines = v; }, enabled),
      slider('Umrandungs-Deckkraft', () => S().outlineOpacity, (v) => { S().outlineOpacity = v; }, [0, 1], 0.001, () => enabled() && S().outlines),
      slider('Umrandungs-Dicke', () => S().outlineThickness, (v) => { S().outlineThickness = v; }, [1, 6], 1, () => enabled() && S().outlines),
      toggle('Mittelpunkt', () => S().dot, (v) => { S().dot = v; }, enabled),
      slider('Mittelpunkt-Deckkraft', () => S().dotOpacity, (v) => { S().dotOpacity = v; }, [0, 1], 0.001, () => enabled() && S().dot),
      slider('Mittelpunkt-Dicke', () => S().dotThickness, (v) => { S().dotThickness = v; }, [1, 6], 1, () => enabled() && S().dot),
      toggle('Feuerfehler-Offset mit Crosshair-Offset überschreiben', () => S().overrideFireOffset, (v) => { S().overrideFireOffset = v; }, enabled),
      ...linesBlock('Innere Linien', () => S().inner, enabled, false),
      ...linesBlock('Äußere Linien', () => S().outer, enabled, true),
    ];
  };

  const buildTab = (body) => {
    syncs = syncs.filter((f) => f.keep);
    body.textContent = '';
    const always = () => true;
    if (tab === 'general') {
      body.append(
        el('div', { class: 'x-sec' }, 'Allgemein'),
        toggle('Valorant-Crosshair im Spiel verwenden', () => state.enabled, (v) => { state.enabled = v; scan(); }),
        el('div', { class: 'x-note' }, 'Aus = Valofys eigenes Crosshair (Valofy-Einstellungen).'),
        toggle('Erweiterte Optionen verwenden', () => model.advanced, (v) => { model.advanced = v; }),
        toggle('Primäres Crosshair für ADS verwenden', () => model.adsPrimary, (v) => { model.adsPrimary = v; }),
        toggle('Crosshair mit Feuerfehler ausblenden', () => model.primary.fade, (v) => { model.primary.fade = v; model.ads.fade = v; }),
        toggle('Crosshair beobachteter Spieler anzeigen', () => model.primary.spectated, (v) => { model.primary.spectated = v; model.ads.spectated = v; }),
        el('div', { class: 'x-note' }, 'Nur für den Code (Valofy hat keinen Zuschauermodus).'),
        el('div', { class: 'x-sec' }, 'Valofy Desktop'),
        toggle('Mit Render-Auflösung skalieren (wie Valorant)', () => state.scaleRender, (v) => { state.scaleRender = v; unitAt = 0; }),
        el('div', { class: 'x-note' }, 'Valorant zeichnet das Crosshair in Spielpixeln: bei niedrigerer Auflösung (Valofy „Auflösung“, z.B. 720p) wird es größer. Aus = immer echte Bildschirmpixel.'),
      );
    } else if (tab === 'primary') {
      body.append(...sectionBlock(() => model.primary, always));
    } else if (tab === 'ads') {
      const copy = el('button', { type: 'button' }, 'Primäres Crosshair kopieren');
      copy.addEventListener('click', () => { const keepF = model.ads.extra; model.ads = clone(model.primary); model.ads.extra = keepF; changed(); });
      body.append(
        toggle('Primäres Crosshair für ADS verwenden', () => model.adsPrimary, (v) => { model.adsPrimary = v; }),
        row('Einstellungen vom primären Crosshair übernehmen', copy, () => !model.adsPrimary),
        el('div', { class: 'x-note' }, 'Gilt, solange du mit der ADS-Taste zielst.'),
        ...sectionBlock(() => model.ads, () => !model.adsPrimary),
      );
    } else {
      const S = model.sniper;
      body.append(
        el('div', { class: 'x-sec' }, 'Scharfschützen-Mittelpunkt'),
        toggle('Mittelpunkt anzeigen', () => model.sniper.dot, (v) => { model.sniper.dot = v; }),
        colorRow('Farbe', new Proxy({}, { get: (_t, k) => model.sniper[k], set: (_t, k, v) => { model.sniper[k] = v; return true; } }), () => model.sniper.dot),
        slider('Dicke', () => model.sniper.thickness, (v) => { model.sniper.thickness = v; }, [0, 4], 0.001, () => model.sniper.dot),
        slider('Deckkraft', () => model.sniper.opacity, (v) => { model.sniper.opacity = v; }, [0, 1], 0.001, () => model.sniper.dot),
        el('div', { class: 'x-note' }, 'Valofy hat keine Scharfschützengewehre mit Zielfernrohr: diese Werte werden gespeichert und im Code mitgegeben, im Spiel aber nicht angezeigt.'),
      );
      void S;
    }
    refresh();
  };

  const open = () => {
    if (panel) return;
    if (document.pointerLockElement) { try { document.exitPointerLock(); } catch {} }
    if (!css.isConnected) document.head.appendChild(css);
    syncs = [];
    panel = el('div', { 'data-vdx-panel': true });
    panel.popover = 'manual';
    const keep = (f) => { f.keep = true; syncs.push(f); return f; };

    // Profile
    const sel = el('select', { style: 'flex:1;min-width:0' });
    sel.addEventListener('change', () => { selectProfile(Number(sel.value)); buildTab(body); refreshSide(); });
    const name = el('input', { type: 'text', maxlength: 40, spellcheck: 'false', style: 'flex:1;min-width:0' });
    name.addEventListener('input', () => { state.profiles[state.active].name = name.value.trim() || 'Profil'; save(); fillSel(); });
    const fillSel = () => {
      sel.textContent = '';
      state.profiles.forEach((p, i) => sel.append(el('option', { value: i }, p.name)));
      sel.value = String(state.active);
    };
    const addB = el('button', { type: 'button', title: 'Neues Profil (Valorant-Standard)' }, 'Neu');
    addB.addEventListener('click', () => { state.profiles.push({ name: `Profil ${state.profiles.length + 1}`, code: serialize(newProfile()) }); selectProfile(state.profiles.length - 1); buildTab(body); refreshSide(); });
    const dupB = el('button', { type: 'button' }, 'Duplizieren');
    dupB.addEventListener('click', () => { const p = state.profiles[state.active]; state.profiles.push({ name: `${p.name} (Kopie)`, code: serialize(model) }); selectProfile(state.profiles.length - 1); buildTab(body); refreshSide(); });
    const delB = el('button', { type: 'button' }, 'Löschen');
    let delArm = 0;
    delB.addEventListener('click', () => {
      if (state.profiles.length < 2) return;
      if (Date.now() - delArm > 2500) { delArm = Date.now(); delB.textContent = 'Wirklich?'; setTimeout(() => { delB.textContent = 'Löschen'; }, 2500); return; }
      state.profiles.splice(state.active, 1);
      selectProfile(Math.min(state.active, state.profiles.length - 1));
      delB.textContent = 'Löschen';
      buildTab(body); refreshSide();
    });
    const resetB = el('button', { type: 'button', title: 'Aktuelles Profil auf Valorant-Standard zurücksetzen' }, 'Standard');
    resetB.addEventListener('click', () => { model = newProfile(); save(); buildTab(body); refreshSide(); });

    // Code
    const code = el('input', { type: 'text', readonly: true, spellcheck: 'false' });
    const copyB = el('button', { type: 'button' }, 'Kopieren');
    const msg = el('div', { class: 'x-msg' });
    const say = (t, err) => { msg.textContent = t; msg.toggleAttribute('data-err', !!err); };
    copyB.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(code.value); say('Code kopiert.'); } catch { code.select(); document.execCommand('copy'); say('Code kopiert.'); }
    });
    const imp = el('input', { type: 'text', placeholder: 'Valorant-Code einfügen, z.B. 0;P;c;5;h;0;0l;4;0o;2;0a;1;0f;0;1b;0', spellcheck: 'false' });
    const impB = el('button', { type: 'button' }, 'Importieren');
    const doImport = () => {
      const p = parse(imp.value);
      if (!p) { say('Ungültiger Code. Ein Valorant-Code beginnt mit 0; und enthält z.B. P;…', true); return; }
      state.profiles.push({ name: `Import ${state.profiles.filter((x) => /^Import \d+$/.test(x.name)).length + 1}`, code: serialize(p) });
      selectProfile(state.profiles.length - 1);
      imp.value = '';
      say('Importiert als neues Profil.');
      buildTab(body); refreshSide();
    };
    impB.addEventListener('click', doImport);
    imp.addEventListener('keydown', (e) => { if (e.key === 'Enter') doImport(); });

    const refreshSide = () => {
      fillSel();
      if (document.activeElement !== name) name.value = state.profiles[state.active].name;
      code.value = serialize(model);
      delB.disabled = state.profiles.length < 2;
    };
    keep(refreshSide);

    // Vorschau
    const stage = el('div', { class: 'x-stage' });
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('shape-rendering', 'crispEdges');
    const g = document.createElementNS(NS, 'g');
    svg.append(g);
    stage.append(svg);
    preview = { svg, g };
    const bgs = ['#3b4250', '#14161b', '#8b929c', '#c9b99a', '#3d5a45', '#ffffff'];
    const bgBar = el('div', { class: 'x-bar' }, el('span', { class: 'x-label' }, 'Hintergrund'));
    const bgBtns = bgs.map((c) => { const b = el('button', { type: 'button', class: 'x-sw', style: `background:${c}` }); b.addEventListener('click', () => { bg = c; refresh(); }); bgBar.append(b); return b; });
    const zBar = el('span', { class: 'x-seg' });
    const zBtns = [1, 2, 4].map((z) => { const b = el('button', { type: 'button' }, `${z}×`); b.addEventListener('click', () => { zoom = z; refresh(); }); zBar.append(b); return b; });
    const mv = el('button', { type: 'button', title: 'Bewegungsfehler vorführen (Rennen)' }, 'Bewegen');
    const fi = el('button', { type: 'button', title: 'Feuerfehler vorführen (Dauerfeuer)' }, 'Schießen');
    mv.addEventListener('click', () => { simMove = !simMove; refresh(); });
    fi.addEventListener('click', () => { simFire = !simFire; refresh(); });
    keep(() => {
      stage.style.background = bg;
      bgBtns.forEach((b, i) => b.toggleAttribute('data-on', bgs[i] === bg));
      zBtns.forEach((b, i) => b.toggleAttribute('data-on', [1, 2, 4][i] === zoom));
      mv.toggleAttribute('data-on', simMove); fi.toggleAttribute('data-on', simFire);
    });

    // Tabs
    const tabs = el('div', { class: 'x-tabs' });
    const body = el('div');
    const tabBtns = [['general', 'Allgemein'], ['primary', 'Primär'], ['ads', 'Zielen (ADS)'], ['sniper', 'Scharfschütze']].map(([id, label]) => {
      const b = el('button', { type: 'button' }, label);
      b.addEventListener('click', () => { tab = id; buildTab(body); });
      tabs.append(b);
      return [id, b];
    });
    keep(() => { for (const [id, b] of tabBtns) b.toggleAttribute('data-on', id === tab); });

    const close = el('button', { type: 'button', class: 'x-close' }, 'Schließen (Esc)');
    close.addEventListener('click', closePanel);
    panel.append(el('div', { class: 'x-wrap' },
      el('div', { class: 'x-head' }, el('h2', {}, 'Crosshair'), close),
      el('div', { class: 'x-sub' }, 'Wie in Valorant: alle Einstellungen, Profile und Valorant-Codes. Änderungen gelten sofort. Öffnen/Schließen mit F3.'),
      el('div', { class: 'x-grid' },
        el('div', { class: 'x-side' },
          el('div', { class: 'x-box' }, stage, bgBar, el('div', { class: 'x-bar' }, el('span', { class: 'x-label' }, 'Zoom'), zBar, el('span', { class: 'x-label', style: 'margin-left:8px' }, 'Vorführen'), mv, fi)),
          el('div', { class: 'x-box' }, el('span', { class: 'x-label' }, 'Profil'), el('div', { class: 'x-row2' }, sel, addB, dupB, delB), el('div', { class: 'x-row2' }, name, resetB)),
          el('div', { class: 'x-box' }, el('span', { class: 'x-label' }, 'Crosshair-Code'), el('div', { class: 'x-row2' }, code, copyB),
            el('span', { class: 'x-label' }, 'Code importieren'), el('div', { class: 'x-row2' }, imp, impB), msg),
        ),
        el('div', {}, tabs, body),
      ),
    ));
    panel.addEventListener('mousedown', (e) => e.stopPropagation());
    panel.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); });
    document.body.appendChild(panel);
    try { panel.showPopover(); } catch {}
    window.addEventListener('keydown', onKey, true);
    buildTab(body);
  };
  const onKey = (e) => {
    if (!panel) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closePanel(); return; }
    // Tasten nicht an Valofy weitergeben; im Fenster selbst normal bedienbar
    if (!panel.contains(e.target)) e.stopImmediatePropagation();
  };
  function closePanel() {
    if (!panel) return;
    window.removeEventListener('keydown', onKey, true);
    panel.remove(); panel = null; preview = null; syncs = [];
  }

  const setup = () => {
    document.documentElement.appendChild(style);
    new MutationObserver(list => {
      if (!state.enabled) return;
      for (const mutation of list) for (const node of mutation.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.matches(SVG)) take(node);
        for (const svg of node.querySelectorAll(SVG)) take(svg);
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
    window.addEventListener('storage', (e) => { if (e.key === KEY) { state = load(); model = parse(state.profiles[state.active].code); scan(); } });
    scan();
    requestAnimationFrame(frame);
  };
  if (document.documentElement) setup();
  else {
    const wait = new MutationObserver(() => { if (!document.documentElement) return; wait.disconnect(); setup(); });
    wait.observe(document, { childList: true });
  }

  Object.defineProperty(window, '__valofyCrosshair', {
    value: {
      open, close: closePanel, toggle: () => (panel ? closePanel() : open(), !!panel), isOpen: () => !!panel,
      label: () => (state.enabled ? state.profiles[state.active].name : 'Valofy-Crosshair'),
      parse, serialize, code: () => serialize(model),
    },
  });
}
function vdTheme() {
  const style = document.createElement('style');
  style.setAttribute('data-vd-theme', '');
  style.textContent = `
:root { --vd-bg: #0f1923; --vd-panel: rgba(16,24,32,.94); --vd-row: rgba(255,255,255,.035); --vd-row-h: rgba(255,255,255,.07);
  --vd-red: #ff4655; --vd-text: #ece8e1; --vd-mute: #8b978f; --vd-line: rgba(236,232,225,.14); --vd-teal: #3fe0c5;
  --vd-font: 'Bahnschrift', 'DIN Next', 'Segoe UI', system-ui, sans-serif;
  --vd-head: 'Bahnschrift SemiBold Condensed', 'Bahnschrift Condensed', 'Bahnschrift', 'Oswald', 'Arial Narrow', sans-serif; }
/* Vollbild-Fenster (Inventar F4, Crosshair F3, Dev F2) */
[data-vdx-panel], [data-vd-dev] { background: linear-gradient(180deg, rgba(15,25,35,.96), rgba(10,16,23,.97)) !important;
  backdrop-filter: blur(4px) !important; color: var(--vd-text) !important; font-family: var(--vd-font) !important; }
[data-vdx-panel] h2, [data-vd-dev] h2 { font-family: var(--vd-head) !important; font-weight: 600 !important; font-size: 44px !important;
  letter-spacing: .02em !important; line-height: 1 !important; text-transform: uppercase; }
[data-vdx-panel] button, [data-vd-dev] button, [data-vdx-panel] select, [data-vd-dev] select,
[data-vdx-panel] input[type=text], [data-vdx-panel] input[type=number], [data-vd-dev] input {
  border-radius: 0 !important; font-family: var(--vd-font) !important; }
[data-vdx-panel] .x-close, [data-vd-dev] .d-close { text-transform: uppercase; letter-spacing: .08em; font-weight: 600;
  padding: 8px 18px !important; border: 1px solid rgba(236,232,225,.35) !important; background: transparent !important; outline: 1px solid rgba(236,232,225,.12); outline-offset: 3px; }
[data-vdx-panel] .x-close:hover, [data-vd-dev] .d-close:hover { background: var(--vd-red) !important; border-color: var(--vd-red) !important; }
/* Crosshair-Fenster */
[data-vdx-panel] .x-box { border-radius: 0 !important; background: rgba(255,255,255,.035) !important; border-color: var(--vd-line) !important; }
[data-vdx-panel] .x-stage { border-radius: 0 !important; }
[data-vdx-panel] .x-tabs button { font-family: var(--vd-head) !important; font-size: 17px; letter-spacing: .06em !important; }
[data-vdx-panel] .x-sec { font-family: var(--vd-head); font-size: 16px !important; letter-spacing: .1em !important; color: var(--vd-text) !important;
  border-bottom: 1px solid var(--vd-line); padding-bottom: 6px; }
[data-vdx-panel] .x-r { border-radius: 0 !important; background: var(--vd-row) !important; }
[data-vdx-panel] .x-r:hover { background: var(--vd-row-h) !important; }
[data-vdx-panel] .x-seg, [data-vdx-panel] .x-col, [data-vdx-panel] .x-sw { border-radius: 0 !important; }
`;
  const add = () => { if (!style.isConnected) document.documentElement.appendChild(style); };
  if (document.documentElement) add();
  else { const w = new MutationObserver(() => { if (document.documentElement) { w.disconnect(); add(); } }); w.observe(document, { childList: true }); }
}
function fpsOverlay(paced) {
  const KEY = 'valofyDesktop.fps';
  const load = () => { try { return { on: false, detail: 1, corner: 'tl', ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { on: false, detail: 1, corner: 'tl' }; } };
  let cfg = load();
  // Wunsch 2026-12-07: Anzeige nur mit FPS (einmalig umstellen, danach gilt die eigene Wahl)
  try { if (!localStorage.getItem('valofyDesktop.fpsOnlyV1')) { localStorage.setItem('valofyDesktop.fpsOnlyV1', '1'); cfg.detail = 1; localStorage.setItem(KEY, JSON.stringify(cfg)); } } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch {} };
  const css = document.createElement('style');
  css.textContent = `
[data-vd-fps] { position: fixed; margin: 0; border: 0; padding: 5px 9px 5px 8px; background: rgba(10,16,23,.72); color: #ece8e1; pointer-events: none;
  font: 500 13px/1.15 'Bahnschrift', 'Segoe UI', sans-serif; font-variant-numeric: tabular-nums; letter-spacing: .03em; border-left: 2px solid #ff4655;
  display: flex; align-items: center; gap: 10px; inset: auto; overflow: visible; }
[data-vd-fps][data-c=tl] { top: 8px; left: 8px; } [data-vd-fps][data-c=tr] { top: 8px; right: 8px; }
[data-vd-fps][data-c=bl] { bottom: 8px; left: 8px; } [data-vd-fps][data-c=br] { bottom: 8px; right: 8px; }
[data-vd-fps] .f-v { font: 600 20px/1 'Bahnschrift SemiBold Condensed', 'Bahnschrift', sans-serif; min-width: 2.4em; text-align: right; }
[data-vd-fps] .f-l { font-size: 10px; color: #8b978f; text-transform: uppercase; letter-spacing: .1em; }
[data-vd-fps] .f-k { display: grid; gap: 1px; }
[data-vd-fps] canvas { display: block; width: 90px; height: 26px; }
[data-vd-fps][data-d="1"] .f-x, [data-vd-fps][data-d="1"] canvas, [data-vd-fps][data-d="2"] canvas, [data-vd-fps][data-d="1"] .f-ms { display: none; }
[data-vd-fps][data-d="1"] { gap: 6px; padding: 4px 9px 4px 8px; } [data-vd-fps][data-d="1"] .f-l { font-size: 11px; }`;
  // Zeitstempel fertiger Bilder (Ring)
  const N = 4096;
  const times = new Float64Array(N);
  let head = 0; let count = 0;
  const push = (t) => { times[head] = t; head = (head + 1) % N; if (count < N) count += 1; };
  let lastDone = 0;
  let rafOn = false;
  const poll = () => {
    const p = paced && window.__valofyPace;
    if (p) {
      // Taktgeber notiert pro fertigem GPU-Bild den Zeitpunkt (Ring mit 4096 Eintraegen)
      const from = Math.max(lastDone, p.gpuDone - 4000);
      if (p.ring) for (let i = from; i < p.gpuDone; i += 1) push(p.ring[i % 4096]);
      lastDone = p.gpuDone;
    }
  };
  const recent = (ms) => {
    const now = performance.now(); const out = [];
    for (let i = 1; i <= count; i += 1) { const t = times[(head - i + N) % N]; if (now - t > ms) break; out.push(t); }
    return out.reverse();
  };
  const stats = () => {
    const w1 = recent(1000);
    const fps = w1.length > 1 ? ((w1.length - 1) * 1000) / (w1[w1.length - 1] - w1[0]) : 0;
    const w5 = recent(5000);
    const dts = [];
    for (let i = 1; i < w5.length; i += 1) dts.push(w5[i] - w5[i - 1]);
    const sorted = dts.slice().sort((a, b) => b - a);
    const worst = sorted.slice(0, Math.max(1, Math.floor(sorted.length / 100)));
    const low = worst.length && sorted.length > 10 ? 1000 / (worst.reduce((a, b) => a + b, 0) / worst.length) : 0;
    const last = dts.slice(-30);
    const ms = last.length ? last.reduce((a, b) => a + b, 0) / last.length : 0;
    return { fps, low, ms, dts: dts.slice(-90), max: sorted[0] || 0 };
  };
  window.__valofyFrameStats = stats;

  let box = null; let timer = 0; let pollTimer = 0;
  const raf = () => { if (!rafOn) return; push(performance.now()); requestAnimationFrame(raf); };
  const startSampling = () => {
    if (paced && window.__valofyPace) { if (!pollTimer) pollTimer = setInterval(poll, 100); } // Ring haelt 4096 Bilder (~5 s bei 800 FPS), 100 ms reichen
    else if (!rafOn) { rafOn = true; requestAnimationFrame(raf); }
  };
  const stopSampling = () => { if (!box && !window.__vdFpsNeed) { clearInterval(pollTimer); pollTimer = 0; rafOn = false; } };
  const colorFor = (fps) => (fps >= 120 ? '#3fe0c5' : fps >= 60 ? '#ece8e1' : fps >= 30 ? '#ffd24a' : '#ff4655');
  const render = () => {
    if (!box) return;
    const s = stats();
    const v = box.querySelector('.f-v'); const ms = box.querySelector('.f-ms'); const lo = box.querySelector('.f-lo');
    v.textContent = s.fps ? String(Math.round(s.fps)) : '–';
    v.style.color = s.fps ? colorFor(s.fps) : '#8b978f';
    ms.textContent = s.ms ? `${s.ms.toFixed(1)} ms` : '– ms';
    lo.textContent = s.low ? `${Math.round(s.low)}` : '–';
    box.dataset.d = String(cfg.detail); box.dataset.c = cfg.corner;
    if (cfg.detail >= 3) {
      const c = box.querySelector('canvas'); const dpr = window.devicePixelRatio || 1;
      const W = Math.round(90 * dpr); const H = Math.round(26 * dpr);
      if (c.width !== W) { c.width = W; c.height = H; }
      const g = c.getContext('2d'); g.clearRect(0, 0, W, H);
      const top = Math.max(16.7, ...s.dts) * 1.1;
      g.fillStyle = 'rgba(236,232,225,.10)'; g.fillRect(0, H - (16.7 / top) * H, W, 1);
      const bw = W / 90;
      s.dts.forEach((d, i) => { g.fillStyle = d > 33 ? '#ff4655' : d > 16.7 ? '#ffd24a' : '#3fe0c5'; const h = Math.max(1, (d / top) * H); g.fillRect(W - (s.dts.length - i) * bw, H - h, Math.max(1, bw - 0.5), h); });
    }
  };
  const raise = () => { if (!box) return; try { box.hidePopover(); } catch {} try { box.showPopover(); } catch {} };
  const show = () => {
    if (box) return;
    if (!css.isConnected) document.head.appendChild(css);
    box = document.createElement('div');
    box.setAttribute('data-vd-fps', '');
    box.popover = 'manual';
    box.innerHTML = '<span class="f-v">–</span><span class="f-k"><span class="f-l">FPS</span><span class="f-ms">– ms</span></span><span class="f-k f-x"><span class="f-l">1% Low</span><span class="f-lo">–</span></span><canvas></canvas>';
    document.body.appendChild(box);
    raise();
    startSampling();
    timer = setInterval(render, 250);
    render();
  };
  const hide = () => { if (!box) return; clearInterval(timer); box.remove(); box = null; stopSampling(); };
  const apply = () => { if (cfg.on) show(); else hide(); window.dispatchEvent(new Event('valofy-desktop-settings')); };
  // Andere Popover (Inventar usw.) legen sich darueber: FPS wieder nach oben holen.
  document.addEventListener('fullscreenchange', raise);
  // Popover landen direkt in <body>: nur dort beobachten (nicht jede HUD-Aenderung der Seite)
  const watchBody = () => new MutationObserver((l) => { if (box && l.some((m) => [...m.addedNodes].some((n) => n !== box && n.popover))) setTimeout(raise, 0); })
    .observe(document.body, { childList: true });
  if (document.body) watchBody(); else document.addEventListener('DOMContentLoaded', watchBody);
  const start = () => { if (cfg.on) show(); };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  Object.defineProperty(window, '__valofyFps', {
    value: {
      get: () => ({ ...cfg }),
      toggle: () => { cfg.on = !cfg.on; save(); apply(); return cfg.on; },
      set: (patch) => { cfg = { ...cfg, ...patch }; save(); apply(); render(); },
      sample: (on) => { window.__vdFpsNeed = on; if (on) startSampling(); else stopSampling(); },
    },
  });
}

vdI18n({
  "schema": 1,
  "exact": {
    "(Ordner „Valofy Desktop“ in AppData). Damit können die Fehler gezielt behoben werden.": "(folder “Valofy Desktop” in AppData). That way the errors can be fixed precisely.",
    "(mehrere möglich)": "(multiple allowed)",
    "(✖ = Spielmodus in dieser Sitzung noch nicht geladen oder Valofy hat die Datei geändert)": "(✖ = game mode not loaded yet in this session, or Valofy changed the file)",
    "4:3 auf volle Breite gezogen: Gegner und Map 1,33× breiter, weniger Sicht zur Seite.": "4:3 stretched to full width: enemies and map 1.33× wider, less side view.",
    "Abstand (Offset)": "Offset",
    "Aktuelles Profil auf Valorant-Standard zurücksetzen": "Reset current profile to Valorant default",
    "Alle": "All",
    "Alle Bewertungen löschen? Das kann nicht rückgängig gemacht werden.": "Delete all ratings? This cannot be undone.",
    "Alle Bots in Gegnerfarbe": "All bots in enemy color",
    "Alle Messer": "All knives",
    "Alle Messer sind bewertet 🎉": "All knives are rated 🎉",
    "Alle Valorant-Einstellungen, Profile und Codes.": "All Valorant settings, profiles and codes.",
    "Alles in Ordnung, oder noch nichts gemeldet.": "All good, or nothing reported yet.",
    "Alles zurücksetzen": "Reset everything",
    "Alte Fassung": "Old version",
    "Andere Fassung dieses Messers": "Other version of this knife",
    "Anhören": "Listen",
    "Anzeige": "Display",
    "App-Schrift": "App font",
    "Aus": "Off",
    "Aus = Valofys eigenes Crosshair (Valofy-Einstellungen).": "Off = Valofy's own crosshair (Valofy settings).",
    "Aus Valofy übernommen": "Taken from Valofy",
    "Ausrüsten": "Equip",
    "Bericht": "Report",
    "Bewegungsfehler vorführen (Rennen)": "Show movement error (running)",
    "Bild ↑ / ↓": "PgUp / PgDn",
    "Bildformat, Bots und Waffe": "Aspect ratio, bots and weapon",
    "Bild↑": "PgUp",
    "Bild↑/↓": "PgUp/PgDn",
    "Bild↑/↓ Messer · Umschalt+Bild↑/↓ Farbe · Pos1 Fassung · Ende Fehler · Einfg Prüfung · F1 Anzeige": "PgUp/PgDn knife · Shift+PgUp/PgDn color · Home version · End error · Ins review · F1 display",
    "Bild↑↓": "PgUp/PgDn",
    "Bild↓": "PgDn",
    "Bitte mindestens einen Fehler anklicken oder kurz beschreiben": "Please pick at least one error or describe it briefly",
    "Bitte mindestens etwas auswählen oder beschreiben.": "Please select or describe at least something.",
    "Blut bei Treffern und Kills": "Blood on hits and kills",
    "Chromium-DevTools für diese Seite": "Chromium DevTools for this page",
    "Crosshair mit Feuerfehler ausblenden": "Fade crosshair with firing error",
    "Crosshair-Farbe": "Crosshair color",
    "Darstellung": "Appearance",
    "Das Messer, das du in Valofy ausgerüstet hast.": "The knife you equipped in Valofy.",
    "Deckkraft": "Opacity",
    "Dein Valofy-Messer": "Your Valofy knife",
    "Details, z. B. „Klinge zeigt beim Ziehen nach unten“ oder „Angriff 2 zu langsam“": "Details, e.g. “blade points down when drawing” or “attack 2 too slow”",
    "Developer-Menü": "Developer menu",
    "Dicke": "Thickness",
    "Dämmerung": "Dusk",
    "Eigene Farbe": "Custom color",
    "Eigene Farbe (Hex)": "Custom color (hex)",
    "Eigene Kombination aus Seitenverhältnis und Methode oben aktiv.": "Custom combination of aspect ratio and method above is active.",
    "Eigene Messer, Valorant-Sounds und Prüfung": "Custom knives, Valorant sounds and review",
    "Einstellungen vom primären Crosshair übernehmen": "Copy settings from the primary crosshair",
    "Erst ein eigenes Messer wählen": "Pick a custom knife first",
    "Erstes Messer": "First knife",
    "Falsch gedreht": "Wrong rotation",
    "Falsche Größe": "Wrong size",
    "Farbe": "Color",
    "Farbe / Material falsch": "Color / material wrong",
    "Farbe wechseln": "Change color",
    "Farben, Deckkraft und Schriften für das Spiel-HUD und die App": "Colors, opacity and fonts for the game HUD and the app",
    "Fassung wechseln": "Switch version",
    "Fassung: Standard": "Version: default",
    "Favoriten": "Favorites",
    "Fehler": "Errors",
    "Fehler am Messer melden": "Report a knife error",
    "Fehler gemeldet": "Error reported",
    "Fehler melden": "Report error",
    "Fehler nach Art (Messer) · Klick filtert die Liste": "Errors by type (knives) · click filters the list",
    "Feuerfehler vorführen (Dauerfeuer)": "Show firing error (spraying)",
    "Feuerfehler-Offset mit Crosshair-Offset überschreiben": "Override firing error offset with crosshair offset",
    "Funkelnde Sterne bei Nacht-, Weltraum- und eigenen Himmeln.": "Twinkling stars on night, space and custom skies.",
    "Funktionieren überall in der App": "Work everywhere in the app",
    "Für alle Varianten": "For all variants",
    "Gelbgrün": "Yellow-green",
    "Gepanzerte, Tracker- und Swinger-Bots bekommen dieselbe Outline wie normale Gegner.": "Armored, tracker and swinger bots get the same outline as normal enemies.",
    "Gerade im Spiel": "In game now",
    "Gerade ist": "Currently",
    "Gespeicherte Valofy-Desktop-Einstellungen": "Saved Valofy Desktop settings",
    "Giftgrün": "Toxic green",
    "Gilt ab dem nächsten Laden des Messers (nächste Runde / Messer neu ziehen)": "Applies the next time the knife loads (next round / draw the knife again)",
    "Gilt auf Valorant-Karten (Clutch, Retake, Prefire) und wirkt sofort": "Applies on Valorant maps (Clutch, Retake, Prefire), takes effect immediately",
    "Gilt, solange du mit der ADS-Taste zielst.": "Applies while you aim with the ADS key.",
    "Größe falsch": "Wrong size",
    "Grün": "Green",
    "Grüngelb": "Green-yellow",
    "HUD & Schrift": "HUD & font",
    "Himmel": "Sky",
    "Himmel-Helligkeit": "Sky brightness",
    "Hintergrund-Deckkraft": "Background opacity",
    "Hände / Finger falsch": "Hands / fingers wrong",
    "Hängt am Buddy-Punkt deiner Waffe und schwingt beim Drehen, Laufen und Schießen. Gilt sofort.": "Hangs on your weapon's buddy point and swings when turning, running and shooting. Applies immediately.",
    "Höher = Waffe kleiner und weiter weg. Im Spiel": "Higher = weapon smaller and further away. In game",
    "Im Spiel": "In game",
    "Im Spiel:": "In game:",
    "Innere Linien": "Inner lines",
    "Innere Linien anzeigen": "Show inner lines",
    "Jede Bewertung wird sofort gespeichert in": "Every rating is saved immediately in",
    "Jede Runde": "Every round",
    "Jedes Messer ansehen und als „passt“ oder mit Fehlern markieren. Bericht landet in AppData.": "Look at every knife and mark it “OK” or with errors. The report goes to AppData.",
    "Karte": "Map",
    "Karte (Standard)": "Map (default)",
    "Kein Messer gefunden": "No knife found",
    "Keine (ADS aus)": "None (ADS off)",
    "Keine Messer in diesem Filter.": "No knives in this filter.",
    "Keine Verbindung zur App.": "No connection to the app.",
    "Keine zweite Fassung für dieses Messer": "No second version for this knife",
    "Klarer Tag": "Clear day",
    "Kleine FPS-Anzeige im Spiel": "Small FPS counter in game",
    "Kopieren": "Copy",
    "Kräftig (Impact)": "Strong (impact)",
    "Leben, Munition und Killfeed im Valorant-Stil. Aus = Valofys eigenes HUD (Schrift der App gilt trotzdem).": "Health, ammo and killfeed in Valorant style. Off = Valofy's own HUD (the app font still applies).",
    "Länge (X, waagerecht)": "Length (X, horizontal)",
    "Länge (Y, senkrecht)": "Length (Y, vertical)",
    "Länge X/Y getrennt": "Separate X/Y length",
    "Längster Frame (5 s)": "Longest frame (5 s)",
    "Läuft synchron zur Inspect-Animation und stoppt, sobald du schlägst, ziehst oder wegsteckst.": "Plays in sync with the inspect animation and stops as soon as you attack, draw or holster.",
    "Löschen": "Delete",
    "Messer": "Knife",
    "Messer & Sound": "Knife & sound",
    "Messer schnell testen": "Quick knife test",
    "Messer suchen…": "Search knives…",
    "Messer wechseln (im Spiel)": "Switch knife (in game)",
    "Messer ·": "Knives ·",
    "Messer-Anzeige anheften": "Pin knife display",
    "Messer-Inventar": "Knife inventory",
    "Messer-Katalog (eigene Messer)": "Knife catalog (custom knives)",
    "Messer-Modul nicht geladen.": "Knife module not loaded.",
    "Messer-Prüfung": "Knife review",
    "Messer-Skin im Spiel wählen. Dein Valofy-Inventar bleibt unverändert.": "Pick the knife skin in game. Your Valofy inventory stays unchanged.",
    "Messer-Test": "Knife test",
    "Messer-Tester": "Knife tester",
    "Messer-Weiche": "Knife switch",
    "Messersound-Lautstärke": "Knife sound volume",
    "Mit Render-Auflösung skalieren (wie Valorant)": "Scale with render resolution (like Valorant)",
    "Mittelpunkt-Deckkraft": "Center dot opacity",
    "Mittelpunkt-Dicke": "Center dot thickness",
    "Nacht": "Night",
    "Nebel": "Fog",
    "Neu": "New",
    "Neu laden": "Reload",
    "Neue Fassung": "New version",
    "Neues Messer beim Laden jeder Runde": "New knife every time a round loads",
    "Neues Profil (Valorant-Standard)": "New profile (Valorant default)",
    "Noch keine Favoriten": "No favorites yet",
    "Noch keine Fehler gemeldet.": "No errors reported yet.",
    "Nur der Himmel, die Karte bleibt gleich hell.": "Only the sky, the map keeps its brightness.",
    "Nur für den Code (Valofy hat keinen Zuschauermodus).": "Only for the code (Valofy has no spectator mode).",
    "Nächstes Messer (→)": "Next knife (→)",
    "Nächstes offenes": "Next open",
    "Nächstes offenes Messer": "Next open knife",
    "Nächstes unbewertetes (N)": "Next unrated (N)",
    "Nächstes ▶": "Next ▶",
    "Oben, Horizont und Boden.": "Top, horizon and ground.",
    "Ohne Anhänger": "No charm",
    "Ordner öffnen": "Open folder",
    "Passt jetzt (Meldung löschen)": "Fixed now (delete report)",
    "Primär": "Primary",
    "Primäres Crosshair für ADS verwenden": "Use primary crosshair for ADS",
    "Primäres Crosshair kopieren": "Copy primary crosshair",
    "Scharfschütze": "Sniper",
    "Scharfschützen-Mittelpunkt": "Sniper center dot",
    "Schießen": "Shooting",
    "Schlag": "Slash",
    "Schlag, schwerer Schlag und Treffer mit den Zeitpunkten aus den Valorant-Animationen.": "Slash, heavy slash and hit, timed like the Valorant animations.",
    "Schlag- & Treffer-Sounds": "Slash & hit sounds",
    "Schlag- und Treffer-Sounds": "Slash and hit sounds",
    "Schließen": "Close",
    "Schließen (Esc)": "Close (Esc)",
    "Schrift für Menüs, Shop und Einstellungen. „Valofy“ = unverändert.": "Font for menus, shop and settings. “Valofy” = unchanged.",
    "Schrift für Zahlen und Beschriftungen im Spiel.": "Font for in-game numbers and labels.",
    "Seite neu laden": "Reload page",
    "Sitzt falsch in der Hand": "Sits wrong in the hand",
    "Sound falsch / fehlt": "Sound wrong / missing",
    "Spiel und HUD in 16:9, wie gewohnt.": "Game and HUD in 16:9, as usual.",
    "Spritzer vor der Kamera (nur im Spiel sichtbar)": "Splatter on the camera (visible in game only)",
    "Standard": "Default",
    "Status der Erweiterungen": "Extension status",
    "Sterne": "Stars",
    "Stretch über deine Windows-Auflösung (z. B. 1440×1080 gestreckt). Bei 16:9-Auflösung ohne Wirkung.": "Stretch via your Windows resolution (e.g. 1440×1080 stretched). No effect at a 16:9 resolution.",
    "Stretched HUD: an": "Stretched HUD: on",
    "Stretched HUD: aus": "Stretched HUD: off",
    "Suchen": "Search",
    "Suchen…": "Search…",
    "Taste drücken…": "Press a key…",
    "Tastenkürzel": "Hotkeys",
    "Teil fehlt / unsichtbar": "Part missing / invisible",
    "Test-Werkzeuge für die App und deine Erweiterungen. Öffnen/Schließen mit F2.": "Test tools for the app and your extensions. Open/close with F2.",
    "Textur / Farbe falsch": "Texture / color wrong",
    "Treffer": "Hit",
    "Treffer-/Kill-Ereignisse (Blut)": "Hit/kill events (blood)",
    "Umrandungs-Deckkraft": "Outline opacity",
    "Umrandungs-Dicke": "Outline thickness",
    "Umschalt + Bild ↑ / ↓": "Shift + PgUp / PgDn",
    "Ungültiger Code. Ein Valorant-Code beginnt mit 0; und enthält z.B. P;…": "Invalid code. A Valorant code starts with 0; and contains e.g. P;…",
    "Unsichtbar / lädt nicht": "Invisible / does not load",
    "Valofy hat keine Scharfschützengewehre mit Zielfernrohr: diese Werte werden gespeichert und im Code mitgegeben, im Spiel aber nicht angezeigt.": "Valofy has no scoped sniper rifles: these values are saved and included in the code, but not shown in game.",
    "Valofy-Messer aktiv. Bild↓ startet beim ersten Messer.": "Valofy knife active. PgDn starts at the first knife.",
    "Valofy-Standard": "Valofy default",
    "Valofys eigenes Messer": "Valofy's own knife",
    "Valorant Standard": "Valorant default",
    "Valorant zeichnet das Crosshair in Spielpixeln: bei niedrigerer Auflösung (Valofy „Auflösung“, z.B. 720p) wird es größer. Aus = immer echte Bildschirmpixel.": "Valorant draws the crosshair in game pixels: at a lower resolution (Valofy “Resolution”, e.g. 720p) it gets bigger. Off = always real screen pixels.",
    "Valorant-Code einfügen, z.B. 0;P;c;5;h;0;0l;4;0o;2;0a;1;0f;0;1b;0": "Paste a Valorant code, e.g. 0;P;c;5;h;0;0l;4;0o;2;0a;1;0f;0;1b;0",
    "Valorant-Crosshair im Spiel verwenden": "Use the Valorant crosshair in game",
    "Valorant-HUD im Spiel": "Valorant HUD in game",
    "Verlauf, Sonne und Sterne statt der flachen Kartenfarbe. Der Nebel passt sich an.": "Gradient, sun and stars instead of the flat map color. The fog adapts.",
    "Versionen und Pfade": "Versions and paths",
    "Vorführen": "Preview",
    "Voriges Messer (←)": "Previous knife (←)",
    "Waffen-FOV zurücksetzen": "Reset weapon FOV",
    "Was ist falsch?": "What is wrong?",
    "Was stimmt nicht? (mehrere möglich)": "What is wrong? (multiple allowed)",
    "Weiß": "White",
    "Weniger": "Less",
    "Weniger Nebel = weitere Sicht über die Karte.": "Less fog = see further across the map.",
    "Wie dunkel die Flächen hinter Leben, Munition und Killfeed sind.": "How dark the panels behind health, ammo and killfeed are.",
    "Wie in Valorant: alle Einstellungen, Profile und Valorant-Codes. Änderungen gelten sofort. Öffnen/Schließen mit F3.": "Like in Valorant: all settings, profiles and Valorant codes. Changes apply immediately. Open/close with F3.",
    "Windows-Auflösung": "Windows resolution",
    "Wähle ein Messer und klicke rechts auf „Favorit“.": "Pick a knife and click “Favorite” on the right.",
    "Zahlen, Rahmen und Balken im HUD.": "Numbers, frames and bars in the HUD.",
    "Ziehen": "Draw",
    "Ziehen (Equip)": "Draw (equip)",
    "Ziehen (Pullout)": "Draw (pullout)",
    "Zielen & Crosshair": "Aim & crosshair",
    "Zielen (ADS)": "Aim (ADS)",
    "Zielen auf eigene Taste. Mit einer anderen Taste zielt Rechtsklick nicht mehr.": "Aim on a custom key. With another key, right click no longer aims.",
    "Zufall": "Random",
    "Zufällig": "Random",
    "Zufälliges Messer aus der aktuellen Liste": "Random knife from the current list",
    "Zuletzt ausgerüstete Messer erscheinen hier.": "Recently equipped knives show up here.",
    "Zurücksetzen": "Reset",
    "Zurücksetzen gilt nach Neuladen (F5). Valofys eigene Einstellungen und dein Konto bleiben unberührt.": "Reset applies after reloading (F5). Valofy's own settings and your account stay untouched.",
    "Zusätzlich zu Valofys Waffen-Lautstärke.": "On top of Valofy's weapon volume.",
    "aktiv. Starte mit dem ersten Messer oder dem nächsten offenen.": "active. Start with the first knife or the next open one.",
    "aus (Sparmodus/VSync)": "off (power saving/VSync)",
    "z.B. Beim Ziehen kommen beide Klingen von unten hoch, in Valorant werden sie von hinten über die Schulter gezogen und gedreht.": "e.g. when drawing, both blades come up from below; in Valorant they are pulled from behind over the shoulder and spun.",
    "· Fassung:": "· Version:",
    "· noch offen": "· still open",
    "Ändern": "Change",
    "Äußere Linien": "Outer lines",
    "Äußere Linien anzeigen": "Show outer lines",
    "Öffnen / schließen": "Open / close",
    "‹ Zurück": "‹ Back",
    "✗ Fehler": "✗ Error",
    "& weiter": "& continue",
    "Falsche Position / falsche Hand": "Wrong position / wrong hand",
    "Gespeichert: knife-review.json / .md": "Saved: knife-review.json / .md",
    "Idle / Wackeln": "Idle / wobble",
    "Leuchten / Effekte fehlen": "Glow / effects missing",
    "Sparmodus / ohne Limit": "Power saving / unlimited",
    "Strg + F10": "Ctrl + F10",
    "Strg + F6": "Ctrl + F6",
    "Strg+Enter": "Ctrl+Enter",
    "Teil zu viel / schwebt": "Extra part / floating",
    "Teile fehlen / zu viel": "Parts missing / too many",
    "Variante ·": "Variant ·",
    "Wann tritt es auf?": "When does it happen?",
    "Weiter ›": "Next ›",
    "Wie schlimm?": "How bad?",
    "Wirklich?": "Really?",
    "× Filter": "× Filter",
    "◀ Vorheriges": "◀ Previous",
    "♪ Sound": "♪ Sound",
    "⚑ gemeldet": "⚑ reported",
    "✓ Passt": "✓ OK",
    "Alt links": "Left Alt",
    "Code importieren": "Import code",
    "Code kopiert.": "Code copied.",
    "Crosshair beobachteter Spieler anzeigen": "Show spectated player's crosshair",
    "Danach weiter": "Then continue",
    "Eigene Farben": "Custom colors",
    "Eigene Kills": "Own kills",
    "Erweiterte Optionen verwenden": "Use advanced options",
    "Importiert als neues Profil.": "Imported as a new profile.",
    "Inspect spammbar": "Spammable inspect",
    "Jetzt speichern": "Save now",
    "Kein Buddy": "No buddy",
    "Keine Meldungen": "No reports",
    "Maus 4": "Mouse 4",
    "Maus 5": "Mouse 5",
    "Mittelpunkt anzeigen": "Show center dot",
    "Mittlere Maustaste": "Middle mouse button",
    "Modus wechseln": "Switch mode",
    "Noch nichts benutzt": "Nothing used yet",
    "Nur FPS": "FPS only",
    "Nur HUD": "HUD only",
    "Oben links": "Top left",
    "Oben rechts": "Top right",
    "Rahmen deiner Kills im Killfeed.": "Frame of your kills in the killfeed.",
    "Rechte Maustaste": "Right mouse button",
    "Shift links": "Left Shift",
    "Shift rechts": "Right Shift",
    "Strg links": "Left Ctrl",
    "Unten links": "Bottom left",
    "Unten rechts": "Bottom right",
    "Valofys HUD im Valorant-Look": "Valofy's HUD in the Valorant look",
    "Wenig Leben, leeres Magazin, eigener Tod im Killfeed.": "Low health, empty magazine, own death in the killfeed.",
    "Wie F5": "Like F5",
    "Abbrechen": "Cancel",
    "Aktuell": "Current",
    "Akzentfarbe": "Accent color",
    "Allgemein": "General",
    "Anderes": "Other",
    "Angriff": "Attack",
    "Animiert": "Animated",
    "Auswertung": "Analysis",
    "Basis": "Base",
    "Bewegen": "Moving",
    "Bewegungsfehler": "Movement error",
    "Bewegungsfehler-Multiplikator": "Movement error multiplier",
    "Blut-Effekte": "Blood effects",
    "Blut-Test": "Blood test",
    "Boden": "Ground",
    "Deutlich": "Clear",
    "Duplizieren": "Duplicate",
    "Durchschalten": "Cycle",
    "Eigene": "Custom",
    "Einfg": "Ins",
    "Ende": "End",
    "Entwicklertools": "Developer tools",
    "Erweiterungen": "Extensions",
    "Favorit": "Favorite",
    "Fest": "Fixed",
    "Feststell": "Caps Lock",
    "Feuerfehler": "Firing error",
    "Feuerfehler-Multiplikator": "Firing error multiplier",
    "Gelb": "Yellow",
    "Gemeldet": "Reported",
    "Hintergrund": "Background",
    "Horizont": "Horizon",
    "Immer": "Always",
    "Importieren": "Import",
    "Inspizieren": "Inspect",
    "Kaputt": "Broken",
    "Kopfschuss-Kill": "Headshot kill",
    "Leertaste": "Space",
    "Leicht": "Light",
    "Leistung": "Performance",
    "Liste": "List",
    "Melden": "Report",
    "Mittelpunkt": "Center dot",
    "Nur:": "Only:",
    "Oben": "Top",
    "Offen": "Open",
    "Passt": "OK",
    "Pos1": "Home",
    "Profil": "Profile",
    "Protokolle": "Logs",
    "Rechtsklick": "Right click",
    "Rot": "Red",
    "Schalter": "Switches",
    "Schwer": "Heavy",
    "Sonnenuntergang": "Sunset",
    "Sonstiges": "Other",
    "Starr": "Rigid",
    "Stillhalten": "Standing still",
    "Stretch-Modus": "Stretch mode",
    "Technik": "Technical",
    "Textfarbe": "Text color",
    "Umfang": "Scope",
    "Umrandungen": "Outlines",
    "Umschalt": "Shift",
    "Valofy-Auswahl": "Valofy selection",
    "Variante": "Variant",
    "Varianten": "Variants",
    "Vollbild": "Fullscreen",
    "Waffen-FOV": "Weapon FOV",
    "Wechseln": "Switch",
    "Weltraum": "Space",
    "Werkzeuge": "Tools",
    "Zuletzt": "Recent",
    "Valorant-Rot": "Valorant red",
    "Valorant-Messersounds": "Valorant knife sounds",
    "Inspect-Sound": "Inspect sound",
    "Schwer.": "Heavy.",
    "Sprache": "Language",
    "Sprache der Valofy-Desktop-Menüs (Valofys eigene Texte stellst du in Valofy ein).": "Language of the Valofy Desktop menus (Valofy's own texts are set in Valofy).",
    "Sprache der Valofy-Desktop-Menüs.": "Language of the Valofy Desktop menus.",
    "Himmel: three-Klassen fehlen": "Sky: three classes missing",
    "Einstellungen · F10": "Settings · F10",
    "Optionen im Spiel": "In-game options",
    "FPS-Anzeige": "FPS display",
    "HUD, Fadenkreuz, Messer, Buddies, Sprache · F10": "HUD, crosshair, knife, buddies, language · F10",
    "ADS-Taste": "ADS key",
    "Killbanner": "Kill banner",
    "Valorant-Killbanner aus deinem Export (nur mit Valorant-HUD). Automatisch = Banner des Skins, mit dem du den Kill machst, sonst die Auswahl unten.": "Valorant kill banners from your export (Valorant HUD only). Automatic = banner of the skin you get the kill with, otherwise the selection below.",
    "Automatisch": "Automatic",
    "Banner-Auswahl": "Banner selection",
    "Bei „Automatisch“ für Waffen ohne passenden Skin.": "With “Automatic”, used for weapons without a matching skin.",
    "Eigenes Design": "Own design",
    "Testen": "Test",
    "Blut & Einschläge": "Blood & impacts",
    "Valorant-Treffereffekte aus deinem Export (Körper, Kopf, Beine und Kills). Aus = Valofys eigener Treffer-Ring.": "Valorant hit effects from your export (body, head, legs and kills). Off = Valofy's own hit ring.",
    "Nur im Spiel": "In game only",
    "Für eine gestreckte Windows-Auflösung (z. B. 1280×960): Die Spielwelt bleibt unverzerrt 16:9, HUD, Crosshair und Menüs liegen in der Windows-Auflösung und werden vom Monitor gestreckt. Bei 16:9-Auflösung ohne Wirkung.": "For a stretched Windows resolution (e.g. 1280×960): the game world stays undistorted 16:9, HUD, crosshair and menus use the Windows resolution and get stretched by the monitor. No effect at a 16:9 resolution.",
    "Eigener lokaler Modus: große Karte, Bots, sofortiger Respawn. Zählt nicht für Valofy.": "Own local mode: big map, bots, instant respawn. Does not count for Valofy.",
    "Jeder gegen jeden mit der Vandal und deinem zuletzt in Valofy benutzten Skin. Erster mit dem Kill-Ziel oder die meisten Kills nach Ablauf der Zeit gewinnt.": "Free-for-all with the Vandal and the skin you last used in Valofy. First to the kill target, or most kills when time runs out, wins.",
    "Spielen": "Play",
    "Lädt …": "Loading …",
    "Fehler – nochmal": "Error – retry",
    "Anzahl und Stärke der Bots.": "Number and strength of the bots.",
    "Bot-Anzahl": "Bot count",
    "Bot-Stärke": "Bot strength",
    "Mittel": "Medium",
    "Profi": "Pro",
    "DM-Münzen": "DM coins",
    "Eigene Münzen nur für den Deathmatch-Modus (5 pro Kill, 2 extra pro Headshot, Bonus für Platz 1–3). Keine Valofy-Coins.": "Separate coins for Deathmatch only (5 per kill, 2 extra per headshot, bonus for places 1–3). Not Valofy coins.",
    "Einfach": "Easy",
    "Hart": "Hard",
    "Spielsprache": "In-game language",
    "Nur im Spiel (Skirmish 2.0): Valofys Texte und das eigene HUD in dieser Sprache. Menüs bleiben, wie sie sind.": "Language for Skirmish 2.0 and its custom HUD.",
    "Blut: Größe": "Impact size",
    "Größe des ganzen Effekts (Spritzer, Nebel, Flugweite).": "Scale the spray, mist and travel distance.",
    "Blut: Menge": "Particle density",
    "Wie viele Tropfen und Spritzer pro Treffer. Weniger = mehr FPS.": "Lower density draws fewer particles per hit.",
    "Blut: Deckkraft": "Impact opacity",
    "Wie kräftig das Blut zu sehen ist.": "Set the visibility of the impact effect.",
    "Blut: Dauer": "Effect duration",
    "Wie lange Spritzer und Nebel sichtbar bleiben.": "Set how long spray and mist stay visible.",
    "Blut: Farbe": "Impact color",
    "Rot ist wie in Valorant. Andere Farben färben den ganzen Effekt um.": "Choose the tint for the entire effect.",
    "Blut: bei welchen Treffern": "Show impacts on",
    "Alle Treffer, nur tödliche Treffer oder nur Kopftreffer. Sonst Valofys Treffer-Ring.": "Choose which hits trigger the custom effect.",
    "Blut: gleichzeitige Effekte": "Effect limit",
    "Höchstzahl laufender Effekte. Weniger = mehr FPS bei Dauerfeuer.": "Limit simultaneous effects during sustained fire.",
    "Eigenes HUD (Skirmish 2.0)": "Custom Skirmish HUD",
    "Ersetzt Valofys HUD komplett: Level & Zeit, Leben & Schild, Munition, Killfeed, Statistik, Treffer-Richtung, Warnrand, Countdown und Level-Banner. Jedes Teil lässt sich verschieben, vergrößern, abdunkeln und ausblenden.": "Move, resize or hide the HUD elements for health, ammo, match statistics and combat feedback.",
    "Mit Skirmish-Menü verbinden": "Sync HUD accent",
    "Akzentfarbe = Valofys HUD-Farbe im Pausemenü (Esc → Optionen → HUD). Änderst du sie dort, ändert sie sich hier mit und umgekehrt.": "Share the accent color with the Skirmish pause menu.",
    "Flächenfarbe": "Panel color",
    "Farbe der Flächen hinter Leben, Munition, Killfeed und Level.": "Background color for health, ammo, the kill feed and level.",
    "Zahlen-Stärke": "Number weight",
    "Wie fett Leben, Munition, Zeit und Countdown geschrieben sind.": "Font weight for health, ammo, timers and countdowns.",
    "Textschatten": "Text shadow",
    "Schatten unter Zahlen und Texten im HUD. Mehr = besser lesbar auf hellem Grund.": "Increase the shadow for readability against bright backgrounds.",
    "HUD-Schrift": "HUD font",
    "Menü: Akzentfarbe": "Menu accent",
    "Buttons, Schalter und Markierungen in allen Menüs. Erstes Feld = Valofy-Grün.": "Color for buttons, switches and selections.",
    "Menü: Textfarbe": "Menu text",
    "Schrift in allen Menüs (graue Texte passen sich an).": "Text color for menus.",
    "Menü: Hintergrund": "Menu background",
    "Färbt die dunklen Flächen der Menüs leicht ein.": "Tint the dark menu panels.",
    "Menü: Ecken": "Corner style",
    "Rundung von Karten, Buttons und Feldern in der App.": "Choose the shape of buttons, cards and fields.",
    "Render-Auflösung": "Render resolution",
    "Kleiner = deutlich mehr FPS, Bild wird weicher. Unter 720p schaltet Valofy Desktop frei.": "Lower resolutions trade sharpness for frame rate.",
    "Grafikqualität": "Graphics quality",
    "Valofys Qualitätsstufe für Karte und Licht.": "Map and lighting detail.",
    "Bot-Detail": "Bot detail",
    "Modell-Detail der Gegner. Einfach spart am meisten bei vielen Bots.": "Use simpler models to reduce rendering work in crowded fights.",
    "Kleine Deko ausblenden": "Hide small props",
    "Kleinteile auf der Karte weglassen (Valofy-Option, sonst versteckt).": "Hide decorative map objects.",
    "Schatten aus": "Disable shadows",
    "Schattenberechnung abschalten.": "Skip shadow rendering.",
    "Arena-Look (wie Skirmish 2.0)": "Arena style",
    "Entfernt alle Texturen, Aufkleber, Gras, Pflanzen und Laub der Corner-/Deathmatch-Karte und zeichnet sie flach schattiert wie die Skirmish-2.0-Arena: Wände einfarbig, Böden dunkler. Deutlich weniger Grafikarbeit. Farben kommen aus deinem letzten Skirmish-2.0-Spiel. Gilt ab dem nächsten Laden einer Karte.": "Use flat materials and remove foliage and decals from Corner maps. Takes effect on the next map load.",
    "Kantenglättung aus (MSAA)": "Disable MSAA",
    "Spart viel Grafikkarten-Zeit auf großen Karten. Kanten werden etwas kantiger. Gilt ab dem nächsten Laden einer Karte.": "Reduce GPU work at the cost of rougher edges. Applies on the next map load.",
    "Karte bündeln": "Batch map geometry",
    "Fasst die Kartenteile beim Laden zusammen: viel weniger Draw-Calls, gleiches Aussehen (Corner/Deathmatch). Bei Grafikfehlern ausschalten.": "Combine static geometry to reduce draw calls. Disable if you see rendering artifacts.",
    "Ragdolls aus": "Hide settled bodies",
    "Gegner fallen normal um, verschwinden aber, sobald sie am Boden liegen (Skirmish 2.0 und Corner). Spart das Zeichnen liegender Körper.": "Hide fallen enemies after the death animation. Deathmatch hides eliminated enemies immediately.",
    "FPS-Limit": "Frame rate limit",
    "Aus = so viele Bilder wie möglich.": "Select Off for an uncapped frame rate.",
    "Wie Menü": "Match menu language",
    "Bildformat": "Aspect ratio",
    "Bearbeiten": "Edit",
    "Nur Kills": "Kills only",
    "Nur Kopf": "Headshots only",
    "LEBEN": "HEALTH",
    "MUNITION": "AMMO",
    "Halbfett": "Semibold",
    "Fett": "Bold",
    "Schwarz": "Black",
    "Eckig": "Square",
    "Leicht rund": "Slightly rounded",
    "Rund": "Round",
    "Maximale FPS": "Max FPS",
    "Nativ": "Native",
    "Niedrig": "Low",
    "Hoch": "High",
    "Mono (Konsole)": "Mono (console)",
    "Gilt in Skirmish 2.0 und auf den Valorant-Karten und wirkt sofort": "Applies immediately in Skirmish 2.0 and on Valorant maps.",
    "Mehr FPS in Skirmish 2.0 und Corner. Auflösung und Qualität wirken ab der nächsten Runde.": "Resolution and graphics quality apply from the next round.",
    "Deutsch": "German"
  },
  "patterns": [
    [
      "^Original-Sounds des gewählten Messers \\((\\d+) Messer\\) aus deiner Valorant-Installation\\. Aus = Valofys Standard-Sounds\\.$",
      "Original sounds of the selected knife ($1 knives) from your Valorant install. Off = Valofy's default sounds."
    ],
    [
      "^Standard \\((.+)°\\)$",
      "Default ($1°)"
    ],
    [
      "^Nichts passt zu „(.*)“\\.$",
      "Nothing matches “$1”."
    ],
    [
      "^an – (\\d+) Durchläufe, (\\d+) GPU-Bilder$",
      "on – $1 passes, $2 GPU frames"
    ],
    [
      "^(\\d+) / (\\d+) Messer geprüft · (\\d+) mit Fehlern$",
      "$1 / $2 knives reviewed · $3 with errors"
    ],
    [
      "^(\\d+) / (\\d+) Messer geprüft$",
      "$1 / $2 knives reviewed"
    ],
    [
      "^(\\d+) Fassungen · (\\d+) Messer$",
      "$1 versions · $2 knives"
    ],
    [
      "^(\\d+) Messer · (\\d+) Varianten$",
      "$1 knives · $2 variants"
    ],
    [
      "^(\\d+) Messer$",
      "$1 knives"
    ],
    [
      "^(\\d+) passt · (\\d+) Fehler · (\\d+) offen$",
      "$1 OK · $2 errors · $3 open"
    ],
    [
      "^· (\\d+) mit Fehlern$",
      "· $1 with errors"
    ],
    [
      "^Fassung: (.+)$",
      "Version: $1"
    ],
    [
      "^Stufe (\\d+)$",
      "Level $1"
    ],
    [
      "^Variante (.+)$",
      "Variant $1"
    ],
    [
      "^Gespeichert: (.+)$",
      "Saved: $1"
    ],
    [
      "^Waffen-FOV: (\\d+)° \\(Valofy-Standard\\)$",
      "Weapon FOV: $1° (Valofy default)"
    ],
    [
      "^Waffen-FOV: (\\d+)°$",
      "Weapon FOV: $1°"
    ]
  ],
  "words": {
    "Messer": "knives",
    "geprüft": "reviewed",
    "mit Fehlern": "with errors",
    "Fehler": "errors",
    "offen": "open",
    "passt": "OK",
    "Fassung": "version",
    "Fassungen": "versions",
    "Varianten": "variants",
    "Variante": "variant",
    "Stufe": "level",
    "gemeldet": "reported",
    "Zufall": "random",
    "Aus": "Off",
    "An": "On",
    "an": "on",
    "aus": "off"
  }
}
);
vdTheme();
crosshairFix();
valorantCrosshair();
fpsOverlay(false);
function handle(command) {
  if (command === 'crosshair') window.__valofyCrosshair.toggle();
  if (command === 'fps') window.__valofyFps.toggle();
  return { fps: window.__valofyFps.get().on };
}
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id === chrome.runtime.id) reply(handle(message.command));
});
window.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const command = {F3: 'crosshair', F9: 'fps'}[event.key];
  if (!command) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (!event.repeat) handle(command);
}, true);
})();
