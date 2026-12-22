'use strict';
/* Colour: the interface. Plain script, no libraries. Everything stays in the browser.
   Shade maths, names and trade vocabulary come from window.Colour; the picture comes from window.Hair. */
(function () {
  var C = window.Colour, R = C.RANGES, T = C.tables;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var clamp = function (x, a, b) { return Math.min(b, Math.max(a, x)); };
  var r2 = function (x) { return Math.round(x * 100) / 100; };
  var cap1 = function (s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; };
  var stop = function (t) { return String(t || '').replace(/[.\s]+$/, '') + '.'; };
  function lin(c) { return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function lum(c) { return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]); }
  // true when black text has the higher WCAG contrast on this colour
  function dark(rgb) { var L = lum(rgb); return (L + 0.05) / 0.05 >= 1.05 / (L + 0.05); }
  var later = (function () { var q = new Set(), on = false; return function (f) { q.add(f); if (on) return; on = true; var go = function () { if (!on) return; on = false; var a = Array.from(q); q.clear(); a.forEach(function (g) { g(); }); }; requestAnimationFrame(go); setTimeout(go, 60); }; })();
  function h(tag, a) {
    var e = document.createElement(tag);
    if (a) for (var k in a) { var v = a[k]; if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); }
    for (var i = 2; i < arguments.length; i++) { var c = arguments[i]; if (c == null || c === false) continue; if (Array.isArray(c)) c.forEach(function (x) { if (x != null && x !== false) e.append(x.nodeType ? x : document.createTextNode(x)); }); else e.append(c.nodeType ? c : document.createTextNode(c)); }
    return e;
  }

  /* ---------- state, and the link that reopens a look ---------- */
  var SKINS = ['#f1d2bd', '#e3b999', '#c99774', '#a2704d', '#7a4d33', '#523322'].map(function (x) { return C.convert.hexToRgb(x); });
  var PLACES = T.placements.map(function (p) { return p.id; });
  var LIGHTS = [['daylight', 'Daylight', 'd'], ['sun', 'Sun', 'u'], ['shade', 'Shade', 's'], ['evening', 'Evening', 'e']];
  var STYLES = [['swept', 'Swept over, tucked one side', 's'], ['centre', 'Centre parting', 'c'], ['long', 'Longer bob', 'l']];
  /* The outfits tab needs window.Looks. Without it the tab is left out and the rest works. */
  var LK = null, FULL = [], FULLIDX = Object.create(null), MKIDS = [];
  var OCCS = [['', 'All', ''], ['everyday', 'Everyday', 'e'], ['dressed', 'Dressed up', 'd']], CUTS = [['', 'All', ''], ['femme', 'Femme', 'f'], ['neutral', 'Gender neutral', 'n']], FAMS = [['', 'All', ''], ['black', 'Black', 'b'], ['cool', 'Cool', 'c'], ['neutral', 'Neutral', 'n'], ['warm', 'Warm', 'w']];
  var listCache = Object.create(null);
  try {
    var X = window.Looks;
    if (X && typeof X.list === 'function' && typeof X.draw === 'function' && Array.isArray(X.makeup) && X.makeup.length && Array.isArray(X.outfits)) {
      var all0 = X.list({ occasion: '', cut: '', family: '' });
      if (Array.isArray(all0) && all0.length && all0.every(function (e) { return e && typeof e.id === 'string' && /^[\w.\-]{1,60}$/.test(e.id); })) { LK = X; FULL = all0; FULL.forEach(function (e, i) { FULLIDX[e.id] = i; }); MKIDS = X.makeup.map(function (m) { return String(m.id); }).filter(function (id) { return /^[\w\-]{1,40}$/.test(id); }); if (!MKIDS.length) LK = null; }
    }
  } catch (e) { LK = null; }
  function lookList(f) {
    var k = f.occ + '|' + f.cut + '|' + f.fam, c = listCache[k];
    if (!c) { var a = []; try { a = LK.list({ occasion: f.occ, cut: f.cut, family: f.fam }) || []; } catch (e) { a = []; } c = listCache[k] = { a: a, ix: Object.create(null) }; a.forEach(function (x, i) { c.ix[x.id] = i; }); }
    return c;
  }
  function nearestLook(id, ls) {
    var at = FULLIDX[id]; if (at === undefined) return ls.a[0].id;
    var best = ls.a[0].id, bd = Infinity; ls.a.forEach(function (x) { var d = Math.abs(FULLIDX[x.id] - at); if (d < bd) { bd = d; best = x.id; } }); return best;
  }
  var TABS = ['hair', 'hl'].concat(LK ? ['outfits'] : [], ['say']), TABKEY = { hair: 'h', hl: 'l', outfits: 'o', say: 's' };
  var HT = T.highlightTones, stopT = function (id, fb) { var f = HT.filter(function (x) { return x.id === id; })[0]; return f ? f.t : fb; };
  var T_GOLD = stopT('gold', HT[0].t), T_COPPER = stopT('copper', HT[Math.floor(HT.length / 2)].t), T_MID = T_COPPER;
  var DEF = { base: { d: 4, t: 1 }, hl: { d: 7, t: T_MID, i: 0.5 }, skin: 2, coloured: '', place: 'chunky', amount: 0.45, style: 'swept', view: 'front', light: 'daylight', tab: 'hair', look: '', makeup: '', crop: 'full', occ: '', cut: '', fam: '' };
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function num(s, lo, hi) { if (typeof s !== 'string' || !/^-?\d{1,3}(\.\d{1,4})?$/.test(s)) return null; var n = +s; return isFinite(n) ? clamp(n, lo, hi) : null; }
  function parse(hash) { var S = parse0(hash); fixOutfits(S); return S; }
  function parse0(hash) {
    var S = copy(DEF);
    if (typeof hash !== 'string' || hash.length > 600) return S;
    try { hash = decodeURIComponent(hash); } catch (e) { return S; }
    if (hash.length > 420) return S;
    hash.replace(/^#/, '').split('&').forEach(function (part) {
      var i = part.indexOf('='); if (i < 1) return;
      var k = part.slice(0, i), v = part.slice(i + 1), p = v.split(',');
      if (k === 'b' && p.length === 2) { var d = num(p[0], R.base.depth[0], R.base.depth[1]), t = num(p[1], R.base.tone[0], R.base.tone[1]); if (d !== null && t !== null) S.base = { d: r2(d), t: r2(t) }; }
      else if (k === 'h' && p.length === 3) { var d2 = num(p[0], R.highlight.depth[0], R.highlight.depth[1]), t2 = num(p[1], R.highlight.tone[0], R.highlight.tone[1]), i2 = num(p[2], 0, 1); if (d2 !== null && t2 !== null && i2 !== null) S.hl = { d: r2(d2), t: r2(t2), i: r2(i2) }; }
      else if (k === 'p') { if (PLACES.indexOf(v) >= 0) S.place = v; }
      else if (k === 'a') { var a = num(v, 0.05, 1); if (a !== null) S.amount = r2(a); }
      else if (k === 'v') { if (v === 'f') S.view = 'front'; else if (v === 'b') S.view = 'back'; }
      else if (k === 'l') { LIGHTS.forEach(function (L) { if (L[2] === v) S.light = L[0]; }); }
      else if (k === 'y') { STYLES.forEach(function (L) { if (L[2] === v) S.style = L[0]; }); }
      else if (k === 'c') { if (v === 'n') S.coloured = 'no'; else if (v === 'y') S.coloured = 'yes'; else if (v === 'u') S.coloured = 'unsure'; }
      else if (k === 'k') { if (/^[0-5]$/.test(v)) S.skin = +v; }
      else if (k === 't') { TABS.forEach(function (x) { if (TABKEY[x] === v) S.tab = x; }); }
      else if (LK) {
        if (k === 'f') { if (FULLIDX[v] !== undefined) S.look = v; }
        else if (k === 'm') { if (MKIDS.indexOf(v) >= 0) S.makeup = v; }
        else if (k === 'x') { if (v === 'f') S.crop = 'face'; else if (v === 'u') S.crop = 'full'; }
        else if (k === 'q') { OCCS.forEach(function (L) { if (L[2] && L[2] === v) S.occ = L[0]; }); }
        else if (k === 'u') { CUTS.forEach(function (L) { if (L[2] && L[2] === v) S.cut = L[0]; }); }
        else if (k === 'r') { FAMS.forEach(function (L) { if (L[2] && L[2] === v) S.fam = L[0]; }); }
      }
    });
    return S;
  }
  function fixOutfits(S) {
    if (!LK) return;
    var ls = lookList(S); if (!ls.a.length) { S.occ = S.cut = S.fam = ''; ls = lookList(S); }
    if (!S.look || ls.ix[S.look] === undefined) S.look = S.look ? nearestLook(S.look, ls) : ls.a[0].id;
    if (MKIDS.indexOf(S.makeup) < 0) S.makeup = MKIDS[0];
  }
  var short1 = function (list, v) { var f = list.filter(function (L) { return L[0] === v; })[0]; return f ? f[2] : ''; };
  function ser(S, bare) {
    return 'b=' + S.base.d + ',' + S.base.t + '&h=' + S.hl.d + ',' + S.hl.t + ',' + S.hl.i + '&p=' + S.place + '&a=' + S.amount + '&v=' + (S.view === 'back' ? 'b' : 'f') +
      '&l=' + LIGHTS.filter(function (L) { return L[0] === S.light; })[0][2] + '&y=' + STYLES.filter(function (L) { return L[0] === S.style; })[0][2] + (S.coloured ? '&c=' + S.coloured.charAt(0) : '') + '&k=' + S.skin + '&t=' + TABKEY[S.tab] +
      (LK && !bare ? '&f=' + S.look + (S.makeup !== MKIDS[0] ? '&m=' + S.makeup : '') + (S.crop === 'face' ? '&x=f' : '') + (S.occ ? '&q=' + short1(OCCS, S.occ) : '') + (S.cut ? '&u=' + short1(CUTS, S.cut) : '') + (S.fam ? '&r=' + short1(FAMS, S.fam) : '') : '');
  }
  var S = parse(location.hash);
  var B = function () { return C.base(S.base.d, S.base.t); };
  var H = function (x) { x = x || S.hl; return C.highlight(x.d, x.t, x.i); };

  /* ---------- the picture ---------- */
  var hair = null;
  try { hair = window.Hair.create($('#hair')); } catch (e) { hair = null; }
  var sideHair = { A: null, B: null };
  function hairOpts(h2, extra) { var o = { base: B().rgb, highlight: h2.rgb, skin: SKINS[S.skin], placement: S.place, amount: S.amount, view: S.view, light: S.light, style: S.style }; return o; }
  
  /* ---------- pads ---------- */
  function Pad(el, o) {
    var cv = $('canvas', el), mk = $('.marker', el), lp = $('.loupe', el), off = document.createElement('canvas'), active = false, dirty = true, W = 0, Ht = 0;
    var COLS = 56, ROWS = 42; off.width = COLS; off.height = ROWS;
    var M = 14, D = function () { return o.dom ? o.dom() : { x: o.x, y: o.y }; };
    function toPx(x, y) { var d = D(); return [M + (x - d.x[0]) / (d.x[1] - d.x[0]) * (W - 2 * M), M + (d.y[1] - y) / (d.y[1] - d.y[0]) * (Ht - 2 * M)]; }
    function paint() {
      var r = el.getBoundingClientRect(); W = r.width; Ht = r.height; if (!W) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 2), pw = Math.round(W * dpr), ph = Math.round(Ht * dpr);
      if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
      var dm = D(), g = off.getContext('2d'), im = g.createImageData(COLS, ROWS), d = im.data;
      for (var j = 0; j < ROWS; j++) for (var i = 0; i < COLS; i++) {
        var x = dm.x[0] + i / (COLS - 1) * (dm.x[1] - dm.x[0]), y = dm.y[1] - j / (ROWS - 1) * (dm.y[1] - dm.y[0]), c = o.color(x, y), k = (j * COLS + i) * 4;
        d[k] = Math.round(c[0] * 255); d[k + 1] = Math.round(c[1] * 255); d[k + 2] = Math.round(c[2] * 255); d[k + 3] = 255;
      }
      g.putImageData(im, 0, 0);
      var x2 = cv.getContext('2d'); x2.imageSmoothingEnabled = true; x2.imageSmoothingQuality = 'high';
      var m = M * dpr, iw = pw - 2 * m, ih = ph - 2 * m, hw = iw / (COLS - 1) / 2, hh = ih / (ROWS - 1) / 2, rad = 6 * dpr;
      x2.clearRect(0, 0, pw, ph); x2.save(); x2.beginPath(); x2.moveTo(m + rad, m); x2.arcTo(m + iw, m, m + iw, m + ih, rad); x2.arcTo(m + iw, m + ih, m, m + ih, rad); x2.arcTo(m, m + ih, m, m, rad); x2.arcTo(m, m, m + iw, m, rad); x2.closePath(); x2.clip();
      x2.drawImage(off, m - hw, m - hh, iw + 2 * hw, ih + 2 * hh); x2.restore();
      // small dots mark the trade's own shades
      o.stopsX.forEach(function (sx) { o.stopsY.forEach(function (sy) { if (sx < dm.x[0] - 1e-6 || sx > dm.x[1] + 1e-6 || sy < dm.y[0] - 1e-6 || sy > dm.y[1] + 1e-6) return; var p = toPx(sx, sy); x2.beginPath(); x2.arc(p[0] * dpr, p[1] * dpr, 2.6 * dpr, 0, 7); x2.fillStyle = 'rgba(255,255,255,.7)'; x2.fill(); x2.lineWidth = dpr; x2.strokeStyle = 'rgba(0,0,0,.45)'; x2.stroke(); }); });
      dirty = false; if (o.ticks) o.ticks(W); place();
    }
    function place() {
      el.setAttribute('aria-valuetext', o.spoken());
      if (!W) return; var v = o.get(), p = toPx(v[0], v[1]);
      mk.style.transform = 'translate(' + p[0] + 'px,' + p[1] + 'px)';
      var info = o.loupe(); lp.textContent = info.text; lp.style.background = info.hex; lp.style.color = info.dark ? '#000' : '#fff';
      var lx = clamp(p[0] - 40, 0, W - 80), ly = p[1] - 112; if (ly < -60 && p[1] < 150) { ly = p[1] + 36; } else if (ly < -60) ly = -60;
      lp.style.transform = 'translate(' + lx + 'px,' + ly + 'px)';
    }
    function at(e) {
      var r = el.getBoundingClientRect(), fx = clamp((e.clientX - r.left - M) / (r.width - 2 * M), 0, 1), fy = clamp((e.clientY - r.top - M) / (r.height - 2 * M), 0, 1);
      var d = D(); o.set(r2(clamp(d.x[0] + fx * (d.x[1] - d.x[0]), o.x[0], o.x[1])), r2(clamp(d.y[1] - fy * (d.y[1] - d.y[0]), o.y[0], o.y[1])));
    }
    el.addEventListener('pointerdown', function (e) { if (e.button > 0) return; try { el.setPointerCapture(e.pointerId); } catch (x) { } active = true; el.classList.add('drag'); el.focus({ preventScroll: true }); at(e); e.preventDefault(); });
    el.addEventListener('pointermove', function (e) { if (active) { at(e); e.preventDefault(); } });
    var end = function () { var was = active; active = false; el.classList.remove('drag'); if (was && o.onend) o.onend(); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('lostpointercapture', end);
    el.addEventListener('keydown', function (e) {
      var v = o.get(), s = e.shiftKey ? 1 : e.altKey ? 0.05 : 0.25, x = v[0], y = v[1], k = e.key;
      if (k === 'ArrowLeft') x -= s; else if (k === 'ArrowRight') x += s; else if (k === 'ArrowUp') y += s; else if (k === 'ArrowDown') y -= s;
      else if (k === 'PageUp') y += 1; else if (k === 'PageDown') y -= 1; else if (k === 'Home') x = o.x[0]; else if (k === 'End') x = o.x[1]; else return;
      e.preventDefault(); o.set(r2(clamp(x, o.x[0], o.x[1])), r2(clamp(y, o.y[0], o.y[1]))); if (o.onend) o.onend();
    });
    new ResizeObserver(function () { paint(); }).observe(el);
    return { paint: paint, place: place, invalidate: function () { dirty = true; later(function () { if (dirty) paint(); }); } };
  }
  function ticksY(el, dom, list) {
    el.textContent = '';
    for (var v = Math.ceil(dom[0] - 1e-6); v <= dom[1] + 1e-6; v++) { var d = h('div', { class: 'tick' }, h('b', { text: String(v) })); d.style.top = 'calc(var(--m) + (100% - 2 * var(--m)) * ' + ((dom[1] - v) / (dom[1] - dom[0])) + ')'; el.append(d); }
  }
  function ticksX(el, dom, list, word, W) {
    el.textContent = '';
    var inside = list.filter(function (t) { return t.t >= dom[0] - 1e-6 && t.t <= dom[1] + 1e-6; }), full = (W - 28) / inside.length >= 62;
    inside.forEach(function (t, i) {
      var f = (t.t - dom[0]) / (dom[1] - dom[0]), d = h('div', { class: 'tick' }, h('b', { text: t.loreal ? '.' + t.loreal : '' }), full || i % 2 === 0 || inside.length < 5 ? word(t) : '');
      d.style.left = 'calc(var(--m) + (100% - 2 * var(--m)) * ' + f + ')'; el.append(d);
    });
  }

  var tablesDepth = T.depths;
    var intsIn = function (r) { var a = []; for (var v = Math.ceil(r[0]); v <= r[1]; v++) a.push(v); return a; };
  var win = function (c, lo, hi, half) { var a = c - half, b = c + half; if (a < lo) { b += lo - a; a = lo; } if (b > hi) { a -= b - hi; b = hi; } return [Math.max(a, lo), b]; };
  var zoom = false, zc = [0, 0];
  var hlDom = function () { return zoom ? { x: win(zc[0], R.highlight.tone[0], R.highlight.tone[1], 1), y: win(zc[1], R.highlight.depth[0], R.highlight.depth[1], 1) } : { x: R.highlight.tone, y: R.highlight.depth }; };
  /* In-between shades are the point, so a point between shades says so rather than naming one code. */
  function dname(d) { var q = T.depths[d - 1]; return q ? q.names.loreal : String(d); }
  function phr(v, a, nA, nB) {
    var f = v - a; if (Math.abs(f - 0.5) <= 0.17) return 'halfway between ' + nA + ' and ' + nB; return f < 0.5 ? 'nearer ' + nA + ' than ' + nB : 'nearer ' + nB + ' than ' + nA;
  }
  function exactOf(x) {
    var e = x.exact && x.exact.text ? String(x.exact.text) : 'depth ' + x.depth.toFixed(2) + ', tone ' + x.tone.toFixed(2);
    return cap1(e).replace(/[.\s]+$/, '') + (x.kind === 'highlight' ? ', strength ' + Math.round(x.intensity * 100) + ' of 100' : '');
  }
  function strengthOf(x) { return 'strength ' + Math.round(x.intensity * 100) + ' of 100' + (x.strengthText ? ', ' + x.strengthText : ''); }
  function reading(x) {
    var bt = x.between, ex = exactOf(x); if (!bt) return { head: x.code, words: x.name, lines: x.name.replace(', ', '\n').replace(/\n./, function (c) { return c.toUpperCase(); }), plain: x.name, small: ex, between: false };
    var list = x.kind === 'base' ? T.baseTones : HT, tn = function (t) { var q = list.filter(function (z) { return z.t === t; })[0]; return q ? q.label.replace(/ \(.*\)/, '') : ''; };
    var head = bt.codes.length > 1 ? bt.codes[0] + ' to ' + bt.codes[bt.codes.length - 1] : x.code, d0 = Math.floor(x.depth), t0 = Math.floor(x.tone);
    var dp = bt.depths.length > 1 ? phr(x.depth, d0, dname(d0), dname(d0 + 1)) : (x.depthName || dname(bt.depths[0]));
    var tp = bt.tones.length > 1 ? phr(x.tone, t0, tn(t0), tn(t0 + 1)) : x.toneName;
    return { head: head, words: cap1(dp) + ', ' + tp, lines: cap1(dp) + '\n' + cap1(tp), plain: dp + ', ' + tp, small: ex + (bt.codes.length > 2 ? '. In between ' + bt.codes.join(', ') : ''), between: true };
  }
  function spokenOf(x) { var q = reading(x); return q.words + ', ' + (q.between ? q.head : 'code ' + x.code); }
  $('#hAxis').textContent = 'Depth up and down, tone ' + HT[0].label + ' to ' + HT[HT.length - 1].label + ' across.';
  var padBase = Pad($('#padBase'), {
    x: R.base.tone, y: R.base.depth, stopsX: T.baseTones.map(function (t) { return t.t; }), stopsY: intsIn(R.base.depth), ticks: function (W) { ticksY($('#bY'), R.base.depth, tablesDepth); ticksX($('#bX'), R.base.tone, T.baseTones, function (t) { return t.label.replace(/ \(.*\)/, ''); }, W); },
    color: function (x, y) { return C.base(y, x).rgb; }, get: function () { return [S.base.t, S.base.d]; },
    set: function (x, y) { S.base = { d: y, t: x }; sync(); },
    loupe: function () { var b = B(); return { text: b.code, hex: b.hex, dark: dark(b.rgb) }; },
    spoken: function () { var b = B(); return 'Depth ' + S.base.d.toFixed(1) + ', ' + spokenOf(b); }
  });
  var padHl = Pad($('#padHl'), {
    x: R.highlight.tone, y: R.highlight.depth, stopsX: HT.map(function (t) { return t.t; }), stopsY: intsIn(R.highlight.depth), dom: hlDom, onend: function () { if (zoom) recenter(); },
    ticks: function (W) { var d = hlDom(); ticksY($('#hY'), d.y, tablesDepth); ticksX($('#hX'), d.x, HT, function (t) { return t.label.replace(/ \(.*\)/, ''); }, W); },
    color: function (x, y) { return C.highlight(y, x, S.hl.i).rgb; }, get: function () { return [S.hl.t, S.hl.d]; },
    set: function (x, y) { S.hl = { d: y, t: x, i: S.hl.i }; sync(); },
    loupe: function () { var x = H(); return { text: x.code, hex: x.hex, dark: dark(x.rgb) }; },
    spoken: function () { var x = H(); return 'Depth ' + S.hl.d.toFixed(1) + ', ' + spokenOf(x) + '. Strength ' + (x.strengthText || '') + '.'; }
  });
  [['#padBase', 'Your hair colour', 'Arrow left and right change tone, up and down change depth.'], ['#padHl', 'Highlight shade', 'Arrow left and right change tone from ' + HT[0].label + ' to ' + HT[HT.length - 1].label + ', up and down change depth.']].forEach(function (a) {
    var el = $(a[0]); el.setAttribute('aria-label', a[1] + '. ' + a[2]); el.setAttribute('aria-roledescription', 'two-way pad'); el.setAttribute('aria-valuemin', '0'); el.setAttribute('aria-valuemax', '100');
  });
  $('#padBase').setAttribute('aria-valuenow', '50'); $('#padHl').setAttribute('aria-valuenow', '50');

  /* ---------- groups of radio buttons ---------- */
  function radios(box, items, get, set, build) {
    items.forEach(function (it) { var b = h('button', { type: 'button', role: 'radio', 'data-v': it.v, 'aria-checked': 'false', tabindex: '-1' }); build(b, it); b.addEventListener('click', function () { set(it.v); }); box.append(b); });
    box.addEventListener('keydown', function (e) {
      var bs = Array.from(box.children), i = bs.indexOf(document.activeElement); if (i < 0) return;
      var d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0; if (!d) return;
      e.preventDefault(); var n = bs[(i + d + bs.length) % bs.length]; n.focus(); set(n.getAttribute('data-v'));
    });
    return function () { var cur = String(get()); Array.from(box.children).forEach(function (b) { var on = b.getAttribute('data-v') === cur; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; }); };
  }
  var syncSkin = radios($('#skins'), SKINS.map(function (c, i) { return { v: String(i), c: c, n: i }; }), function () { return S.skin; }, function (v) { S.skin = +v; sync(); },
    function (b, it) { b.style.background = C.convert.rgbToHex(it.c); b.setAttribute('aria-label', 'Skin tone ' + (it.n + 1) + ' of 6' + (it.n === 0 ? ', lightest' : it.n === 5 ? ', deepest' : '')); });
  var syncPlace = radios($('#places'), T.placements.map(function (p) { return { v: p.id, p: p }; }), function () { return S.place; }, function (v) { S.place = v; sync(); },
    function (b, it) { b.append(h('b', { text: cap1(it.p.term) }), h('span', { text: it.p.text })); });
  var syncView = radios($('#viewSeg'), [{ v: 'front', t: 'Front' }, { v: 'back', t: 'Back' }], function () { return S.view; }, function (v) { S.view = v; sync(); }, function (b, it) { b.textContent = it.t; });
  var syncLight = radios($('#lights'), LIGHTS.map(function (L) { return { v: L[0], t: L[1] }; }), function () { return S.light; }, function (v) { S.light = v; if (allLights) setAll(false); else sync(); }, function (b, it) { b.textContent = it.t; });
  var syncCol = radios($('#colSeg'), [{ v: 'no', t: 'No, it’s natural' }, { v: 'yes', t: 'Yes' }, { v: 'unsure', t: 'Not sure' }], function () { return S.coloured; }, function (v) { S.coloured = v; sync(); }, function (b, it) { b.textContent = it.t; });
  var syncStyle = radios($('#styles'), STYLES.map(function (L) { return { v: L[0], t: L[1] }; }), function () { return S.style; }, function (v) { S.style = v; sync(); }, function (b, it) { b.append(h('b', { text: it.t })); });
  var allLights = false, tiles = [];
  LIGHTS.forEach(function (L, i) { var cv = h('canvas', { 'aria-hidden': 'true' }), b = h('button', { type: 'button', class: 'pic tile', 'data-v': L[0], 'aria-label': L[1] + ': use this light', onclick: function () { S.light = L[0]; setAll(false); } }, cv, h('span', { class: 'tag', text: L[1] })); $('#grid4').append(b); tiles.push(cv); });
  function setAll(on) {
    if (on && cmp) cmpEnd(true);
    allLights = on; $('#grid4').hidden = !on; $('#lights').hidden = on; $('#lightbar').classList.toggle('one', on);
    $('#every').setAttribute('aria-pressed', on); $('#every').textContent = on ? 'One picture' : 'All four'; $('#every').setAttribute('aria-label', on ? 'Back to one picture' : 'See it in every light, all four');
    sync(); if (on) later(renderAll);
  }
  $('#every').addEventListener('click', function () { setAll(!allLights); });
  function renderAll() {
    if (!allLights || cmp || !hair || !hair.flush) return;
    var cv = $('#hair'), dpr = Math.min(window.devicePixelRatio || 1, 2);
    LIGHTS.forEach(function (L, i) {
      hair.set({ light: L[0] }); hair.flush();
      var t = tiles[i], r = t.getBoundingClientRect(), w = Math.round(r.width * dpr), hh = Math.round(r.height * dpr); if (!w) return;
      if (t.width !== w || t.height !== hh) { t.width = w; t.height = hh; }
      var cx = t.getContext('2d'), k = Math.min(w / cv.width, hh / cv.height); cx.clearRect(0, 0, w, hh); cx.drawImage(cv, (w - cv.width * k) / 2, (hh - cv.height * k) / 2, cv.width * k, cv.height * k);
    });
    hair.set({ light: S.light }); hair.flush();
  }

  /* ---------- nudges ---------- */
  var NUDGES = [['Lighter', 'd', 0.25, 'dl'], ['Deeper', 'd', -0.25, 'dd'], ['More gold', 't', -0.25, 'tl'], ['More copper', 't', 0.25, 'tu'], ['Softer', 'i', -0.1, 'is'], ['Stronger', 'i', 0.1, 'iu']];
  var nudgeBtns = NUDGES.map(function (n) {
    var rng = n[1] === 'd' ? R.highlight.depth : n[1] === 't' ? R.highlight.tone : R.highlight.intensity;
    var b = h('button', { type: 'button', class: 'btn', 'data-n': n[3], onclick: function () { if (b.getAttribute('aria-disabled') === 'true') return; var v = r2(clamp(S.hl[n[1]] + n[2], rng[0], rng[1])); S.hl = { d: S.hl.d, t: S.hl.t, i: S.hl.i }; S.hl[n[1]] = v; if (zoom) recenter(); sync(); } }, n[0]);
    $('#nudges').append(b); return { b: b, n: n, rng: rng };
  });
  function syncNudges() {
    nudgeBtns.forEach(function (x) {
      var v = S.hl[x.n[1]], lim = x.n[2] > 0 ? v >= x.rng[1] - 1e-6 : v <= x.rng[0] + 1e-6, t = S.hl.t;
      x.b.setAttribute('aria-disabled', lim);
      if (x.n[3] === 'tl') x.b.textContent = t > T_COPPER + 0.5 ? 'More copper' : t > T_GOLD + 0.5 ? 'More gold' : 'More yellow';
      if (x.n[3] === 'tu') x.b.textContent = t < T_COPPER - 0.5 ? 'More copper' : 'More red';
    });
  }
  function recenter() { zc = [S.hl.t, S.hl.d]; padHl.invalidate(); }
  $('#zoom').addEventListener('click', function () { zoom = !zoom; $('#zoom').setAttribute('aria-pressed', zoom); $('#zoom').textContent = zoom ? 'Whole range' : 'Closer'; if (zoom) zc = [S.hl.t, S.hl.d]; padHl.paint(); });

  /* ---------- sync everything to the state ---------- */
  var lastI = -1, hashTimer = 0, O = null;
  function sync() {
    var b = B(), x = H(), pl = T.placements.filter(function (p) { return p.id === S.place; })[0];
    if (hair && !cmp && S.tab !== 'outfits') hair.set(hairOpts(x));
    var rb = reading(b), rh = reading(x);
    $('#hair').setAttribute('aria-label', 'A bob haircut. Base ' + rb.words + ' (' + rb.head + '), with ' + rh.words + ' (' + rh.head + ') highlights placed as ' + pl.term + ', about ' + Math.round(S.amount * 100) + ' percent of the hair.');
    $('#bCode').textContent = rb.head; $('#bCode').classList.toggle('long', rb.between); $('#bName').textContent = rb.lines; $('#bBetween').textContent = rb.small;
    var dw = dname(Math.round(S.hl.d)); $('#depthWord').textContent = 'Hairdressers call depth ' + Math.round(S.hl.d) + ' “' + dw + '” even when the tone is orange.';
    $('#hCode').textContent = rh.head; $('#hCode').classList.toggle('long', rh.between); $('#hName').textContent = rh.lines; $('#hBetween').textContent = rh.small;
    $('#sOut').textContent = x.strengthText || ''; $('#hNote').textContent = 'L’Oréal Professionnel numbering. Other brands use other digits.' + (x.equivalents[0] && x.equivalents[0].listed === false ? ' ' + CODE_NOTE : ''); $('#hBeyond').textContent = x.beyondNumbered && x.beyondNumbered.text ? x.beyondNumbered.text : '';
    padBase.place();
    if (lastI !== S.hl.i) { lastI = S.hl.i; padHl.invalidate(); }
    padHl.place();
    $('#strength').value = S.hl.i; $('#amount').value = S.amount; $('#amountOut').textContent = 'about ' + Math.round(S.amount * 100) + '%'; $('#amountLbl').textContent = S.place === 'moneypiece' || S.place === 'peekaboo' ? 'How much of that section' : 'How much hair';
    syncSkin(); SKINS.forEach(function (c, i) { $('#skins').children[i].style.background = C.convert.rgbToHex(allLights || !window.Hair ? c : window.Hair.skinIn(c, S.light)); }); syncCol(); syncPlace(); syncView(); syncLight(); syncStyle(); syncNudges();
    var ln = S.light === 'daylight' ? '' : 'You are looking in ' + S.light + ' light. Judge the shade in daylight.'; document.querySelectorAll('.lightnote').forEach(function (e) { e.textContent = ln; });
    if (allLights) later(renderAll);
    later(renderShort);
    if (S.tab === 'say') later(renderSpec);
    if (cmp) cmpPics();
    if (O) O.sync(b, x);
    saveHash();
  }
  function saveHash() { clearTimeout(hashTimer); hashTimer = setTimeout(function () { try { history.replaceState(null, '', location.pathname + location.search + '#' + ser(S)); } catch (e) { } }, 200); }
  $('#strength').addEventListener('input', function (e) { S.hl = { d: S.hl.d, t: S.hl.t, i: r2(clamp(+e.target.value, 0, 1)) }; sync(); });
  $('#amount').addEventListener('input', function (e) { S.amount = r2(clamp(+e.target.value, 0.05, 1)); sync(); });

  /* ---------- tabs ---------- */
  if (!LK) { $('#t-outfits').remove(); $('#p-outfits').remove(); $('.tabs').classList.add('three'); }
  var tabEls = TABS.map(function (t) { return $('#t-' + t); });
  function showTab(t, focus, top) {
    if (cmp) cmpEnd(true);
    var o = t === 'outfits'; if (o && allLights) setAll(false);
    S.tab = t;
    $('#app').classList.toggle('omode', o); $('#every').hidden = o;
    TABS.forEach(function (x, i) { var on = x === t; tabEls[i].setAttribute('aria-selected', on); tabEls[i].tabIndex = on ? 0 : -1; $('#p-' + x).hidden = !on; });
    if (focus) $('#t-' + t).focus();
    if (t === 'say') renderSpec();
    if (top) window.scrollTo(0, 0);
    if (O) { if (o) O.enter(); else O.leave(); }
    requestAnimationFrame(function () { padBase.paint(); padHl.paint(); if (!o && hair) hair.resize(); });
    sync();
  }
  tabEls.forEach(function (b, i) {
    b.addEventListener('click', function () { showTab(TABS[i]); });
    b.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : e.key === 'Home' ? 'h' : e.key === 'End' ? 'e' : 0; if (!d) return; e.preventDefault();
      var n = d === 'h' ? 0 : d === 'e' ? TABS.length - 1 : (i + d + TABS.length) % TABS.length; showTab(TABS[n], true);
    });
  });
  document.querySelectorAll('[data-go]').forEach(function (b) { b.addEventListener('click', function () { showTab(b.getAttribute('data-go'), false, true); }); });

  /* ---------- shortlist ---------- */
  var KEY = 'colour.shortlist', mem = [];
  function loadShort() {
    var raw = null; try { raw = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { raw = null; }
    if (!Array.isArray(raw)) return [];
    return raw.slice(0, 12).map(function (a) { if (!Array.isArray(a) || a.length !== 3) return null; var d = num(String(a[0]), R.highlight.depth[0], R.highlight.depth[1]), t = num(String(a[1]), R.highlight.tone[0], R.highlight.tone[1]), i = num(String(a[2]), R.highlight.intensity[0], R.highlight.intensity[1]); return d === null || t === null || i === null ? null : { d: r2(d), t: r2(t), i: r2(i) }; }).filter(Boolean);
  }
  function saveShort() { try { localStorage.setItem(KEY, JSON.stringify(mem.map(function (x) { return [x.d, x.t, x.i]; }))); } catch (e) { } }
  mem = loadShort();
  var same = function (a, b) { return Math.abs(a.d - b.d) < 0.005 && Math.abs(a.t - b.t) < 0.005 && Math.abs(a.i - b.i) < 0.005; };
  function renderShort() {
    var ul = $('#short'), now = H(), base = B();
    ul.textContent = ''; $('#slEmpty').hidden = mem.length > 0;
    mem.forEach(function (it, n) {
      var x = H(it), strip = h('div', { class: 'strip' }, h('i'), h('i'), h('i')); strip.style.background = base.hex; Array.from(strip.children).forEach(function (s) { s.style.background = x.hex; });
      var isNow = same(it, S.hl), rel = isNow ? 'This is the shade on the hair now.' : 'Compared with now: ' + stop(C.describe(now, x).text);
      ul.append(h('li', null, strip, h('div', { class: 'meta' }, h('b', { text: reading(x).head }), reading(x).words, h('p', { text: stop(reading(x).small + ', ' + (x.strengthText || '')) }), h('p', { text: rel })),
        h('div', { class: 'btns' }, h('button', { type: 'button', class: 'btn', 'aria-label': 'Show ' + reading(x).head + ' on the hair', onclick: function () { S.hl = { d: it.d, t: it.t, i: it.i }; sync(); } }, 'Show on hair'),
          h('button', { type: 'button', class: 'btn', 'aria-label': 'Remove ' + reading(x).head + ' from the shortlist', onclick: function () { mem.splice(n, 1); saveShort(); renderShort(); } }, 'Remove'))));
    });
  }
  function addShort() {
    var m = $('#cmpMsg') || $('#saveMsg');
    if (mem.some(function (x) { return same(x, S.hl); })) { m.textContent = 'Already in your shortlist.'; return; }
    if (mem.length >= 12) { m.textContent = 'The shortlist holds 12 shades. Remove one first.'; return; }
    mem.push({ d: S.hl.d, t: S.hl.t, i: S.hl.i }); saveShort(); renderShort(); m.textContent = 'Saved ' + reading(H()).head + '. It is in your shortlist below.';
  }
  $('#save').addEventListener('click', addShort);

  /* ---------- compare ---------- */
  var AX = [
    { k: 'd', n: 'depth', r: R.highlight.depth, st: [1, 0.5, 0.25], w: ['a whole level', 'half a level', 'a quarter of a level'] },
    { k: 't', n: 'tone', r: R.highlight.tone, st: [1, 0.5, 0.25], w: ['a whole tone step', 'half a tone step', 'a quarter of a tone step'] },
    { k: 'i', n: 'strength', r: [0, 1], st: [0.3, 0.15, 0.08], w: ['a large step in strength', 'a medium step in strength', 'a small step in strength'] }
  ];
  var cmp = null;
  function cmpStart() {
    cmp = { start: copy(S.hl), lv: [0, 0, 0], dir: [1, -1, 1], mv: [0, 0, 0], n: 0, ax: -1, alt: null, left: false, done: false };
    if (allLights) setAll(false);
    $('#controls').hidden = true; $('#cmpBox').hidden = false; $('#pics').classList.add('cmp'); $('#picA').hidden = false; $('#picB').hidden = false;
    ['A', 'B'].forEach(function (k) { if (!sideHair[k]) { try { sideHair[k] = window.Hair.create($('#hair' + k)); } catch (e) { } } });
    cmpNext(); requestAnimationFrame(function () { ['A', 'B'].forEach(function (k) { if (sideHair[k]) sideHair[k].resize(); }); });
  }
  function cmpNext() {
    for (var tries = 0; tries < 6; tries++) {
      cmp.ax = (cmp.ax + 1) % 3; var a = cmp.ax, ax = AX[a];
      if (cmp.lv[a] >= ax.st.length) continue;
      var cur = S.hl, st = ax.st[cmp.lv[a]], v = cur[ax.k] + cmp.dir[a] * st;
      if (v < ax.r[0] - 1e-6 || v > ax.r[1] + 1e-6) { cmp.dir[a] *= -1; v = cur[ax.k] + cmp.dir[a] * st; }
      v = r2(clamp(v, ax.r[0], ax.r[1]));
      if (Math.abs(v - cur[ax.k]) < 0.02) { cmp.lv[a]++; cmp.dir[a] *= -1; continue; }
      cmp.alt = { d: cur.d, t: cur.t, i: cur.i }; cmp.alt[ax.k] = v; cmp.left = Math.random() < 0.5; cmp.n++; cmp.done = false; cmpRender(); return;
    }
    cmp.done = true; cmp.alt = null; cmpRender();
  }
  function cmpAnswer(what) {
    if (!cmp || cmp.done) return; var a = cmp.ax, ax = AX[a];
    if (what === 'alt') { S.hl = cmp.alt; cmp.mv[a]++; if (cmp.mv[a] >= 3) { cmp.lv[a]++; cmp.mv[a] = 0; } }
    else { cmp.lv[a]++; cmp.mv[a] = 0; cmp.dir[a] *= -1; }
    sync(); cmpNext();
  }
  function cmpAnswerSide(left) { cmpAnswer(left === cmp.left ? 'alt' : 'cur'); }
  function cmpPics() {
    var cur = H(), alt = cmp.alt ? H(cmp.alt) : cur, L = cmp.left ? alt : cur, Rr = cmp.left ? cur : alt;
    if (sideHair.A) sideHair.A.set(hairOpts(L)); if (sideHair.B) sideHair.B.set(hairOpts(Rr));
    $('#picA').setAttribute('aria-label', cmp.done ? 'Left picture' : 'Choose the left picture'); $('#picB').setAttribute('aria-label', cmp.done ? 'Right picture' : 'Choose the right picture');
    $('#picA').disabled = $('#picB').disabled = cmp.done;
  }
  function cmpRender() {
    var box = $('#cmpBox'); box.textContent = ''; cmpPics();
    if (cmp.done) {
      var x = H(), moved = !same(cmp.start, S.hl);
      box.append(h('div', { class: 'cmp-wrap' }, h('h3', { text: 'Settled' }), h('p', { class: 'cmp-q', text: 'Your shade is ' + reading(x).head + ', ' + reading(x).words.toLowerCase() + '. ' + stop(reading(x).small + ', ' + (x.strengthText || '')) }),
        h('p', { class: 'cmp-rel', text: moved ? 'Compared with where you started: ' + stop(C.describe(H(cmp.start), x).text) : 'You stayed with the shade you started on.' }),
        h('div', { class: 'cmp-choose' }, h('button', { type: 'button', class: 'btn', onclick: addShort }, 'Save this shade'), h('button', { type: 'button', class: 'btn', onclick: function () { cmpEnd(true); cmpStart(); } }, 'Compare again'),
          h('button', { type: 'button', class: 'btn primary wide', id: 'cmpDone', onclick: function () { cmpEnd(); } }, 'Done')), h('p', { class: 'status', id: 'cmpMsg', role: 'status' })));
      $('#picA').classList.remove('lit'); $('#picB').classList.remove('lit'); return;
    }
    var ax = AX[cmp.ax], rel = C.describe(H(), H(cmp.alt)).text, side = cmp.left ? 'Left' : 'Right', other = cmp.left ? 'right' : 'left';
    box.append(h('div', { class: 'cmp-wrap' }, h('h3', { text: 'Compare' }), h('p', { class: 'cmp-q', id: 'cmpQ', text: 'Which feels more like you?' }),
      h('p', { class: 'cmp-rel', text: side + ' is ' + rel + ', compared with ' + other + ' (this round changes ' + ax.n + ').' }),
      h('p', { class: 'cmp-info', text: 'Round ' + cmp.n + '. Step: ' + ax.w[cmp.lv[cmp.ax]] + '. Each round the steps get smaller, down to a quarter.' }),
      h('div', { class: 'cmp-choose' }, h('button', { type: 'button', class: 'btn primary', onclick: function () { cmpAnswerSide(true); } }, 'Left'), h('button', { type: 'button', class: 'btn primary', onclick: function () { cmpAnswerSide(false); } }, 'Right'),
        h('button', { type: 'button', class: 'btn wide', onclick: function () { cmpAnswer('cur'); } }, 'Can’t tell'), h('button', { type: 'button', class: 'btn wide', onclick: function () { cmpEnd(); } }, 'Leave compare'))));
  }
  function cmpEnd(quiet) {
    if (!cmp) return; cmp = null; $('#controls').hidden = false; $('#cmpBox').hidden = true; $('#cmpBox').textContent = '';
    $('#pics').classList.remove('cmp'); $('#picA').hidden = true; $('#picB').hidden = true;
    if (!quiet) { requestAnimationFrame(function () { if (hair) hair.resize(); padHl.paint(); }); $('#compare').focus(); }
    sync();
  }
  $('#compare').addEventListener('click', cmpStart);
  $('#picA').addEventListener('click', function () { if (cmp && !cmp.done) cmpAnswerSide(true); });
  $('#picB').addEventListener('click', function () { if (cmp && !cmp.done) cmpAnswerSide(false); });

  /* ---------- the sheet for the hairdresser ---------- */
  var CODE_NOTE = 'The code describes the depth and tone. Not every code is sold as a ready-made shade, and your hairdresser may mix it.';
  var LIGHTENER = { none: 'Not needed', unlikely: 'Unlikely', possible: 'Possible', likely: 'Likely', multiple: 'Needed, probably over more than one session' };
  function lightLine() {
    return S.light === 'daylight' ? 'Chosen in daylight, the light to judge a shade in. Sun, shade and evening light change how the same dye reads.' : 'Seen in ' + S.light + ' light, not daylight. Check the shade in daylight before you decide.';
  }
  var TELL = 'Tell your hairdresser about any colour, henna or lightener already in your hair.';
  var HISTORY = { '': '', no: 'My hair is natural.', yes: 'My hair has been coloured or lightened before.', unsure: 'I am not sure whether my hair has been coloured or lightened before.' };
  function placeWords(pl) { return pl.id === 'moneypiece' ? 'with a money piece' : pl.id === 'peekaboo' ? 'with peekaboo highlights' : 'as ' + pl.term; }
  function shareOf(pl) { return pl.id === 'moneypiece' ? 'the face-framing section' : pl.id === 'peekaboo' ? 'the underneath layers' : 'the hair'; }
  function spec() {
    var b = B(), x = H(), d = C.describe(b, x), l = C.lift(b, x, { baseColoured: S.coloured === 'yes' || S.coloured === 'unsure' }), kind = l.kind || 'highlight', hw = kind === 'lowlight' ? 'lowlights' : 'highlights', Hw = cap1(hw.slice(0, -1));
    var pl = T.placements.filter(function (p) { return p.id === S.place; })[0], pct = Math.round(S.amount * 20) * 5, rb = reading(b), rh = reading(x);
    var lab = function (o) { return 'L ' + o.lab[0] + ', a ' + o.lab[1] + ', b ' + o.lab[2]; };
    var styleName = STYLES.filter(function (q) { return q[0] === S.style; })[0][1];
    var ex = exactOf(x).toLowerCase(), amt = 'about ' + pct + '% of ' + shareOf(pl);
    var sentence = 'I would like ' + hw + ' at ' + rh.head + ' in L’Oréal numbering, ' + placeWords(pl) + ' on ' + amt + '. The exact shade is ' + ex + '. My base is ' + rb.head + ' (' + rb.plain.toLowerCase() + '). ' + (HISTORY[S.coloured] ? HISTORY[S.coloured] + ' ' : '') + 'Which brand would you use, and how many levels of lift does it need?';
    var lightener = (LIGHTENER[l.preLightening] || (l.needsLightener ? 'Likely' : 'Not needed')).toLowerCase();
    var top = [
      x.beyondNumbered && x.beyondNumbered.text ? ['Beyond numbered shades', x.beyondNumbered.text, ''] : null,
      ['Exact reading', cap1(exactOf(x)), ''],
      ['Strength', cap1(strengthOf(x)), ''],
      kind === 'lowlight' ? ['This is a lowlight', 'It is deeper than your base, so it adds depth rather than lightness.', ''] : null,
      ['Difference from base', stop(cap1(d.text)), ''],
      ['Lift', l.text, stop(((l.toneNote || '') + ' Lightener first: ' + lightener).trim())],
      ['Hair history', HISTORY[S.coloured] || 'Not answered. The lift above assumes natural hair.', ''],
      ['Placement', cap1(pl.term), pl.text],
      ['Amount', cap1(amt), ''],
      ['Hair style', styleName, '']
    ].filter(Boolean);
    var more = [
      l.exposed ? ['Underlying pigment', 'Lightened hair at this level shows ' + l.exposed.name + '.', l.support] : null,
      ['Screen reference, ' + hw.slice(0, -1), x.hex.toUpperCase() + ', CIELAB ' + lab(x), 'An approximation on this screen. ' + T.notes.cielab],
      ['Screen reference, base', b.hex.toUpperCase() + ', CIELAB ' + lab(b), '']
    ].filter(Boolean);
    var brands = x.equivalents.map(function (e, i) {
      var be = b.equivalents[i] || {}, own = e.relation === 'notation used here', show = own || (e.code && e.listed !== false), ns = e.nearestListed;
      if (ns && typeof ns === 'object') ns = ns.code || ns.text || null;
      return { brand: e.brand, base: be.code && (be.listed !== false || be.relation === 'notation used here') ? be.code : null, hl: show ? e.code : null, rel: e.relation, name: show ? e.name || null : null, note: e.note, nearest: ns || null };
    });
    var qs = ['Which brand and range will you use, and how do you write this shade in it?', 'How many levels of lift does this need, and will you use lightener first?', 'What colour will my hair show after lightening, before the colour goes on?', 'Can I see a swatch or a test strand in daylight before we start?', 'Where will the colour go and how much of my hair will it cover?', 'How will it fade, how often will it need refreshing, and what will that cost?'];
    return { b: b, x: x, rb: rb, rh: rh, hw: hw, Hw: Hw, sentence: sentence, light: lightLine(), top: top, more: more, brands: brands, qs: qs, l: l, d: d };
  }
  function brandLine(e) { return e.brand + ': base ' + (e.base || 'none listed') + ', ' + (e.hl ? 'highlight ' + e.hl + (e.name ? ' (' + e.name + ')' : '') + ' (' + e.rel + ')' : 'no ready-made code listed' + (e.nearest ? ', nearest listed ' + e.nearest : '')) + '.'; }
  function renderSpec() {
    var m = spec(), box = $('#spec'), open = Array.from(box.querySelectorAll('details')).map(function (d) { return d.open; }); box.textContent = ''; box.className = 'spec';
    var sw = function (o, rd, lbl) { var e = h('div', null, h('b', { class: rd.between ? 'long' : '', text: rd.head }), h('span', { text: lbl + ': ' + rd.words })); e.style.background = o.hex; e.style.color = dark(o.rgb) ? '#000' : '#fff'; return e; };
    box.append(h('div', { class: 'sw' }, sw(m.b, m.rb, 'Base'), sw(m.x, m.rh, m.Hw)), h('p', { class: 'hint', text: 'L’Oréal Professionnel numbering. Say the brand whenever you say a number.' }), h('p', { class: 'say', text: m.sentence }), h('p', { class: 'hint', text: m.light }), h('p', { class: 'tell', text: TELL }));
    var dl = h('dl'); m.top.forEach(function (r) { dl.append(h('dt', { text: r[0] }), h('dd', null, r[1], r[2] ? h('small', { text: r[2] }) : null)); }); box.append(dl, h('p', { class: 'hint', text: CODE_NOTE }));
    var dets = [], det = function (title, kids) { var d = h('details', null, h('summary', { text: title }), h('div', { class: 'dbody' }, kids)); dets.push(d); return d; };
    var dl2 = h('dl'); m.more.forEach(function (r) { var dd = h('dd', null, r[0] === 'Underlying pigment' ? h('span', { class: 'dot' }) : null, r[1], r[2] ? h('small', { text: r[2] }) : null); if (r[0] === 'Underlying pigment') dd.firstChild.style.background = m.l.exposed.hex; dl2.append(h('dt', { text: r[0] }), dd); });
    box.append(det('Underlying pigment and screen values', dl2));
    var bl = h('div'); m.brands.forEach(function (e) { bl.append(h('div', { class: 'brand' }, h('b', { text: e.brand }), ': ' + brandLine(e).slice(e.brand.length + 2), h('small', { text: e.note }))); });
    var rows = T.clashes.map(function (c) { return h('tr', null, h('th', { text: c.digit }), h('td', { text: c.loreal }), h('td', { text: c.wella }), h('td', { text: c.igora })); });
    box.append(det('Other brands, and why the brand matters', [h('p', { class: 'hint', text: 'Nearest by name, not an exact match. Each brand has its own range.' }), bl,
      h('div', { class: 'warn' }, h('p', null, h('b', { text: 'The same digit means different colours in different brands. ' }), 'Wella 4 is red, L’Oréal 4 is copper. Always say the brand with the number.'), h('table', null, h('thead', null, h('tr', null, h('th', { text: 'Digit' }), h('th', { text: 'L’Oréal' }), h('th', { text: 'Wella' }), h('th', { text: 'Schwarzkopf' }))), h('tbody', null, rows)))]));
    box.append(det('Questions to ask', h('ul', null, m.qs.map(function (q) { return h('li', { text: q }); }))));
    box.append(det('Care, fading and the allergy test', h('ul', null, T.safety.map(function (q) { return h('li', { text: q.text }); }))));
    box.append(det('Why there is no Pantone code', h('p', { text: 'Pantone is a printed reference for design, not a hair colour system. Hairdressers mix formulas from a brand’s own range, and a Pantone chip cannot be matched to dyed hair from a screen. The hex and CIELAB values are only a guide to what this screen shows.' })));
    dets.forEach(function (d, i) { if (open[i]) d.open = true; });
    return m;
  }
  function specText() {
    var m = spec(), L = ['Colour brief for my hairdresser', 'L’Oréal Professionnel numbering. Please say which brand you will use.', '', m.sentence, m.light, TELL, ''];
    L.push('Base: ' + m.rb.head + ', ' + m.rb.words + '. ' + m.rb.small, m.Hw + ': ' + m.rh.head + ', ' + m.rh.words + '. ' + m.rh.small);
    m.top.forEach(function (r) { L.push(r[0] + ': ' + (r[2] ? stop(r[1]) + ' ' + r[2] : r[1])); });
    L.push(CODE_NOTE, ''); m.more.forEach(function (r) { L.push(r[0] + ': ' + r[1] + (r[2] ? ' ' + r[2] : '')); });
    L.push('', 'Same shade in other brands (nearest by name, not exact):'); m.brands.forEach(function (e) { L.push('- ' + brandLine(e) + ' ' + e.note); });
    L.push('', 'The same digit means different colours in different brands. Wella 4 is red, L’Oréal 4 is copper. Always name the brand.', '', 'Questions to ask:'); m.qs.forEach(function (q) { L.push('- ' + q); });
    L.push('', 'Care, fading and the allergy test:'); T.safety.forEach(function (q) { L.push('- ' + q.text); });
    L.push('', 'No Pantone code: Pantone is not a hair colour system. Hex and CIELAB values are a guide to this screen only.', 'Link to this look: ' + location.href.split('#')[0] + '#' + ser(S, true));
    return L.join('\n');
  }
  function say(msg) { $('#actMsg').textContent = msg; }
  $('#copy').addEventListener('click', function () {
    var t = specText();
    var fallback = function () { var ta = h('textarea', { 'aria-hidden': 'true' }); ta.value = t; document.body.append(ta); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) { } ta.remove(); say(ok ? 'Copied.' : 'Your browser would not copy. Try Save as image instead.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { say('Copied.'); }, fallback); else fallback();
  });
  function heroBitmap() {
    return new Promise(function (ok) { if (!hair) return ok(null); hair.toBlob(function (bl) { if (!bl) return ok(null); var u = URL.createObjectURL(bl), im = new Image(); im.onload = function () { ok(im); setTimeout(function () { URL.revokeObjectURL(u); }, 1000); }; im.onerror = function () { ok(null); }; im.src = u; }); });
  }
  function wrap(ctx, text, w) { var out = [], line = ''; String(text).split(/\s+/).forEach(function (wd) { var t = line ? line + ' ' + wd : wd; if (ctx.measureText(t).width > w && line) { out.push(line); line = wd; } else line = t; }); if (line) out.push(line); return out; }
  function makeImage() {
    return heroBitmap().then(function (im) {
      var m = spec(), W = 1080, P = 56, F = 'Optima, Candara, "Noto Sans", "Segoe UI", sans-serif', cw = W - 2 * P, lines = [];
      function paint(ctx, draw) {
        var y = P, T1 = function (t, size, wt, col, lh, x0, w0) { ctx.font = wt + ' ' + size + 'px ' + F; ctx.fillStyle = col; wrap(ctx, t, w0 || cw).forEach(function (q) { y += lh; if (draw) { ctx.fillText(q, x0 == null ? P : x0, y - (lh - size) / 2 - size * 0.12); lines.push(q); } }); };
        if (draw) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, 5000); }
        T1('Colour brief for my hairdresser', 44, 500, '#000', 54); y += 4; T1('L’Oréal Professionnel numbering. Say the brand with any number. On screen, so only an approximation of dyed hair.', 24, 400, '#333', 32); y += 18;
        if (im) { var ar = im.width / im.height, ph = Math.min(560, cw / ar), pw = ph * ar; if (draw) { ctx.fillStyle = '#ccc'; ctx.fillRect(P, y, cw, ph); ctx.drawImage(im, P + (cw - pw) / 2, y, pw, ph); } y += ph + 22; }
        // swatch boxes are sized to their text
        var bw = cw / 2 - 12, tw = bw - 36, meas = function (rd, lbl) { ctx.font = '400 22px ' + F; var ls = wrap(ctx, lbl + ': ' + rd.words, tw); ctx.font = '400 20px ' + F; var ls2 = wrap(ctx, rd.small, tw); return { ls: ls, ls2: ls2, hs: rd.between ? 46 : 70 }; };
        var mb = meas(m.rb, 'Base'), mh = meas(m.rh, m.Hw), bh = 22 + Math.max(mb.hs + mb.ls.length * 28 + mb.ls2.length * 25, mh.hs + mh.ls.length * 28 + mh.ls2.length * 25) + 16;
        var sw = function (o, rd, mm, x0) { if (!draw) return; ctx.fillStyle = o.hex; ctx.fillRect(x0, y, bw, bh); ctx.fillStyle = dark(o.rgb) ? '#000' : '#fff'; var yy = y + 22 + mm.hs - 8; ctx.font = '500 ' + (rd.between ? 46 : 70) + 'px ' + F; ctx.fillText(rd.head, x0 + 18, yy); lines.push(rd.head); ctx.font = '400 22px ' + F; mm.ls.forEach(function (q) { yy += 28; ctx.fillText(q, x0 + 18, yy); lines.push(q); }); ctx.font = '400 20px ' + F; mm.ls2.forEach(function (q) { yy += 25; ctx.fillText(q, x0 + 18, yy); lines.push(q); }); };
        sw(m.b, m.rb, mb, P); sw(m.x, m.rh, mh, P + cw / 2 + 12); y += bh + 26;
        T1(m.sentence, 30, 400, '#000', 41); y += 8; T1(m.light, 23, 400, '#333', 31); y += 4; T1(TELL, 25, 500, '#000', 34); y += 14;
        m.top.forEach(function (r) { T1(r[0], 22, 400, '#444', 29); T1(r[2] ? stop(r[1]) + ' ' + r[2] : r[1], 28, 400, '#000', 37); y += 6; });
        y += 6; T1('The same digit means different colours in different brands. Wella 4 is red, L’Oréal 4 is copper. Always name the brand.', 26, 500, '#000', 36); y += 6;
        T1('Screen reference: ' + m.x.hex.toUpperCase() + ', CIELAB ' + m.x.lab[0] + ' ' + m.x.lab[1] + ' ' + m.x.lab[2] + '. ' + CODE_NOTE + ' Ask for an allergy alert test at least 48 hours before, and confirm the shade on a real swatch. Screens vary.', 22, 400, '#333', 30); y += 24;
        return y;
      }
      var tmp = document.createElement('canvas'); tmp.width = W; tmp.height = 10; var H0 = paint(tmp.getContext('2d'), false);
      var cv = document.createElement('canvas'); cv.width = W; cv.height = Math.ceil(H0); paint(cv.getContext('2d'), true); window.__cl.lastLines = lines;
      return new Promise(function (ok, no) { cv.toBlob(function (bl) { bl ? ok(bl) : no(Error('no image')); }, 'image/png'); });
    });
  }
  $('#image').addEventListener('click', function () {
    say('Making the image.'); makeImage().then(function (bl) {
      var u = URL.createObjectURL(bl), a = h('a', { href: u, download: 'colour-' + H().code + '.png' }); document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); say('Saved as an image.');
    }, function () { say('Could not make the image.'); });
  });
  if (navigator.share) {
    $('#share').hidden = false;
    $('#share').addEventListener('click', function () {
      makeImage().then(function (bl) {
        var f = new File([bl], 'colour-' + H().code + '.png', { type: 'image/png' }), d = { title: 'Colour brief', text: specText() };
        if (navigator.canShare && navigator.canShare({ files: [f] })) d.files = [f];
        return navigator.share(d);
      }).then(function () { say('Shared.'); }, function (e) { if (e && e.name !== 'AbortError') say('Could not share. Try Copy as text.'); });
    });
  }
  var printed = [];
  function openAll() { printed = Array.from(document.querySelectorAll('#spec details')).map(function (d) { var o = d.open; d.open = true; return o; }); }
  window.addEventListener('beforeprint', function () { renderSpec(); openAll(); });
  window.addEventListener('afterprint', function () { Array.from(document.querySelectorAll('#spec details')).forEach(function (d, i) { d.open = !!printed[i]; }); });
  $('#print').addEventListener('click', function () { renderSpec(); window.print(); });


  /* ---------- outfits ---------- */
  function outfits() {
    var car = $('#car'), track = car.firstElementChild, box = car.parentNode, live = $('#oLive'), nameEl = $('#oName'), colEl = $('#oCol'), posEl = $('#oPos'), scrub = $('#oScrub'), swrow = $('#oSw'), prev = $('#oPrev'), next = $('#oNext');
    var cells = h('div', { class: 'cells' }), layer = h('div', { class: 'layer' }); track.append(cells, layer);
    var OUT = Object.create(null), PAL = Object.create(null); LK.outfits.forEach(function (o) { OUT[o.id] = o; }); (LK.palettes || []).forEach(function (p) { PAL[p.id] = p; });
    var idOf = function (v) { return v && typeof v === 'object' ? v.id : v; };
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    var ls = lookList(S), N = 0, cur = 0, built = -1, geo = { W: 0, H: 0, sw: 0, pad: 0, dpr: 1, crop: '' }, ver = 1, sig = '', opts = null;
    var pool = [], byIdx = new Map(), raf = 0, lastSl = -1, idle = 9, target = -1, active = false, liveT = 0, lastOut = '', fitW = 0, lastShade = '', fitCtx = document.createElement('canvas').getContext('2d');

    function buildOpts() { return { base: B().rgb, highlight: H().rgb, skin: SKINS[S.skin], placement: S.place, amount: S.amount, style: S.style, light: S.light, makeup: S.makeup, crop: S.crop }; }
    function release(e) { if (e.idx >= 0) byIdx.delete(e.idx); e.idx = -1; e.ver = -1; e.cv.style.visibility = 'hidden'; }
    function releaseAll() { pool.forEach(release); }
    function measure() {
      var W = car.clientWidth, Hh = car.clientHeight; if (!W || !Hh) return false;
      var face = S.crop === 'face', sw = Math.round(face ? Math.min(W * 0.8, Hh) : Math.min(W * 0.56, Hh * 0.44)), dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (W === geo.W && Hh === geo.H && sw === geo.sw && dpr === geo.dpr) return true;
      geo = { W: W, H: Hh, sw: sw, pad: (W - sw) / 2, dpr: dpr };
      box.style.setProperty('--sw', sw + 'px'); box.style.setProperty('--pad', geo.pad + 'px');
      pool.forEach(function (e) { e.cv.width = Math.round(sw * dpr); e.cv.height = Math.round(Hh * dpr); release(e); });
      fitW = 0; return true;
    }
    function newEntry() {
      var cv = h('canvas', { 'aria-hidden': 'true' }); cv.width = Math.round(geo.sw * geo.dpr); cv.height = Math.round(geo.H * geo.dpr); cv.style.visibility = 'hidden'; layer.append(cv);
      var e = { cv: cv, idx: -1, ver: -1, op: 1 }; pool.push(e); return e;
    }
    function freeEntry(cf) {
      for (var k = 0; k < pool.length; k++) if (pool[k].idx < 0) return pool[k];
      if (pool.length < Math.ceil(geo.W / geo.sw) + 6) return newEntry();
      var far = pool[0]; pool.forEach(function (e) { if (Math.abs(e.idx - cf) > Math.abs(far.idx - cf)) far = e; }); release(far); return far;
    }
    function drawAt(i, cf) {
      var e = byIdx.get(i); if (!e) { e = freeEntry(cf); e.idx = i; byIdx.set(i, e); e.cv.style.left = i * geo.sw + 'px'; }
      var cv = e.cv, g = cv.getContext('2d'), o = {}, k; for (k in opts) o[k] = opts[k]; o.look = ls.a[i].id;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
      try { LK.draw(cv, o); } catch (err) { }
      e.ver = ver; cv.style.visibility = 'visible';
    }
    function pump() {
      raf = 0; if (!active || !N || !geo.sw || !opts) return;
      var sl = car.scrollLeft, moved = Math.abs(sl - lastSl) > 0.5; lastSl = sl; idle = moved ? 0 : idle + 1;
      var sw = geo.sw, cf = sl / sw, c = clamp(Math.round(cf), 0, N - 1); if (c !== cur) setCur(c);
      var i0 = Math.max(0, Math.floor((sl - geo.pad) / sw)), i1 = Math.min(N - 1, Math.ceil((sl + geo.W - geo.pad) / sw) - 1), lo = Math.max(0, i0 - 1), hi = Math.min(N - 1, i1 + 1);
      pool.forEach(function (e) { if (e.idx >= 0 && (e.idx < lo || e.idx > hi)) release(e); });
      var need = []; for (var i = lo; i <= hi; i++) need.push(i); need.sort(function (a, b) { return Math.abs(a - cf) - Math.abs(b - cf); });
      var fast = idle < 2, n = 0, left = false;
      need.forEach(function (i) {
        var e = byIdx.get(i); if (e && e.ver === ver) return;
        var vis = i >= i0 && i <= i1;
        if (fast ? n >= 2 : (!vis && n > 0)) { left = true; return; }
        drawAt(i, cf); n++;
      });
      pool.forEach(function (e) { var op = e.idx === cur ? 1 : 0.5; if (e.op !== op) { e.op = op; e.cv.style.opacity = op; } });
      if (target >= 0 && !fast && (Math.abs(sl - target * sw) < 1.5 || idle > 12)) target = -1;
      if (fast || left || target >= 0) raf = requestAnimationFrame(pump);
    }
    function kick() { if (!raf && active) raf = requestAnimationFrame(pump); }
    function fitName(txt) {
      var el = nameEl; if (!fitW) fitW = el.clientWidth; if (!fitW) return;
      fitCtx.font = '500 17px ' + getComputedStyle(el).fontFamily; var w = fitCtx.measureText(txt).width;
      el.style.fontSize = (w <= fitW ? 17 : Math.max(13, Math.floor(170 * fitW / w) / 10)) + 'px';
    }
    function swatchBg(p) {
      var c = (p && p.swatch || ['#888']).slice(0, 3); if (c.length === 1) return c[0];
      var st = 100 / c.length; return 'linear-gradient(90deg,' + c.map(function (x, i) { return x + ' ' + i * st + '% ' + (i + 1) * st + '%'; }).join(',') + ')';
    }
    function drawRead() {
      var look = ls.a[cur]; if (!look) return;
      var oid = idOf(look.outfit) || look.id.split('.')[0], pid = idOf(look.palette) || look.id.split('.').slice(1).join('.');
      nameEl.textContent = look.name; nameEl.title = look.name; fitName(look.name); colEl.textContent = look.colourName || ''; posEl.textContent = (cur + 1) + ' of ' + N;
      scrub.setAttribute('aria-valuetext', (cur + 1) + ' of ' + N);
      prev.setAttribute('aria-disabled', cur <= 0); next.setAttribute('aria-disabled', cur >= N - 1);
      var out = OUT[oid], cols = out && Array.isArray(out.colours) ? out.colours : [pid];
      if (lastOut !== oid) {
        lastOut = oid; swrow.textContent = '';
        cols.forEach(function (c) { var p = PAL[c]; var b = h('button', { type: 'button', role: 'radio', 'data-v': c, 'aria-checked': 'false', tabindex: '-1', 'aria-label': p ? p.name : c, title: p ? p.name : c, onclick: function () { recolour(c); } }); b.style.background = swatchBg(p); swrow.append(b); });
      }
      Array.from(swrow.children).forEach(function (b) { var on = b.getAttribute('data-v') === pid; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; if (on && swrow.scrollWidth > swrow.clientWidth) { var l = b.offsetLeft, w = b.offsetWidth; if (l < swrow.scrollLeft || l + w > swrow.scrollLeft + swrow.clientWidth) swrow.scrollLeft = l - (swrow.clientWidth - w) / 2; } });
    }
    function setCur(c) {
      cur = c; S.look = ls.a[c].id; drawRead(); if (+scrub.value !== c) scrub.value = c;
      clearTimeout(liveT); liveT = setTimeout(function () { var l = ls.a[cur]; if (l) live.textContent = l.name + ', ' + (l.colourName || ''); }, 350); saveHash();
    }
    function showIndex(i) { // jump with no animation, redrawing the names
      i = clamp(i, 0, N - 1); target = -1; car.scrollLeft = i * geo.sw; lastSl = car.scrollLeft; idle = 2; setCur(i); kick();
    }
    function goTo(i, smooth) {
      i = clamp(i, 0, N - 1); target = i; car.scrollTo({ left: i * geo.sw, behavior: smooth && !reduce.matches ? 'smooth' : 'auto' }); kick();
    }
    function step(d) { var t = clamp((target >= 0 ? target : cur) + d, 0, N - 1); goTo(t, true); }
    function rebuild() {
      ls = lookList(S); N = ls.a.length; releaseAll();
      if (built !== N || cells.childElementCount !== N) { cells.textContent = ''; var fr = document.createDocumentFragment(); for (var i = 0; i < N; i++) fr.append(document.createElement('i')); cells.append(fr); built = N; }
      scrub.max = Math.max(0, N - 1); lastOut = ''; geo.sw = 0; measure(); opts = buildOpts(); ver++;
      showIndex(ls.ix[S.look] === undefined ? 0 : ls.ix[S.look]);
    }
    function recolour(pid) {
      var look = ls.a[cur], oid = idOf(look.outfit) || look.id.split('.')[0], id = oid + '.' + pid; if (id === look.id) return;
      if (FULLIDX[id] === undefined) return; S.look = id;
      if (ls.ix[id] === undefined) { S.fam = ''; rebuild(); syncUI(); } else showIndex(ls.ix[id]);
      var b = swrow.querySelector('[data-v="' + pid + '"]'); if (b) b.focus({ preventScroll: true });
    }
    function filter(g, v) {
      if (S[g] === v) return; var t = {}; t.occ = S.occ; t.cut = S.cut; t.fam = S.fam; t[g] = v; if (!lookList(t).a.length) return;
      S[g] = v;
      var nl = lookList(S); if (nl.ix[S.look] === undefined) S.look = nearestLook(S.look, nl);
      rebuild(); syncUI(); sync();
    }
    /* controls */
    var seg = function (id, list, g) {
      var box2 = $(id), f = radios(box2, list.map(function (L) { return { v: L[0], t: L[1] }; }), function () { return S[g]; }, function (v) { filter(g, v); }, function (b, it) { b.textContent = it.t; });
      return function () { f(); Array.from(box2.children).forEach(function (b) { var t = { occ: S.occ, cut: S.cut, fam: S.fam }; t[g] = b.getAttribute('data-v'); b.setAttribute('aria-disabled', !lookList(t).a.length); }); };
    };
    var syncFo = seg('#oFo', OCCS, 'occ'), syncFu = seg('#oFu', CUTS, 'cut'), syncFr = seg('#oFr', FAMS, 'fam');
    var syncCrop = radios($('#oCrop'), [{ v: 'full', t: 'Full length' }, { v: 'face', t: 'Face' }], function () { return S.crop; }, function (v) { S.crop = v; sync(); }, function (b, it) { b.textContent = it.t; });
    var syncMk = radios($('#oMk'), LK.makeup.filter(function (m) { return MKIDS.indexOf(String(m.id)) >= 0; }).map(function (m) { return { v: String(m.id), m: m }; }), function () { return S.makeup; }, function (v) { S.makeup = v; sync(); },
      function (b, it) { var d = h('span', { class: 'dot2' }); if (it.m.swatch) d.style.background = it.m.swatch; else d.classList.add('bare'); b.append(d, it.m.name); if (it.m.text) b.title = it.m.text; });
    var tone = $('#oTone'), depth = $('#oDepth');
    tone.min = R.highlight.tone[0]; tone.max = R.highlight.tone[1]; depth.min = R.highlight.depth[0]; depth.max = R.highlight.depth[1];
    tone.setAttribute('aria-label', 'Highlight tone'); depth.setAttribute('aria-label', 'Highlight depth');
    tone.addEventListener('input', function () { S.hl = { d: S.hl.d, t: r2(clamp(+tone.value, R.highlight.tone[0], R.highlight.tone[1])), i: S.hl.i }; sync(); });
    depth.addEventListener('input', function () { S.hl = { d: r2(clamp(+depth.value, R.highlight.depth[0], R.highlight.depth[1])), t: S.hl.t, i: S.hl.i }; sync(); });
    function gradient(kind) {
      var lo = kind === 't' ? R.highlight.tone[0] : R.highlight.depth[0], hi = kind === 't' ? R.highlight.tone[1] : R.highlight.depth[1], st = [];
      for (var k = 0; k <= 8; k++) { var v = lo + (hi - lo) * k / 8; st.push(C.highlight(kind === 't' ? S.hl.d : v, kind === 't' ? v : S.hl.t, S.hl.i).hex + ' ' + k * 12.5 + '%'); }
      return 'linear-gradient(90deg,' + st.join(',') + ')';
    }
    function syncShade(x) {
      if (+tone.value !== S.hl.t) tone.value = S.hl.t; if (+depth.value !== S.hl.d) depth.value = S.hl.d;
      var rh = reading(x); $('#oCode').textContent = rh.head; $('#oCode').classList.toggle('long', rh.between); tone.setAttribute('aria-valuetext', x.toneName || rh.words); depth.setAttribute('aria-valuetext', x.depthName || rh.words);
      var k = S.hl.d + ',' + S.hl.i + ',' + S.hl.t; if (k !== lastShade) { lastShade = k; tone.style.setProperty('--g', gradient('t')); depth.style.setProperty('--g', gradient('d')); }
    }
    function syncUI() { syncFo(); syncFu(); syncFr(); syncCrop(); syncMk(); }
    $('#oSurp').addEventListener('click', function () {
      var i = Math.floor(Math.random() * N); if (N > 1 && i === cur) i = (i + 1 + Math.floor(Math.random() * (N - 1))) % N;
      S.makeup = MKIDS[Math.floor(Math.random() * MKIDS.length)]; sync(); showIndex(i);
    });
    prev.addEventListener('click', function () { if (prev.getAttribute('aria-disabled') !== 'true') step(-1); });
    next.addEventListener('click', function () { if (next.getAttribute('aria-disabled') !== 'true') step(1); });
    scrub.addEventListener('input', function () { var v = clamp(+scrub.value, 0, N - 1); target = v; car.scrollLeft = v * geo.sw; kick(); });
    car.addEventListener('scroll', kick, { passive: true });
    car.addEventListener('keydown', function (e) {
      if (e.altKey || e.ctrlKey || e.metaKey) return; var k = e.key;
      if (k === 'ArrowLeft') step(-1); else if (k === 'ArrowRight') step(1); else if (k === 'Home') goTo(0, false); else if (k === 'End') goTo(N - 1, false); else return;
      e.preventDefault();
    });
    track.addEventListener('click', function (e) {
      var i = Math.floor((e.clientX - car.getBoundingClientRect().left + car.scrollLeft - geo.pad) / geo.sw); if (i >= 0 && i < N && i !== cur) goTo(i, true);
    });
    new ResizeObserver(function () { if (!active) return; var c = cur; if (measure()) { fitW = 0; showIndex(c); } }).observe(car);
    new ResizeObserver(function () { fitW = 0; if (active) drawRead(); }).observe($('.otext'));
    return {
      enter: function () { active = true; rebuild(); syncUI(); },
      leave: function () { active = false; if (raf) cancelAnimationFrame(raf); raf = 0; },
      sync: function (b, x) {
        syncShade(x); if (!active) return;
        var s = [b.hex, x.hex, S.skin, S.place, S.amount, S.style, S.light, S.makeup, S.crop].join('|'), before = geo.sw;
        measure(); if (geo.sw !== before) showIndex(cur);
        if (s !== sig) { sig = s; opts = buildOpts(); ver++; kick(); }
        syncUI();
      },
      dbg: { get n() { return N; }, get cur() { return cur; }, get ver() { return ver; }, get list() { return ls.a; }, get geo() { return geo; }, goTo: goTo, showIndex: showIndex, entries: function () { return pool.map(function (e) { return { idx: e.idx, ver: e.ver, vis: e.cv.style.visibility, left: e.cv.style.left, cv: e.cv }; }); }, get target() { return target; } }
    };
  }
  O = LK ? outfits() : null;

  /* ---------- start ---------- */
  var mq = window.matchMedia('(min-width: 900px)');
  function placeTabs() { var t = $('.tabs'); if (mq.matches) $('.panels').prepend(t); else $('#stage').append(t); }
  (mq.addEventListener ? mq.addEventListener('change', placeTabs) : mq.addListener(placeTabs)); placeTabs();
  $('#aboutBtn').addEventListener('click', function () { var o = $('#about').hidden; $('#about').hidden = !o; $('#aboutBtn').setAttribute('aria-expanded', o); });
  new ResizeObserver(function () { if (allLights) later(renderAll); if (hair && !cmp) hair.resize(); ['A', 'B'].forEach(function (k) { if (sideHair[k]) sideHair[k].resize(); }); }).observe($('#pics'));
  window.addEventListener('hashchange', function () { var n = parse(location.hash); if (ser(n) !== ser(S)) { S = n; if (cmp) cmpEnd(true); showTab(S.tab); } });
  window.__cl = { get o() { return O && O.dbg; }, R: R, setAll: setAll, get all() { return allLights; }, get S() { return S; }, parse: parse, ser: ser, specText: specText, makeImage: makeImage, get cmp() { return cmp; }, get mem() { return mem; }, AX: AX };
  showTab(S.tab);
  sync();
})();
