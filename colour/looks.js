'use strict';
/* Colour: the outfits. A tall, abstract fashion figure: brushed blocks of colour and a few broken pen lines, in code only.
   The face is left blank, so it is nobody; makeup is shown as marks of colour. Figure space is 420 by 1000. */
(function (global) {
  var W = 420, H = 1000, INK = '#1c1b1f';
  var lerp = function (a, b, t) { return a + (b - a) * t; }, clamp = function (x, a, b) { return Math.min(b, Math.max(a, x)); };

  /* ---------- colour ---------- */
  function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16) / 255; }); }
  function hex(c) { return '#' + c.map(function (v) { return ('0' + Math.round(clamp(v, 0, 1) * 255).toString(16)).slice(-2); }).join(''); }
  function lum(c) { return 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; }
  function mixc(a, b, t) { return a.map(function (v, i) { return lerp(v, b[i], t); }); }
  var litCache = {};
  /* Every flat goes through the same light as the hair picture. */
  function lit(c, light) {
    var k = light + hex(c); if (litCache[k]) return litCache[k];
    var o = light && light !== 'daylight' && global.Hair && global.Hair.skinIn ? global.Hair.skinIn(c, light) : c; return (litCache[k] = o);
  }

  /* ---------- palettes: a main, b second, c shirt or contrast, d leather ---------- */
  var PAL = [
    ['black', 'All black', 'black', '#1b1c20', '#2a2c32', '#141518', '#111214'],
    ['blackwhite', 'Black and white', 'black', '#1b1c20', '#f2f1ec', '#f2f1ec', '#141518'],
    ['blacksilver', 'Black and silver', 'black', '#1b1c20', '#b9bec6', '#d5d8dd', '#9da3ad'],
    ['blackice', 'Black and ice blue', 'black', '#1b1c20', '#bcd3e4', '#dbe8f1', '#16171a'],
    ['blackcobalt', 'Black and cobalt', 'black', '#1b1c20', '#2447b5', '#e9edf5', '#16171a'],
    ['blackemerald', 'Black and emerald', 'black', '#1b1c20', '#0d6b56', '#e6eeea', '#16171a'],
    ['inkblack', 'Ink and black', 'black', '#1d2640', '#1b1c20', '#cfd6e4', '#141518'],
    ['charcoal', 'Charcoal', 'black', '#3c4047', '#22242a', '#d9dce1', '#17181b'],
    ['navy', 'Navy', 'cool', '#22335c', '#141f3b', '#eef0f4', '#1a1f2e'],
    ['cobalt', 'Cobalt', 'cool', '#2750c4', '#1b2f74', '#eef1f8', '#191d2c'],
    ['ice', 'Ice blue', 'cool', '#b4cee2', '#6f8fae', '#f3f6f8', '#4a5a6d'],
    ['slate', 'Slate blue', 'cool', '#5d7391', '#33435b', '#e7ebf0', '#262d3a'],
    ['teal', 'Teal', 'cool', '#14646b', '#0e3e47', '#e3edec', '#17272b'],
    ['emerald', 'Emerald', 'cool', '#0f7a5e', '#0b4437', '#e8f0ea', '#142621'],
    ['forest', 'Forest', 'cool', '#2c4a3b', '#1d3027', '#e9ebe2', '#1f241f'],
    ['lilac', 'Lilac', 'cool', '#b3a6d6', '#6c5f9c', '#f1eff7', '#453d61'],
    ['violet', 'Violet', 'cool', '#57419c', '#33265f', '#ebe7f5', '#211b35'],
    ['plum', 'Plum', 'cool', '#55274d', '#34172f', '#eee3eb', '#24121f'],
    ['silver', 'Silver grey', 'cool', '#b6bcc5', '#79818d', '#f4f5f6', '#4b515b'],
    ['mint', 'Pale mint', 'cool', '#b5d8cb', '#5b9384', '#f4f7f5', '#35564d'],
    ['white', 'White', 'neutral', '#f3f2ed', '#d4d3ce', '#ffffff', '#3a3b40'],
    ['stone', 'Stone', 'neutral', '#c9c1b2', '#8b8375', '#f5f2ea', '#4c463d'],
    ['grey', 'Mid grey', 'neutral', '#85888d', '#54575d', '#f0f0ee', '#2c2e33'],
    ['camel', 'Camel', 'warm', '#b98d5b', '#1f2024', '#f4efe5', '#4a321f'],
    ['burgundy', 'Burgundy', 'warm', '#6d1c2b', '#3f1019', '#f2e6e3', '#2b0f15'],
    ['chocolate', 'Chocolate', 'warm', '#4e3527', '#2d1f18', '#ecdfd0', '#2a1b13'],
    ['butter', 'Butter yellow', 'warm', '#eeda9a', '#8b7a45', '#fbf6e6', '#5a4b2b'],
    ['rose', 'Dusty pink', 'warm', '#d3a1a4', '#8a5258', '#f8eeec', '#4d2c30']
  ];
  var palettes = PAL.map(function (p) { return { id: p[0], name: p[1], family: p[2], swatch: [p[3], p[4]], a: rgb(p[3]), b: rgb(p[4]), c: rgb(p[5]), d: rgb(p[6]) }; }), palBy = {};
  palettes.forEach(function (p) { palBy[p.id] = p; });
  var DARKDENIM = rgb('#2b3a55'), DENIM = rgb('#5c7898'), BLACKDENIM = rgb('#26272c'), WHITE = rgb('#f5f4f0'), SOLE = rgb('#ecebe6'), METAL = rgb('#c3c7ce');

  /* ---------- makeup ---------- */
  var MK = [
    ['bare', 'Bare', 'Nothing added', null, {}],
    ['soft', 'Soft rose', 'Rose lip, light blush', '#c0707a', { lip: '#c0707a', la: 0.8, blush: '#d9747c', ba: 0.26 }],
    ['nude', 'Nude and liner', 'Beige lip, fine black liner', '#b27e6a', { lip: '#b27e6a', la: 0.85, liner: '#17161a', wing: 0.5 }],
    ['wing', 'Winged liner', 'Black wing, pale lip', '#17161a', { lip: '#c48f86', la: 0.7, liner: '#17161a', wing: 1 }],
    ['red', 'Red lip', 'Blue-red lip, clean eye', '#b3122b', { lip: '#b3122b', la: 1, liner: '#2a2022', wing: 0.25 }],
    ['berry', 'Berry lip', 'Berry lip, berry blush', '#7d1f45', { lip: '#7d1f45', la: 1, blush: '#a83f63', ba: 0.24 }],
    ['darkplum', 'Dark plum lip', 'Near-black plum lip', '#3d1530', { lip: '#3d1530', la: 1, liner: '#17161a', wing: 0.4 }],
    ['smoky', 'Black smoky eye', 'Smudged black eye, nude lip', '#33323a', { lip: '#b0796d', la: 0.75, eye: '#26252c', ea: 0.78, liner: '#111114', wing: 0.35 }],
    ['silver', 'Silver eye', 'Silver lid, pink lip', '#aab4c4', { lip: '#c27c86', la: 0.75, eye: '#c9d3e2', ea: 0.95, liner: '#23252c', wing: 0.5 }],
    ['cobalt', 'Cobalt eye', 'Cobalt lid, bare lip', '#2850c8', { lip: '#bd8478', la: 0.55, eye: '#2850c8', ea: 0.85, liner: '#16204a', wing: 0.6 }],
    ['teal', 'Teal liner', 'Teal wing, soft lip', '#0f7f80', { lip: '#c08078', la: 0.65, liner: '#0c7476', wing: 1.1 }],
    ['violet', 'Violet eye', 'Violet lid, mauve lip', '#7258b8', { lip: '#9a6484', la: 0.8, eye: '#7258b8', ea: 0.75, liner: '#2a2148', wing: 0.4 }],
    ['copper', 'Copper eye', 'Copper lid to echo the hair', '#b8683a', { lip: '#b4705c', la: 0.75, eye: '#b8622e', ea: 0.8, liner: '#3a2116', wing: 0.35 }]
  ];
  var makeup = MK.map(function (m) { return { id: m[0], name: m[1], text: m[2], swatch: m[3] }; }), mkBy = {};
  MK.forEach(function (m) { mkBy[m[0]] = m[4]; });

  /* ---------- curves ---------- */
  function smooth(p, n) {
    if (p.length < 3) return p; n = n || 7; var o = [];
    for (var i = 0; i < p.length - 1; i++) {
      var a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c;
      for (var j = 0; j < n; j++) { var t = j / n, t2 = t * t, t3 = t2 * t, r = []; for (var k = 0; k < b.length; k++) r.push(0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3)); o.push(r); }
    }
    o.push(p[p.length - 1]); return o;
  }
  var rev = function (a) { return a.slice().reverse(); };

  /* ---------- the figure ---------- */
  var SIDE_L = [[150, 170], [172, 160], [215, 171], [250, 178], [288, 182], [325, 173], [362, 167], [402, 168]], SIDE_R = [[146, 248], [166, 258], [215, 251], [250, 243], [288, 236], [325, 246], [362, 255], [402, 254]];
  function at(tab, y) { if (y <= tab[0][0]) return tab[0][1]; for (var i = 1; i < tab.length; i++) if (y <= tab[i][0]) return lerp(tab[i - 1][1], tab[i][1], (y - tab[i - 1][0]) / (tab[i][0] - tab[i - 1][0])); return tab[tab.length - 1][1]; }
  var LEG_L = [[191, 372, 18], [187, 480, 18.5], [180, 632, 12], [175, 712, 12.5], [167, 800, 8.5], [163, 872, 5.8]], LEG_R = [[230, 368, 18], [233, 480, 18.5], [229, 632, 12], [230, 712, 13], [225, 800, 8.5], [222, 876, 5.8]];
  var ARMS = {
    down: [[252, 178, 9.5], [268, 236, 8.5], [275, 292, 7], [283, 350, 6.3], [288, 398, 4.6]],
    hip: [[252, 178, 9.5], [289, 232, 8.5], [313, 280, 7], [287, 318, 6.3], [257, 345, 4.8]],
    pocket: [[252, 178, 9.5], [277, 236, 8.5], [291, 292, 7], [279, 342, 6.3], [244, 388, 4.8]],
    leftdown: [[166, 182, 9.5], [150, 242, 8.5], [143, 298, 7], [135, 356, 6.3], [131, 404, 4.6]],
    leftout: [[166, 182, 9.5], [143, 240, 8.5], [129, 294, 7], [115, 346, 6.3], [104, 392, 4.6]]
  };
  Object.keys(ARMS).forEach(function (k) { ARMS[k].forEach(function (p, i) { p[2] *= [0.86, 0.78, 0.74, 0.66, 0.3][i]; }); });
  [LEG_L, LEG_R].forEach(function (l) { l.forEach(function (p, i) { p[2] *= [1, 0.9, 0.82, 0.8, 0.72, 0.6][i]; }); });
  function tube(pts, u0, u1, ease) {
    var s = smooth(pts, 8), n = s.length - 1, A = [], B = [], i0 = Math.round(u0 * n), i1 = Math.round(u1 * n);
    for (var i = i0; i <= i1; i++) {
      var p = s[i], q = s[Math.min(n, i + 1)], r = s[Math.max(0, i - 1)], dx = q[0] - r[0], dy = q[1] - r[1], L = Math.hypot(dx, dy) || 1, w = p[2] + (ease ? ease((i - i0) / Math.max(1, i1 - i0)) : 0);
      A.push([p[0] - dy / L * w, p[1] + dx / L * w]); B.push([p[0] + dy / L * w, p[1] - dx / L * w]);
    }
    return { a: A, b: B, end: s[i1], dir: s[i1] && s[Math.max(0, i1 - 2)] };
  }

  /* The pose: weight on one leg, so the ribs, hips and knees lean different ways. Every point goes through this. */
  var SWAY = [[0, 0], [118, 0], [175, 7], [290, -4], [365, -24], [450, -22], [650, 0], [880, 20], [1000, 25]], LEAN = [[0, 0], [140, 0], [172, 0.12], [250, 0.05], [300, -0.04], [370, -0.13], [470, -0.07], [640, 0], [1000, 0]];
  function curve(tab, y) { for (var i = 1; i < tab.length; i++) if (y <= tab[i][0]) { var t = clamp((y - tab[i - 1][0]) / (tab[i][0] - tab[i - 1][0]), 0, 1); return lerp(tab[i - 1][1], tab[i][1], t * t * (3 - 2 * t)); } return tab[tab.length - 1][1]; }
  function pose(p) { var x = p[0], y = p[1], out = y > 420 && x < 209 ? -(209 - x) / 46 * Math.pow((y - 420) / 460, 1.4) * 15 : 0; return [x + curve(SWAY, y) + clamp(out * 1.5, -40, 0) + Math.sin(y * 0.043 + x * 0.021) * 1.3, y + (x - 210) * curve(LEAN, y) + Math.sin(x * 0.05) * 1.2]; }

  /* ---------- a pen ---------- */
  function Pen(x, o) {
    var P = this; this.x = x; this.o = o; this.c = function (c) { return lit(c, o.light); };
    this.ink = hex(P.c(rgb(INK))); this.paper = hex(P.c(rgb('#fbfaf6'))); this.warp = true;
  }
  Pen.prototype.trace = function (segs, dx, dy) {
    var x = this.x, first = true; dx = dx || 0; dy = dy || 0; var warp = this.warp && !this.raw;
    segs.forEach(function (s) { s.forEach(function (p) { if (warp) p = pose(p); if (first) { x.moveTo(p[0] + dx, p[1] + dy); first = false; } else x.lineTo(p[0] + dx, p[1] + dy); }); }); x.closePath();
  };
  /* A pen line that swells in the middle and thins at its ends. */
  Pen.prototype.line = function (pts, w, col, keep, corners) {
    var s = corners ? pts : smooth(pts, 7), x = this.x, A = [], B = []; if (this.warp) { if (s.length === 2) s = [s[0], [(s[0][0] + s[1][0]) / 2, (s[0][1] + s[1][1]) / 2], s[1]]; s = s.map(pose); }
    if (col && !keep && w && w < 1.35 && this.warp) return;   // small sewing details are left out
    var n = s.length - 1; if (n < 1) return; w = (w || 1.4) / 2 * (this.o.fine && !keep ? 0.62 : 1);
    for (var i = 0; i <= n; i++) { var q = s[Math.min(n, i + 1)], r = s[Math.max(0, i - 1)], dx = q[0] - r[0], dy = q[1] - r[1], L = Math.hypot(dx, dy) || 1, k = w * (keep === 'brush' ? Math.min(1, 0.3 + i / n * 4) * Math.pow(1 - i / n, 0.35) + 0.08 : keep ? 1 : 0.25 + 0.95 * Math.pow(Math.sin(Math.PI * clamp(i / n, 0.02, 0.98)), 0.8)); A.push([s[i][0] - dy / L * k, s[i][1] + dx / L * k]); B.push([s[i][0] + dy / L * k, s[i][1] - dx / L * k]); }
    x.fillStyle = col || this.ink; x.beginPath(); this.raw = true; this.trace([A, rev(B)]); this.raw = false; x.fill();
  };
  /* A block of brushed colour with no outline: streaks of lighter and darker paint, bare slits where the brush skipped,
     and one loose pen line that does not quite sit on the edge. */
  Pen.prototype.shape = function (segs, col, opt) {
    opt = opt || {}; var x = this.x, P = this, c = P.c(col), dk = lum(col) < 0.24, big = opt.sx === undefined || opt.sx <= -5, skin = col === P.o.skin;
    x.save(); x.globalAlpha = opt.alpha || 1; x.beginPath(); P.trace(segs); x.clip(); x.fillStyle = hex(c); x.beginPath(); P.trace(segs); x.fill();
    if (opt.pattern) opt.pattern(P, c, dk);
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; segs.forEach(function (s) { s.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }); });
    var w = x1 - x0, h = y1 - y0, seed = (segs.length * 37 + Math.round(h + w)) % 97, rnd = function () { seed = (seed * 131 + 47) % 997; return seed / 997; }, a = opt.alpha || 1;
    if (big && h > 60 && !skin) {
      var n = Math.min(9, 3 + Math.round(w / 16)), up = hex(mixc(c, dk ? [0.62, 0.66, 0.78] : [1, 1, 1], dk ? 0.2 : 0.3)), dn = hex(mixc(c, [0.03, 0.03, 0.1], dk ? 0.6 : 0.26));
      for (var i = 0; i < n; i++) { var t = (i + rnd()) / n, X = lerp(x0, x1, t), Y0 = lerp(y0, y1, rnd() * 0.3 - 0.05), Y1 = lerp(y0, y1, 0.6 + rnd() * 0.5), mid = (x0 + x1) / 2; x.globalAlpha = a * (0.35 + rnd() * 0.4); P.line([[lerp(X, mid, 0.3), Y0], [X, (Y0 + Y1) / 2], [lerp(X, mid, -0.14), Y1]], (3 + rnd() * 9) * Math.min(1.5, w / 80), t > 0.55 ? dn : i % 2 ? up : dn, 'brush'); }
      x.globalCompositeOperation = 'destination-out'; x.globalAlpha = 0.9; var sx = lerp(x0, x1, 0.13 + rnd() * 0.12); P.line([[sx + w * 0.1, y0 + h * 0.1], [sx, y0 + h * 0.5], [sx - w * 0.04, y1 - h * 0.02]], Math.min(5, 1.5 + w / 26), '#000', 'brush');
      if (h > 200) { sx = lerp(x0, x1, 0.62); P.line([[sx - w * 0.05, y0 + h * 0.45], [sx, y0 + h * 0.75], [sx + w * 0.03, y1 + 4]], Math.min(3.4, 1 + w / 40), '#000', 'brush'); }
      if (h > 170 && y1 > 560) for (var j = 0; j < 3; j++) { var hx = lerp(x0, x1, [0.08, 0.47, 0.8][j] + rnd() * 0.16), up2 = 20 + rnd() * rnd() * Math.min(190, h * 0.36); x.globalAlpha = 0.95; P.line([[hx, y1 + 12], [hx + 1, y1 - up2 * 0.5], [lerp(hx, (x0 + x1) / 2, 0.06), y1 - up2]], 1.6 + rnd() * w / 30, '#000', 'brush'); }
    } else if (skin && h > 50) { x.globalAlpha = 0.2; x.beginPath(); x.rect(-90, -50, 680, 1150); P.trace(segs, -w * 0.12 - 2, 0); x.fillStyle = hex(mixc(c, [0.1, 0.03, 0.12], 0.7)); x.fill('evenodd'); }
    x.restore();
    if (opt.line !== 0 && !skin && big && h > 90) { var best = null, bl = 0; segs.forEach(function (s) { if (s.quiet || s.length < 8) return; var L = Math.abs(s[s.length - 1][1] - s[0][1]) * (s[0][0] + s[s.length - 1][0] > x0 + x1 ? 1.6 : 1); if (L > bl) { bl = L; best = s; } }); if (best) { var q = best.slice(Math.round(best.length * 0.08), Math.round(best.length * 0.86)).filter(function (_, i) { return i % 5 === 0; }); if (q.length > 2) P.line(q.map(function (p, i) { return [p[0] + 3.5 + 2 * Math.sin(i), p[1]]; }), 1.5); } }
  };
  /* Lines drawn on top of cloth: dark on pale cloth, pale on dark cloth. */
  Pen.prototype.on = function (col, k) { var c = this.c(col); return hex(lum(col) < 0.3 ? mixc(c, [0.86, 0.88, 0.95], k || 0.42) : mixc(c, rgb(INK), k ? k + 0.2 : 0.62)); };

  /* ---------- cloth patterns ---------- */
  var pat = {
    stripe: function (col, gap, w) { return function (P) { for (var y = 176; y < 420; y += gap || 13) P.line([[100, y + 3], [210, y + 5], [330, y]], w || 3.4, hex(P.c(col)), true); }; },
    check: function (col, col2) { return function (P) { var x = P.x; x.globalAlpha = 0.55; for (var i = 60; i < 380; i += 17) P.line([[i, 100], [i - 6, 950]], i % 2 ? 1.2 : 3.2, hex(P.c(i % 2 ? col2 : col)), true); for (var y = 150; y < 950; y += 17) P.line([[40, y + 3], [380, y]], y % 2 ? 3.2 : 1.2, hex(P.c(y % 2 ? col2 : col)), true); x.globalAlpha = 1; }; },
    rib: function (P, c, dk) { P.x.globalAlpha = 0.4; for (var i = 90; i < 340; i += 6.5) P.line([[i, 120], [i + (210 - i) * 0.12, 290], [i, 440]], 1, dk ? '#8d92a0' : hex(mixc(c, [0, 0, 0], 0.4)), true); P.x.globalAlpha = 1; },
    pleat: function (n) { return function (P, c, dk) { for (var i = 1; i < n; i++) { var t = i / n; P.line([[lerp(182, 236, t), 288], [lerp(168, 256, t), 380], [lerp(110, 312, t), 920]], 1.6, dk ? hex(mixc(c, [0.8, 0.84, 0.95], 0.34)) : hex(mixc(c, [0, 0, 0.05], 0.36)), true); } }; },
    sparkle: function (P, c, dk) { var x = P.x, s = 7; for (var i = 0; i < 900; i++) { s = (s * 16807) % 2147483647; var a = 90 + s % 240; s = (s * 16807) % 2147483647; var b = 150 + s % 760, k = s % 5; x.fillStyle = k < 2 ? 'rgba(255,255,255,.8)' : k < 4 ? hex(mixc(c, [1, 1, 1], 0.45)) : hex(mixc(c, [0, 0, 0], 0.4)); x.fillRect(a, b, k === 0 ? 2.4 : 1.5, k === 0 ? 2.4 : 1.5); } },
    sheen: function (P, c) { var k = hex(mixc(c, [1, 1, 1], 0.42)); P.x.globalAlpha = 0.6; P.line([[186, 230], [194, 320], [184, 430], [178, 620], [170, 850]], 7, k); P.line([[214, 330], [218, 470], [212, 700]], 4, k); P.x.globalAlpha = 1; },
    dots: function (col) { return function (P) { var x = P.x; x.fillStyle = hex(P.c(col)); for (var y = 150, r = 0; y < 900; y += 15, r++) for (var i = 90 + (r % 2) * 9; i < 340; i += 18) { x.beginPath(); x.arc(i, y, 2.3, 0, 7); x.fill(); } }; },
    flowers: function (col, col2) { return function (P) { var x = P.x, s = 11; for (var i = 0; i < 150; i++) { s = (s * 16807) % 2147483647; var a = 90 + s % 250; s = (s * 16807) % 2147483647; var b = 160 + s % 740; x.fillStyle = hex(P.c(i % 3 ? col : col2)); for (var j = 0; j < 4; j++) { x.beginPath(); x.arc(a + Math.cos(i + j * 1.57) * 2.7, b + Math.sin(i + j * 1.57) * 2.7, 2.1, 0, 7); x.fill(); } } }; }
  };

  /* ---------- garments ---------- */
  function sideAt(L, y, o) {
    var tab = L ? SIDE_L : SIDE_R, s = L ? -1 : 1, e = o.ease === undefined ? 3 : o.ease, x = at(tab, Math.min(y, 402)), straight = L ? 164 : 256;
    if (o.boxy && y > 205) x = lerp(x, straight, o.boxy);
    return x + s * e;
  }
  /* A tube of cloth on the body from y0 to y1. Below the hip it runs to the hem half-width. */
  function sides(y0, y1, o) {
    var L = [], R = [], ys = [215, 250, 288, 325, 362].filter(function (y) { return y > y0 + 6 && y < y1 - 6; }), cx = o.cx || 208; ys.unshift(y0); if (y1 <= 372) ys.push(y1);
    ys.forEach(function (y) { L.push([sideAt(1, y, o), y]); R.push([sideAt(0, y, o), y]); });
    if (y1 > 372) {
      var hw = o.hem === undefined ? 46 : o.hem, k = o.curve === undefined ? 0.5 : o.curve, m = (362 + y1) / 2, lx = sideAt(1, 362, o), rx = sideAt(0, 362, o);
      if (y0 > 362) { lx = L[0][0]; rx = R[0][0]; }
      /* The hem always clears the leg that steps out. */
      var clear = function (y) { for (var i = 1; i < LEG_L.length; i++) if (y <= LEG_L[i][1]) { var t = (y - LEG_L[i - 1][1]) / (LEG_L[i][1] - LEG_L[i - 1][1]); return lerp(LEG_L[i - 1][0] - LEG_L[i - 1][2], LEG_L[i][0] - LEG_L[i][2], t) - 5; } return 148; };
      var ml = Math.min(lerp(lx, cx - hw, k), clear(m)), mr = lerp(rx, cx + hw, k), h = Math.min(60, (m - 362) * 0.4), q = h / (m - 362); if (y0 < 362) { L.push([lerp(lx, ml, q), 362 + h]); R.push([lerp(rx, mr, q), 362 + h]); }
      L.push([ml, m], [Math.min(cx - hw, clear(y1)), y1]); R.push([mr, m], [cx + hw, y1 - 3]);
    }
    return { L: smooth(L), R: smooth(R) };
  }
  function hemline(a, b, sag, wav) { var n = 6, o = []; for (var i = 0; i <= n; i++) { var t = i / n; o.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t) + Math.sin(Math.PI * t) * (sag === undefined ? 5 : sag) + (wav ? (i % 2 ? wav : -wav) * (i && i < n ? 1 : 0) : 0)]); } return smooth(o, 5); }
  var NECK = {
    crew: [[192, 156], [199, 167], [210, 171], [221, 166], [227, 153]], boat: [[180, 161], [196, 168], [211, 169], [226, 165], [240, 157]], scoop: [[186, 159], [194, 188], [211, 200], [226, 186], [233, 155]],
    v: [[191, 156], [200, 182], [211, 212], [221, 180], [228, 153]], deepv: [[189, 157], [200, 200], [211, 246], [222, 198], [230, 154]], shirt: [[193, 154], [204, 172], [211, 184], [217, 170], [226, 151]], square: [[180, 160], [183, 200], [211, 203], [238, 199], [239, 156]], high: [[195, 150], [204, 156], [211, 157], [218, 155], [225, 148]]
  };
  var straightNeck = { square: 1, v: 1, deepv: 1, shirt: 1 };
  /* Tops and dresses. top: a neckline name, or 'strapless', 'straps', 'halter', 'off', 'one'. */
  Pen.prototype.body = function (o, col) {
    var P = this, y1 = o.to || 372, segs, y0;
    if (NECK[o.top]) {
      var nk = straightNeck[o.top] ? NECK[o.top] : smooth(NECK[o.top], 5), sd = sides(215, y1, o), sh = o.shoulder || 0, a = nk[0], b = nk[nk.length - 1];
      if (o.bare) { segs = [nk, [b, [246, 163]], smooth([[246, 163], [240, 188], sd.R[0]], 5), sd.R, null, rev(sd.L), smooth([sd.L[0], [177, 192], [171, 168]], 5), [[171, 168], a]]; }
      else segs = [nk, smooth([b, [250 + sh, 159 - sh * 0.3], [263 + sh, 171]], 5), [[263 + sh, 171], sd.R[0]], sd.R, null, rev(sd.L), [sd.L[0], [154 - sh, 177]], smooth([[154 - sh, 177], [169 - sh, 163 - sh * 0.3], a], 5)];
      segs[o.bare ? 2 : 2].quiet = !o.bare; segs[o.bare ? 6 : 6].quiet = !o.bare;
      segs[4] = hemline(sd.R[sd.R.length - 1], sd.L[sd.L.length - 1], o.sag, o.wave);
    } else {
      y0 = 206; var s2 = sides(y0, y1, o), l0 = s2.L[0], r0 = s2.R[0], edge;
      if (o.top === 'halter') edge = [smooth([l0, [186, 184], [197, 150]], 5), [[197, 150], [223, 147]], smooth([[223, 147], [235, 182], r0], 5)];
      else if (o.top === 'one') edge = [smooth([l0, [205, 194], [238, 160]], 5), [[238, 160], [254, 165]], smooth([[254, 165], [250, 188], r0], 5)];
      else if (o.top === 'off') edge = [smooth([[150, 200], [180, 200], [211, 208], [240, 197], [268, 190]], 5)];
      else edge = [smooth([l0, [184, 200], [199, 199], [211, 210], [224, 198], [238, 198], r0], 5)];
      segs = edge.concat([s2.R, hemline(s2.R[s2.R.length - 1], s2.L[s2.L.length - 1], o.sag, o.wave), rev(s2.L)]);
      if (o.top === 'straps') { P.line([[190, 202], [184, 176], [182, 164]], 2.4, hex(P.c(col)), true); P.line([[232, 200], [238, 174], [239, 160]], 2.4, hex(P.c(col)), true); }
    }
    P.shape(segs, col, { pattern: o.pattern, alpha: o.alpha, line: o.line });
    var k = P.on(col);
    if (y1 > 372 && !o.plain) { P.line([[lerp(180, 208 - (o.hem || 46), 0.3), 420], [lerp(190, 208 - (o.hem || 46), 0.5), (y1 + 400) / 2], [208 - (o.hem || 46) * 0.62, y1 - 8]], 1.2, k); P.line([[228, 440], [lerp(226, 208 + (o.hem || 46), 0.3), (y1 + 430) / 2], [208 + (o.hem || 46) * 0.42, y1 - 6]], 1.2, k); }
    if (!o.nofold) { var fy = Math.min(y1 - 22, 290); P.line([[sideAt(0, fy, o) - 2, fy - 8], [sideAt(0, fy, o) - 14, fy + 2], [sideAt(0, fy, o) - 30, fy + 5]], 1.2, k); P.line([[sideAt(0, fy, o) - 2, fy + 4], [sideAt(0, fy, o) - 11, fy + 11], [sideAt(0, fy, o) - 20, fy + 13]], 1, k); }
    if (o.bust !== 0 && !o.boxy && y1 > 300) P.line([[sideAt(0, 214, o) - 3, 214], [238, 231], [226, 236]], 1.1, k);
    if (o.neckband) P.line(straightNeck[o.top] ? NECK[o.top] : NECK[o.top].map(function (p) { return [p[0] + (p[0] < 211 ? -2.5 : 2.5) * Math.abs(p[0] - 211) / 18, p[1] + 5]; }), 1.1, k);
  };
  Pen.prototype.roll = function (col) { this.shape([smooth([[197, 134], [195, 146], [190, 160]], 4), smooth([[190, 160], [211, 170], [230, 156]], 4), smooth([[230, 156], [224, 144], [223, 131]], 4), smooth([[223, 131], [210, 138], [197, 134]], 4)], col, { sx: -4 }); this.line([[195, 149], [210, 155], [226, 146]], 1, this.on(col)); };
  Pen.prototype.skirt = function (o, col) {
    var y0 = o.from || 286, sd = sides(y0, o.to, Object.assign({ ease: 2 }, o)), P = this, top = smooth([sd.L[0], [210, y0 + 4], sd.R[0]], 4), a = sd.R[sd.R.length - 1], b = sd.L[sd.L.length - 1], segs = [top, sd.R], k = P.on(col);
    if (o.slit) { segs.push(smooth([a, [234, o.to + 2]], 4), smooth([[234, o.to + 2], [232, (o.to + o.slit) / 2], [226, o.slit]], 5), smooth([[226, o.slit], [218, (o.to + o.slit) / 2], [212, o.to + 3]], 5), hemline([212, o.to + 3], b, 2)); }
    else segs.push(hemline(a, b, o.sag, o.wave));
    segs.push(rev(sd.L)); P.shape(segs, col, { pattern: o.pattern, alpha: o.alpha });
    if (!o.noband) P.line([[sd.L[0][0] + 1, y0 + 9], [210, y0 + 13], [sd.R[0][0] - 1, y0 + 8]], 1.1, k);
    if (!o.pattern && !o.slit) { P.line([[190, 340], [186, (o.to + 330) / 2], [208 - (o.hem || 46) * 0.55, o.to - 8]], 1.2, k); P.line([[228, 330], [232, (o.to + 330) / 2], [208 + (o.hem || 46) * 0.45, o.to - 8]], 1.2, k); }
  };
  Pen.prototype.trousers = function (o, col) {
    var P = this, y0 = o.from || 286, y1 = o.to || 880; P.hemAt = y1 > 862 && o.hem > 12 ? y1 + 4 : 0; var kn = o.knee, hm = o.hem, e = o.ease || 2, k = P.on(col);
    function lx(y) { return at(LEG_L.map(function (p) { return [p[1], p[0]]; }), y); } function rx(y) { return at(LEG_R.map(function (p) { return [p[1], p[0]]; }), y); }
    var Lo = smooth([[sideAt(1, y0, { ease: e }), y0], [sideAt(1, 325, { ease: e }), 325], [sideAt(1, 362, { ease: e }), 362], [lx(480) - 19 - e - (kn - 13) * 0.55, 480], [lx(632) - kn, 632], [lx(760) - lerp(kn, hm, 0.5), 760], [lx(y1) - hm, y1]]);
    var Ro = smooth([[sideAt(0, y0, { ease: e }), y0], [sideAt(0, 325, { ease: e }), 325], [sideAt(0, 362, { ease: e }), 362], [rx(480) + 19 + e + (kn - 13) * 0.55, 480], [rx(632) + kn, 632], [rx(760) + lerp(kn, hm, 0.5), 760], [rx(y1) + hm, y1 + 3]]);
    var li = function (y, w) { return Math.min(lx(y) + w, 209); }, ri = function (y, w) { return Math.max(rx(y) - w, 212); }, cr = o.crotch || 410;
    var Li = smooth([[li(y1, hm), y1 + 2], [li(760, lerp(kn, hm, 0.5)), 760], [li(632, kn), 632], [206, 500], [211, cr]]), Ri = smooth([[211, cr], [215, 500], [ri(632, kn), 632], [ri(760, lerp(kn, hm, 0.5)), 760], [ri(y1, hm), y1 + 4]]);
    P.shape([smooth([Lo[0], [210, y0 + 4], Ro[0]], 4), Ro, smooth([Ro[Ro.length - 1], [rx(y1), y1 + 7], Ri[Ri.length - 1]], 4), rev(Ri), rev(Li), smooth([Li[0], [lx(y1), y1 + 6], Lo[Lo.length - 1]], 4), rev(Lo)], col, { pattern: o.pattern });
    P.line([[Lo[0][0] + 1, y0 + 10], [210, y0 + 14], [Ro[0][0] - 1, y0 + 9]], 1.1, k); P.line([[211, y0 + 13], [212, 350], [210, 392]], 1.1, k);
    if (o.crease) { P.line([[195, y0 + 14], [188, 480], [lx(632), 632], [lx(y1), y1 - 4]], 1.2, k); P.line([[228, y0 + 14], [234, 480], [rx(632), 632], [rx(y1), y1 - 4]], 1.2, k); }
    if (o.jeans) { P.line([[Lo[0][0] + 3, y0 + 14], [184, 318], [172, 332]], 1.1, k); P.line([[Ro[0][0] - 3, y0 + 14], [237, 316], [250, 328]], 1.1, k); P.line([[lx(y1) - hm + 1, y1 - 7], [lx(y1) + hm - 2, y1 - 5]], 1, k); P.line([[rx(y1) - hm + 2, y1 - 4], [rx(y1) + hm - 1, y1 - 5]], 1, k); }
    if (o.cargo) { P.line([[lx(560) - 20, 540], [lx(560) - 2, 545], [lx(600) - 2, 604], [lx(600) - 19, 600]], 1.3, k); P.line([[rx(560) + 20, 538], [rx(560) + 3, 543], [rx(600) + 3, 602], [rx(600) + 19, 598]], 1.3, k); }
    P.line([[206, 636], [lx(640) + 3, 646], [lx(640) - 4, 645]], 1.1, k); P.line([[250, 372], [236, 392], [222, 402]], 1.2, k); P.line([[172, 384], [186, 398], [202, 404]], 1.1, k);
  };
  Pen.prototype.sleeves = function (to, ease, col, o) {
    var P = this; o = o || {}; var fn = typeof ease === 'function' ? ease : function () { return ease; };
    [P.armL, P.armR].forEach(function (arm, i) {
      if (o.only !== undefined && o.only !== i) return;
      var t = tube(arm, o.from || 0, to, function (u) { return fn(u) * 0.82 * Math.min(1, 0.15 + u * 3) + 0.9; }), n = t.a.length - 1, cap = o.from ? [t.b[0], t.a[0]] : smooth([t.b[0], [arm[0][0] + (i ? -4 : 4), arm[0][1] - 9], t.a[0]], 5);
      if (!o.alpha && !o.from) P.blob(arm[0][0] + (i ? -2 : 2), arm[0][1] + 1, 9.5 + fn(0.2) * 0.55, hex(P.c(col)));
      P.shape([cap, t.a, smooth([t.a[n], [(t.a[n][0] + t.b[n][0]) / 2, (t.a[n][1] + t.b[n][1]) / 2 + 3], t.b[n]], 4), rev(t.b)], col, { sx: -4, pattern: o.pattern, alpha: o.alpha, line: 1.6 });
      var k = P.on(col); if (o.cuff && n > 3) P.line([t.a[n - 2], t.b[n - 2]], 1.2, k); if (to > 0.6) { var m = Math.round(n * 0.62); P.line([t.b[m], [(t.a[m][0] + t.b[m][0]) / 2, t.a[m][1] + 4], [(t.a[m][0] * 2 + t.b[m][0]) / 3, t.a[m][1] + 1]], 1.1, k); }
    });
  };
  /* Jackets and coats: two fronts that hang open, with the back showing behind. */
  Pen.prototype.coatBack = function (o, col) { if (o.to < 400) return; var s = sides(300, o.to - 6, o); this.shape([[s.L[0], s.R[0]], s.R, hemline(s.R[s.R.length - 1], s.L[s.L.length - 1], 2), rev(s.L)], mixc(col, [0, 0, 0], 0.42), { sx: 0 }); };
  Pen.prototype.coat = function (o, col) {
    var P = this, sh = (o.shoulder === undefined ? 4 : o.shoulder) * (o.shoulder < 0 ? 1 : 0.35), sd = sides(215, o.to, o), k = P.on(col), gap = o.gap === undefined ? 10 : o.gap, bt = o.button || 292, Lb = sd.L[sd.L.length - 1], Rb = sd.R[sd.R.length - 1], v = o.v || bt;
    var eR = o.closed ? 206 : 211 + gap * 0.5, eL = o.closed ? 214 : 211 - gap * 0.5, flare = o.closed ? 0 : (o.to - bt) * 0.05 + gap * 0.5;
    var Rf = [[227, 152], [eR + 8, lerp(152, v, 0.6)], [eR, v], [eR + flare, o.to + 1]], Lf = [[192, 155], [eL - 8, lerp(155, v, 0.6)], [eL, v], [eL - flare, o.to + 3]];
    if (o.closed && (o.zip || o.v < 200)) { Rf = [[200, 158], [207, 250], [208, o.to + 1]]; Lf = [[214, 158], [214, 250], [214, o.to + 2]]; } else if (o.zip) { Rf = [[228, 152], [eR + 5, 230], [eR + flare, o.to + 1]]; Lf = [[191, 155], [eL - 5, 230], [eL - flare, o.to + 3]]; }
    var right = [smooth([[227, 152], [250 + sh, 158 - sh * 0.4], [262 + sh, 172]], 5), [[262 + sh, 172], sd.R[0]], sd.R, hemline(Rb, Rf[Rf.length - 1], 2), rev(smooth(Rf))], left = [smooth([[192, 155], [169 - sh, 162 - sh * 0.4], [156 - sh, 178]], 5), [[156 - sh, 178], sd.L[0]], sd.L, hemline(Lb, Lf[Lf.length - 1], 2), rev(smooth(Lf))];
    right[1].quiet = left[1].quiet = true;
    var order = [[right, -7], [left, -6]]; order.forEach(function (z) { P.shape(z[0], col, { pattern: o.pattern, sx: z[1], gap: z[1] === -7 ? 2 : 3.6 }); });
    var lap = o.lapelCol || col;
    if (o.lapel === 'notch' || o.lapel === 'peak') {
      var pk = o.lapel === 'peak' ? -8 : 0, m = lerp(155, v, 0.36);
      P.shape([[[227, 151], [240, 170]], [[240, 170], [233, 176], [246, m + 6 + pk]], [[246, m + 6 + pk], [eR, v]], smooth([[eR, v], [221, 184], [227, 151]], 5)], lap, { sx: -3, line: 1.3 });
      P.shape([[[192, 154], [179, 174]], [[179, 174], [187, 180], [174, m + 9 + pk]], [[174, m + 9 + pk], [eL, v]], smooth([[eL, v], [199, 186], [192, 154]], 5)], lap, { sx: -3, line: 1.3 });
      if (lum(col) < 0.3) { P.line([[240, 170], [233, 176], [246, m + 6 + pk], [eR + 1, v]], 1.5, k); P.line([[179, 174], [187, 180], [174, m + 9 + pk], [eL - 1, v]], 1.5, k); }
    } else if (o.lapel === 'shawl') { P.shape([smooth([[227, 151], [243, 190], [eR, v]], 6), smooth([[eR, v], [221, 184], [227, 151]], 5)], lap, { sx: -3, line: 1.3 }); P.shape([smooth([[192, 154], [177, 194], [eL, v]], 6), smooth([[eL, v], [199, 186], [192, 154]], 5)], lap, { sx: -3, line: 1.3 }); }
    else if (o.lapel === 'moto') { P.shape([[[227, 150], [246, 172], [236, 214], [eR + 4, 236]], smooth([[eR + 4, 236], [222, 186], [227, 150]], 5)], lap, { sx: -3, line: 1.3 }); P.shape([[[192, 153], [172, 177], [184, 218], [eL - 4, 238]], smooth([[eL - 4, 238], [198, 188], [192, 153]], 5)], lap, { sx: -3, line: 1.3 }); P.line([[246, 172], [236, 214]], 1.3, k); P.line([[172, 177], [184, 218]], 1.3, k); P.line([[eR + 6, 240], [eR + flare + 5, o.to - 4]], 1.6, hex(P.c(METAL)), true); P.line([[238, 262], [246, 280]], 1.6, hex(P.c(METAL)), true); }
    else if (o.lapel === 'collar') { P.shape([[[226, 148], [243, 166], [230, 184], [217, 166]]], lap, { sx: -2, line: 1.3 }); P.shape([[[193, 151], [177, 171], [191, 188], [204, 169]]], lap, { sx: -2, line: 1.3 }); if (lum(col) < 0.3) { P.line([[243, 166], [230, 184], [217, 166]], 1.5, k); P.line([[177, 171], [191, 188], [204, 169]], 1.5, k); } }
    else if (o.lapel === 'funnel') { P.shape([smooth([[194, 137], [190, 150], [186, 164]], 4), smooth([[186, 164], [211, 176], [234, 160]], 4), smooth([[234, 160], [228, 146], [225, 134]], 4), smooth([[225, 134], [210, 142], [194, 137]], 4)], lap, { sx: -4 }); if (lum(col) < 0.3) P.line([[186, 164], [211, 176], [234, 160]], 1.2, k); }
    if (lum(col) < 0.3) { P.line(Rf, 1.4, k); if (!o.closed) P.line(Lf, 1.4, k); }
    if (o.buttons) for (var i = 0; i < o.buttons; i++) { var y = bt + 4 + i * (o.bgap || 26); [o.db ? -11 : 0, o.db ? 13 : null].forEach(function (d) { if (d === null) return; P.dot(eL + d - (o.db ? 0 : 5), y, 2.3, o.btnCol ? hex(P.c(o.btnCol)) : k); }); }
    if (o.pockets) { var py = o.pockets; P.line([[sideAt(1, py, o) + 7, py + 3], [sideAt(1, py, o) + 27, py]], 1.8, k); P.line([[sideAt(0, py, o) - 7, py], [sideAt(0, py, o) - 27, py - 2]], 1.8, k); }
    if (o.belt) { P.shape([[[sideAt(1, 290, o) - 1, 283], [211, 289], [sideAt(0, 288, o) + 1, 281]], [[sideAt(0, 288, o) + 1, 293], [211, 301], [sideAt(1, 290, o) - 1, 295]]], o.beltCol || col, { sx: -3 }); P.line([[204, 296], [196, 330], [200, 366]], 4, hex(P.c(o.beltCol || col)), true); P.line([[205, 294], [217, 300]], 5, k); }
  };
  Pen.prototype.blob = function (a, b, r, col) { var p = pose([a, b]); this.x.fillStyle = col; this.x.beginPath(); this.x.arc(p[0], p[1], r, 0, 7); this.x.fill(); };
  Pen.prototype.dot = function (a, b, r, col) { if (this.warp && r < 2.5) return; if (this.warp) { var p = pose([a, b]); a = p[0]; b = p[1]; } this.x.fillStyle = col; this.x.beginPath(); this.x.arc(a, b, r, 0, 7); this.x.fill(); };
  Pen.prototype.collar = function (col, tie) { this.shape([[[194, 151], [180, 166], [196, 181], [209, 168]]], col, { sx: -2, line: 1.2 }); this.shape([[[225, 148], [239, 162], [226, 178], [212, 167]]], col, { sx: -2, line: 1.2 }); if (tie) this.shape([[[206, 168], [216, 167], [214, 178], [219, 270], [212, 282], [205, 271], [209, 178]]], tie, { sx: -2, line: 1.2 }); };
  Pen.prototype.placket = function (y0, y1, col) { var k = this.on(col); this.line([[211, y0], [211, y1]], 1, k); for (var y = y0 + 12; y < y1 - 4; y += 22) this.dot(213.5, y, 1.5, k); };
  Pen.prototype.belt = function (y, col, metal) { this.shape([[[sideAt(1, y, {}) - 1, y - 4], [210, y + 1], [sideAt(0, y, {}) + 1, y - 5]], [[sideAt(0, y, {}) + 1, y + 5], [210, y + 11], [sideAt(1, y, {}) - 1, y + 6]]], col, { sx: -2, line: 1.2 }); };
  Pen.prototype.scarf = function (col, pattern) { this.shape([smooth([[186, 142], [181, 160], [196, 180], [218, 182], [238, 164], [231, 140]], 5), smooth([[231, 140], [211, 152], [186, 142]], 4)], col, { pattern: pattern, sx: -5 }); this.shape([smooth([[214, 176], [222, 230], [220, 318]], 5), [[220, 318], [240, 315]], smooth([[240, 315], [241, 230], [232, 170]], 5)], col, { pattern: pattern, sx: -4 }); var k = this.on(col); this.line([[190, 156], [208, 168], [230, 158]], 1.1, k); for (var i = 0; i < 5; i++) this.line([[222 + i * 4, 316], [221 + i * 4.2, 328]], 1.2, hex(this.c(col)), true); };
  Pen.prototype.cape = function (o, col) { this.shape([smooth([[192, 155], [150, 178], [122, 260], [112, o.to]], 6), hemline([112, o.to], [306, o.to - 6], 10), smooth([[306, o.to - 6], [296, 250], [268, 174], [227, 152]], 6), smooth([[227, 152], [211, 170], [192, 155]], 4)], col, o); var k = this.on(col); this.line([[211, 170], [210, 260], [207, o.to + 6]], 1.3, k); this.line([[160, 210], [146, 300], [142, o.to - 4]], 1.1, k); this.line([[262, 200], [272, 290], [276, o.to - 6]], 1.1, k); };

  /* ---------- shoes, bags, jewellery ---------- */
  Pen.prototype.legs = function (tights, alpha, from) {
    var P = this; [LEG_R, LEG_L].forEach(function (l) { var t = tube(l, from || 0, 1); P.shape([t.a, rev(t.b)], P.o.skin, { sx: -4, line: 1.3 }); if (tights) P.shape([t.a, rev(t.b)], tights, { sx: -4, line: 1.2, alpha: alpha || 1 }); });
  };
  /* Shoes are single marks: a blade for a heel, a wedge for a flat, a block for a boot. */
  Pen.prototype.shoes = function (kind, col) {
    var P = this, x0 = P.x, c = hex(P.c(col)); if (P.hemAt) { x0.save(); x0.beginPath(); x0.rect(-90, P.hemAt, 680, 300); x0.clip(); }
    [[222, 876, 1, LEG_R], [163, 872, -1, LEG_L]].forEach(function (f) {
      var x = f[0], y = f[1], s = f[2], q = function (a, b) { return [x + a * s, y + b]; }, skin = hex(P.c(P.tights || P.o.skin)), poly = function (pts, col2) { x0.fillStyle = col2 || c; x0.beginPath(); P.trace([smooth(pts, 6)]); x0.fill(); };
      if (kind === 'pump' || kind === 'sandal') { poly([q(-4, -8), q(-5, 24), q(0, 52), q(5, 24), q(4, -8)], skin); poly(kind === 'pump' ? [q(-6, 20), q(-5, 42), q(1, 66), q(7, 40), q(6, 24), q(0, 36), q(-6, 20)] : [q(-6, 34), q(0, 62), q(6, 32), q(1, 48), q(-6, 34)]); P.line([q(-5, 12), q(-6, 36), q(-5, 60)], 2.2, c, true); if (kind === 'sandal') P.line([q(-6, 6), q(0, 9), q(6, 5)], 2.2, c, true); }
      else if (kind === 'ballet' || kind === 'loafer') { poly([q(-4, -8), q(-5, 20), q(0, 34), q(5, 20), q(4, -8)], skin); poly([q(-7, 14), q(-8, 32), q(0, 46), q(9, 32), q(8, 13), q(1, 24), q(-7, 14)]); }
      else if (kind === 'trainer') { poly([q(-6, -6), q(-10, 20), q(-12, 42), q(0, 45), q(13, 42), q(10, 18), q(6, -6)]); P.line([q(-12, 44), q(0, 46), q(14, 44)], 2.2, hex(P.c(mixc(col, [0.2, 0.2, 0.25], 0.5))), true); }
      else if (kind === 'kneeboot') { var t = tube(f[3], 0.56, 1, function () { return 3; }); x0.fillStyle = c; x0.beginPath(); P.trace([t.a, rev(t.b)]); x0.fill(); poly([q(-6, -8), q(-6, 30), q(1, 66), q(8, 32), q(6, -8)]); P.line([q(-5, 14), q(-6, 38), q(-5, 60)], 2.6, c, true); }
      else if (kind === 'heelboot') { poly([q(-7, -42), q(-6, 0), q(-7, 30), q(1, 66), q(9, 34), q(6, 0), q(7, -42)]); P.line([q(-5, 14), q(-6, 38), q(-5, 60)], 2.6, c, true); }
      else { poly([q(-9, -52), q(-8, 0), q(-13, 34), q(-13, 48), q(0, 50), q(15, 48), q(13, 28), q(8, 0), q(9, -52)]); }
      if (kind === 'kneeboot' || kind === 'chunky' || kind === 'heelboot') P.line([q(-2, kind === 'kneeboot' ? -180 : -40), q(-2, -10), q(-4, 26)], 2.4, hex(mixc(P.c(col), [0.75, 0.78, 0.86], 0.28)), 'brush');
    });
    if (P.hemAt) x0.restore();
  };
  Pen.prototype.bag = function (kind, col) {
    var P = this, h = P.armL[4], x = h[0], y = h[1], k = P.on(col);
    if (kind === 'tote') { P.line([[x - 14, y + 62], [x - 4, y + 18], [x + 12, y + 62]], 2.4, hex(P.c(col)), true); P.shape([[[x - 32, y + 58], [x + 28, y + 60]], [[x + 28, y + 60], [x + 24, y + 134]], [[x + 24, y + 134], [x - 28, y + 132]], [[x - 28, y + 132], [x - 32, y + 58]]], col, { sx: -5 }); }
    else if (kind === 'mini') { P.line([[x - 15, y + 50], [x - 2, y + 18], [x + 13, y + 50]], 2.2, hex(P.c(col)), true); P.shape([smooth([[x - 20, y + 48], [x - 1, y + 46], [x + 18, y + 48]], 4), smooth([[x + 18, y + 48], [x + 22, y + 72], [x + 17, y + 84]], 4), smooth([[x + 17, y + 84], [x - 1, y + 87], [x - 19, y + 84]], 4), smooth([[x - 19, y + 84], [x - 24, y + 72], [x - 20, y + 48]], 4)], col, { sx: -4 }); P.dot(x - 1, y + 64, 2.6, hex(P.c(METAL))); }
    else if (kind === 'clutch') { P.shape([[[x - 22, y + 10], [x + 26, y + 4], [x + 28, y + 32], [x - 19, y + 38], [x - 22, y + 10]]], col, { sx: -4 }); P.line([[x - 21, y + 15], [x + 4, y + 24], [x + 26, y + 9]], 1.2, k); }
    else if (kind === 'cross') { P.line([[234, 158], [206, 250], [166, 352]], 2.4, hex(P.c(col)), true); P.shape([[[146, 346], [184, 350]], [[184, 350], [182, 384]], [[182, 384], [148, 381]], [[148, 381], [146, 346]]], col, { sx: -4 }); P.line([[147, 358], [165, 366], [183, 361]], 1.2, k); }
  };
  Pen.prototype.necklace = function (col, long) { var c = hex(this.c(col || METAL)); if (long) { this.line([[195, 156], [201, 210], [211, 246], [221, 208], [226, 153]], 1.1, c, true); this.dot(211, 249, 3.4, c); } else { this.line([[196, 153], [203, 165], [211, 169], [218, 164], [224, 150]], 2, c, true); } };
  Pen.prototype.gloves = function (col, to) { var P = this; [P.armL, P.armR].forEach(function (a) { var t = tube(a, to || 0.5, 1, function () { return 1.4; }); P.shape([t.a, rev(t.b)], col, { sx: -3, line: 1.3 }); }); P.gloved = col; };

  /* ---------- wardrobe ---------- */
  var B = ['black', 'blackwhite', 'blacksilver', 'blackice', 'blackcobalt', 'blackemerald', 'inkblack', 'charcoal'];
  var COOL = ['navy', 'cobalt', 'ice', 'slate', 'teal', 'emerald', 'forest', 'lilac', 'violet', 'plum', 'silver', 'mint'];
  /* 'Black and emerald' has to show its emerald. */
  function two(p) { return p.family === 'black' && ['black', 'inkblack', 'charcoal'].indexOf(p.id) < 0; }
  function set() { return Array.prototype.concat.apply([], arguments); }
  var EVERY = set('black', 'charcoal', 'navy', 'slate', 'ice', 'teal', 'forest', 'lilac', 'cobalt', 'white', 'grey', 'stone', 'burgundy'), GOWN = set('black', 'inkblack', 'navy', 'cobalt', 'teal', 'emerald', 'violet', 'plum', 'silver', 'ice', 'lilac', 'burgundy', 'charcoal'), SUIT = set('black', 'charcoal', 'inkblack', 'navy', 'slate', 'forest', 'plum', 'silver', 'ice', 'cobalt', 'white', 'stone', 'burgundy'), CO = set('black', 'blackwhite', 'charcoal', 'navy', 'slate', 'ice', 'teal', 'forest', 'plum', 'camel', 'stone', 'grey', 'chocolate');
  var DUO = set('blackwhite', 'blackice', 'blackcobalt', 'blackemerald', 'blacksilver', 'navy', 'slate', 'teal', 'lilac', 'plum', 'mint', 'grey', 'rose');
  /* id, name, occasion, cut, colours, arm pose, drawing */
  var D = 'dressed', E = 'everyday', F = 'femme', N = 'neutral', OUT = [
    ['tee', 'T-shirt and straight jeans', E, N, EVERY, 'pocket', function (g, p) { g.trousers({ knee: 17, hem: 16, to: 868, jeans: 1 }, lum(p.a) < 0.3 ? DENIM : DARKDENIM); g.shoes('trainer', WHITE, p.a); g.body({ top: 'crew', to: 340, ease: 6, boxy: 0.6, neckband: 1 }, p.a); g.sleeves(0.34, 5, p.a, { cuff: 1 }); }],
    ['breton', 'Striped top and wide jeans', E, N, ['black', 'navy', 'cobalt', 'slate', 'teal', 'emerald', 'violet', 'plum', 'burgundy', 'charcoal'], 'pocket', function (g, p) { var s = pat.stripe(p.a); g.trousers({ knee: 25, hem: 32, to: 890, jeans: 1, ease: 3 }, DARKDENIM); g.body({ top: 'boat', to: 330, ease: 4, boxy: 0.4, pattern: s }, WHITE); g.sleeves(0.8, 3, WHITE, { pattern: s }); g.shoes('ballet', p.d); g.trousersHem = 1; }],
    ['knitjeans', 'Roll-neck and black jeans', E, N, set(EVERY, 'camel'), 'down', function (g, p) { g.trousers({ knee: 14, hem: 11, to: 862, jeans: 1 }, BLACKDENIM); g.shoes('chunky', p.d); g.body({ top: 'high', to: 362, ease: 9, boxy: 0.8, pattern: pat.rib }, p.a); g.sleeves(0.97, 5, p.a, { cuff: 1 }); g.roll(p.a); }],
    ['shirt', 'Big shirt and slim trousers', E, N, set('white', 'ice', 'blackwhite', 'black', 'slate', 'navy', 'cobalt', 'lilac', 'mint', 'silver', 'forest', 'rose'), 'hip', function (g, p) { g.trousers({ knee: 14, hem: 11, to: 850 }, lum(p.a) < 0.3 ? p.b : BLACKDENIM); g.shoes('loafer', p.d); g.body({ top: 'shirt', to: 415, ease: 9, boxy: 0.9, hem: 52, plain: 1 }, p.a); g.placket(186, 412, p.a); g.sleeves(0.86, 7, p.a, { cuff: 1 }); g.collar(p.a); }],
    ['hoodie', 'Hooded top and joggers', E, N, set('black', 'charcoal', 'grey', 'navy', 'slate', 'forest', 'lilac', 'ice', 'plum', 'stone', 'mint'), 'pocket', function (g, p) { g.trousers({ knee: 20, hem: 10, to: 862, ease: 5 }, p.b); g.shoes('trainer', WHITE, p.a); g.body({ top: 'crew', to: 372, ease: 12, boxy: 1, shoulder: 5 }, p.a); g.sleeves(0.97, function (u) { return 9 - 5 * u; }, p.a, { cuff: 1 }); var k = g.on(p.a); g.shape([smooth([[184, 160], [178, 146], [196, 138]], 5), smooth([[196, 138], [211, 176], [226, 135]], 6), smooth([[226, 135], [243, 144], [236, 158]], 5), smooth([[236, 158], [211, 186], [184, 160]], 5)], p.a, { sx: -4 }); g.line([[204, 178], [202, 224]], 1.7, k, true); g.line([[217, 177], [219, 220]], 1.7, k, true); g.line([[184, 334], [192, 306], [230, 304], [238, 331]], 1.3, k); }],
    ['blazerjeans', 'Blazer, T-shirt and jeans', E, N, CO, 'pocket', function (g, p) { var o = { to: 412, ease: 9, boxy: 0.5, hem: 54, lapel: 'notch', gap: 26, button: 300, shoulder: 7, pockets: 350 }; g.trousers({ knee: 17, hem: 17, to: 866, jeans: 1 }, DENIM); g.shoes('loafer', p.d); g.body({ top: 'crew', to: 350, ease: 3 }, p.c); g.coat(o, p.a); g.sleeves(0.92, 5.5, p.a); }],
    ['leather', 'Leather jacket and slip skirt', E, F, set('black', 'blackice', 'blacksilver', 'blackemerald', 'blackcobalt', 'lilac', 'teal', 'plum', 'mint', 'rose', 'slate'), 'down', function (g, p) { var s = p.id === 'black' ? p.b : lum(p.a) < 0.15 ? p.b : p.a; g.legs(); g.shoes('chunky', p.d); g.skirt({ to: 760, hem: 50, curve: 0.25, pattern: pat.sheen }, s); g.body({ top: 'crew', to: 330, ease: 2 }, lum(s) < 0.3 ? rgb('#8f939c') : BLACKDENIM); g.coat({ to: 322, ease: 7, lapel: 'moto', zip: 1, gap: 24, shoulder: 4 }, rgb('#1b1c20')); g.sleeves(0.95, 4, rgb('#1b1c20'), { cuff: 1 }); }],
    ['trench', 'Trench coat and slim trousers', E, N, set('stone', 'black', 'navy', 'slate', 'charcoal', 'forest', 'ice', 'camel', 'plum', 'silver'), 'pocket', function (g, p) { var o = { to: 690, ease: 9, hem: 74, lapel: 'notch', gap: 12, button: 262, v: 250, shoulder: 5, buttons: 2, db: 1, bgap: 60, belt: 1, pockets: 360 }; g.coatBack(o, p.a); g.trousers({ knee: 13, hem: 11, to: 860 }, BLACKDENIM); g.shoes('loafer', p.d); g.body({ top: 'high', to: 330, ease: 2 }, p.c); g.roll(p.c); g.coat(o, p.a); g.sleeves(0.95, 6, p.a, { cuff: 1 }); }],
    ['longcoat', 'Long coat, knit and wide trousers', E, N, CO, 'pocket', function (g, p) { var o = { to: 760, ease: 10, hem: 70, boxy: 0.4, lapel: 'notch', gap: 34, button: 300, shoulder: 7, pockets: 372 }; g.coatBack(o, p.a); g.trousers({ knee: 24, hem: 28, to: 892, crease: 1 }, p.b); g.shoes('trainer', WHITE); g.body({ top: 'high', to: 335, ease: 3, pattern: pat.rib }, p.c); g.roll(p.c); g.coat(o, p.a); g.sleeves(0.95, 6, p.a); }],
    ['puffer', 'Short puffer and leggings', E, N, set('black', 'blacksilver', 'charcoal', 'navy', 'cobalt', 'ice', 'emerald', 'lilac', 'silver', 'mint', 'teal'), 'pocket', function (g, p) { g.trousers({ knee: 12.5, hem: 8, to: 862, ease: 1 }, BLACKDENIM); g.shoes('chunky', p.d); var c = p.id === 'blacksilver' ? p.b : p.a; g.coat({ to: 344, ease: 17, boxy: 1, lapel: 'funnel', closed: 1, zip: 1, shoulder: 9 }, c); g.sleeves(0.96, 11, c, { cuff: 1 }); var k = g.on(c); [206, 238, 270, 304].forEach(function (y) { g.line([[152, y + 4], [180, y + 9], [211, y + 4], [240, y + 7], [268, y]], 1.5, k); }); g.line([[211, 172], [211, 346]], 1.5, k, true); }],
    ['denimjacket', 'Denim jacket and midi dress', E, F, set('black', 'navy', 'ice', 'teal', 'forest', 'lilac', 'plum', 'white', 'violet', 'burgundy', 'rose'), 'down', function (g, p) { g.legs(); g.shoes('trainer', WHITE); g.body({ top: 'scoop', to: 740, ease: 2, hem: 82, curve: 0.45, pattern: pat.flowers(p.c, p.b) }, p.a); g.coat({ to: 318, ease: 8, lapel: 'collar', zip: 1, gap: 30, boxy: 0.4 }, DENIM); g.sleeves(0.9, 5, DENIM, { cuff: 1 }); }],
    ['shirtdress', 'Belted shirt dress', E, F, set('black', 'navy', 'slate', 'ice', 'cobalt', 'forest', 'teal', 'white', 'lilac', 'stone', 'mint', 'charcoal'), 'hip', function (g, p) { g.legs(); g.shoes('loafer', p.d); g.body({ top: 'shirt', to: 690, ease: 4, hem: 76, curve: 0.5 }, p.a); g.placket(186, 684, p.a); g.belt(290, p.d); g.sleeves(0.6, 5, p.a, { cuff: 1 }); g.collar(p.a); }],
    ['pinafore', 'Pinafore, roll-neck and tights', E, F, set('black', 'blackwhite', 'charcoal', 'navy', 'forest', 'plum', 'teal', 'grey', 'burgundy', 'violet', 'inkblack'), 'down', function (g, p) { g.tights = rgb('#1f2025'); g.legs(g.tights, 0.94); g.shoes('chunky', p.d); var kn = lum(p.a) < 0.2 ? (p.id === 'black' ? rgb('#5a5e68') : p.c) : p.c; g.body({ top: 'high', to: 330, ease: 2, pattern: pat.rib }, kn); g.sleeves(0.96, 2.6, kn, { cuff: 1 }); g.roll(kn); g.body({ top: 'square', bare: 1, to: 545, ease: 4, hem: 66, curve: 0.55 }, p.a); }],
    ['knitdress', 'Knitted column dress and boots', E, F, set('black', 'charcoal', 'navy', 'slate', 'teal', 'forest', 'plum', 'silver', 'grey', 'ice', 'camel', 'chocolate'), 'down', function (g, p) { g.legs(); g.shoes('heelboot', p.d); g.body({ top: 'high', to: 790, ease: 3, hem: 42, pattern: pat.rib }, p.a); g.sleeves(0.98, 2.6, p.a); g.roll(p.a); }],
    ['pleated', 'Pleated skirt and fine knit', E, F, DUO, 'hip', function (g, p) { g.legs(); g.shoes('loafer', p.d); g.skirt({ to: 742, hem: 88, curve: 0.45, pattern: pat.pleat(11), wave: 2 }, p.a); g.body({ top: 'crew', to: 306, ease: 3, neckband: 1 }, two(p) || lum(p.b) >= 0.3 ? p.b : p.c); g.sleeves(0.94, 3, two(p) || lum(p.b) >= 0.3 ? p.b : p.c, { cuff: 1 }); g.bag('mini', p.d); }],
    ['miniboots', 'Mini skirt, knit and tall boots', E, F, set('black', 'charcoal', 'navy', 'plum', 'forest', 'teal', 'lilac', 'grey', 'burgundy', 'chocolate', 'ice'), 'down', function (g, p) { g.tights = rgb('#26272d'); g.legs(g.tights, 0.9); g.shoes('kneeboot', p.d); g.skirt({ to: 452, hem: 52, curve: 0.5 }, p.b); g.body({ top: 'crew', to: 330, ease: 9, boxy: 0.7, neckband: 1, pattern: pat.rib }, p.a); g.sleeves(0.97, function (u) { return 5 + 5 * Math.sin(u * 3); }, p.a, { cuff: 1 }); }],
    ['cargos', 'Vest top and cargo trousers', E, N, set('black', 'blackwhite', 'charcoal', 'forest', 'slate', 'navy', 'silver', 'stone', 'grey', 'ice', 'plum'), 'pocket', function (g, p) { g.trousers({ knee: 26, hem: 23, to: 872, cargo: 1, ease: 5, from: 300 }, p.a); g.shoes('trainer', p.c, p.a); g.body({ top: 'scoop', bare: 1, to: 312, ease: 1.5, neckband: 1 }, p.id === 'black' ? p.b : p.c); g.necklace(METAL); }],
    ['overshirt', 'Checked overshirt and jeans', E, N, set('blackwhite', 'charcoal', 'navy', 'slate', 'forest', 'teal', 'burgundy', 'plum', 'grey', 'cobalt'), 'pocket', function (g, p) { var c = pat.check(p.b, p.c); g.trousers({ knee: 16, hem: 15, to: 866, jeans: 1 }, BLACKDENIM); g.shoes('chunky', p.d); g.body({ top: 'crew', to: 350, ease: 3 }, WHITE); g.coat({ to: 408, ease: 12, boxy: 0.9, hem: 56, lapel: 'collar', zip: 1, gap: 34, shoulder: 6, pattern: c }, p.a); g.sleeves(0.93, 7, p.a, { cuff: 1, pattern: c }); }],
    ['dungarees', 'Dungarees and striped top', E, N, set('black', 'navy', 'slate', 'forest', 'ice', 'stone', 'cobalt', 'charcoal', 'teal'), 'hip', function (g, p) { var s = pat.stripe(lum(p.a) < 0.35 ? p.a : p.b, 13, 3); g.body({ top: 'crew', to: 330, ease: 3, pattern: s }, WHITE); g.sleeves(0.62, 3.5, WHITE, { pattern: s, cuff: 1 }); g.trousers({ knee: 24, hem: 22, to: 860, ease: 7, jeans: 1 }, p.a); g.shoes('trainer', WHITE); g.shape([[[186, 212], [235, 209]], [[235, 209], [246, 292]], [[246, 292], [176, 294]], [[176, 294], [186, 212]]], p.a, { sx: -4 }); g.line([[189, 214], [184, 188], [184, 162]], 6, hex(g.c(p.a)), true); g.line([[232, 211], [238, 186], [238, 159]], 6, hex(g.c(p.a)), true); var k = g.on(p.a); g.dot(189, 216, 3, hex(g.c(METAL))); g.dot(232, 213, 3, hex(g.c(METAL))); g.line([[196, 238], [197, 262], [224, 261], [225, 236]], 1.2, k); }],
    ['widelinen', 'Linen shirt and wide trousers', E, N, set('white', 'ice', 'slate', 'navy', 'black', 'blackwhite', 'mint', 'stone', 'forest', 'lilac', 'butter'), 'pocket', function (g, p) { g.trousers({ knee: 28, hem: 34, to: 890, crease: 1, ease: 3 }, p.a); g.shoes('sandal', p.d); g.body({ top: 'v', to: 318, ease: 6, boxy: 0.5 }, p.c); g.placket(214, 316, p.c); g.sleeves(0.62, 6, p.c, { cuff: 1 }); g.collar(p.c); }],
    ['cardigan', 'Cardigan, camisole and jeans', E, F, set('black', 'ice', 'lilac', 'slate', 'mint', 'teal', 'navy', 'silver', 'rose', 'butter', 'plum', 'emerald'), 'hip', function (g, p) { g.trousers({ knee: 18, hem: 24, to: 884, jeans: 1 }, DARKDENIM); g.shoes('ballet', p.d); g.body({ top: 'straps', to: 312, ease: 1 }, p.c); g.coat({ to: 340, ease: 7, boxy: 0.5, gap: 32, button: 280, v: 262, buttons: 2, lapel: 'none' }, p.a); g.sleeves(0.97, 5, p.a, { cuff: 1 }); g.necklace(METAL); }],
    ['wrapday', 'Printed wrap dress', E, F, set('black', 'navy', 'cobalt', 'teal', 'emerald', 'forest', 'violet', 'plum', 'burgundy', 'ice'), 'hip', function (g, p) { g.legs(); g.shoes('sandal', p.d); var f = pat.flowers(p.c, mixc(p.a, [1, 1, 1], 0.5)); g.body({ top: 'v', to: 704, ease: 2, hem: 84, curve: 0.4, pattern: f, wave: 2 }, p.a); g.sleeves(0.55, function (u) { return 3 + 7 * u; }, p.a, { pattern: f }); g.line([[211, 212], [196, 250], [184, 286]], 1.5, g.on(p.a)); g.line([[236, 288], [212, 296], [183, 292]], 5, hex(g.c(p.b)), true); g.line([[232, 292], [246, 340], [240, 380]], 3.6, hex(g.c(p.b)), true); }],
    ['spotskirt', 'Spotted midi skirt and T-shirt', E, F, set('blackwhite', 'black', 'navy', 'cobalt', 'emerald', 'lilac', 'teal', 'chocolate', 'burgundy'), 'pocket', function (g, p) { g.legs(); g.shoes('trainer', WHITE); g.skirt({ to: 752, hem: 62, curve: 0.3, pattern: pat.dots(p.c) }, p.id === 'black' ? p.b : p.a); g.body({ top: 'crew', to: 306, ease: 4, neckband: 1 }, p.id === 'black' ? p.a : WHITE); g.sleeves(0.32, 4, p.id === 'black' ? p.a : WHITE, { cuff: 1 }); g.bag('cross', p.d); }],
    ['scarfcoat', 'Wool coat and big scarf', E, N, set('black', 'blackcobalt', 'blackemerald', 'blackice', 'charcoal', 'navy', 'slate', 'forest', 'grey', 'camel', 'teal'), 'pocket', function (g, p) { var o = { to: 640, ease: 11, boxy: 0.5, hem: 66, lapel: 'none', closed: 1, button: 260, v: 190, shoulder: 7, buttons: 4, bgap: 44, pockets: 372 }; g.trousers({ knee: 15, hem: 13, to: 862 }, BLACKDENIM); g.shoes('chunky', p.d); g.coat(o, p.a); g.sleeves(0.96, 7, p.a); g.scarf(p.b, pat.check(p.c, p.a)); }],
    ['gilet', 'Quilted gilet and roll-neck', E, N, set('black', 'navy', 'forest', 'slate', 'charcoal', 'silver', 'stone', 'teal', 'blackwhite'), 'pocket', function (g, p) { g.trousers({ knee: 14, hem: 12, to: 860, jeans: 1 }, DARKDENIM); g.shoes('chunky', p.d); g.body({ top: 'high', to: 330, ease: 3, pattern: pat.rib }, p.c); g.sleeves(0.97, 3.5, p.c, { cuff: 1 }); g.roll(p.c); g.coat({ to: 372, ease: 9, boxy: 0.9, zip: 1, gap: 18, lapel: 'none', shoulder: -5, hem: 52, pattern: function (P, c, dk) { for (var i = -400; i < 400; i += 19) { P.line([[100 + i, 150], [400 + i, 450]], 1, P.on(p.a), true); P.line([[400 + i, 150], [100 + i, 450]], 1, P.on(p.a), true); } } }, p.a); }],
    /* dressing up */
    ['slip', 'Satin slip dress', D, F, GOWN, 'down', function (g, p) { g.legs(); g.shoes('sandal', p.d); g.body({ top: 'straps', to: 800, ease: 1, hem: 46, curve: 0.2, pattern: pat.sheen }, p.a); g.necklace(METAL, 1); g.bag('clutch', p.b); }],
    ['lbd', 'Short fitted dress and tights', D, F, set(B, 'navy', 'emerald', 'violet', 'plum', 'cobalt', 'burgundy'), 'hip', function (g, p) { g.tights = rgb('#24252b'); g.legs(g.tights, 0.78); g.shoes('pump', two(p) ? p.b : p.d); g.body({ top: 'square', to: 508, ease: 1, hem: 40, curve: 0.3 }, p.a); g.sleeves(0.96, 1.6, p.a, { alpha: 1 }); if (two(p)) g.belt(288, p.b); g.necklace(METAL); }],
    ['tux', 'Dinner jacket and slim trousers', D, N, set('black', 'blackwhite', 'inkblack', 'charcoal', 'navy', 'plum', 'emerald', 'white', 'cobalt', 'burgundy', 'violet'), 'pocket', function (g, p) { var bk = rgb('#18191c'), sat = lum(p.a) < 0.15 ? rgb('#3a3d46') : bk; g.trousers({ knee: 15, hem: 13, to: 866, crease: 1 }, bk); g.shoes('loafer', bk); g.body({ top: 'shirt', to: 350, ease: 2 }, WHITE); g.placket(186, 300, WHITE); g.collar(WHITE); g.shape([[[211, 170], [197, 162], [198, 179]]], bk, { sx: 0 }); g.shape([[[211, 170], [225, 160], [225, 177]]], bk, { sx: 0 }); g.coat({ to: 408, ease: 7, hem: 50, lapel: 'shawl', lapelCol: sat, gap: 10, button: 290, shoulder: 7, buttons: 1, pockets: 350 }, p.a); g.sleeves(0.94, 4.5, p.a); }],
    ['widesuit', 'Wide-leg suit', D, N, SUIT, 'pocket', function (g, p) { g.trousers({ knee: 27, hem: 34, to: 898, crease: 1, ease: 4 }, p.a); g.shoes('pump', p.d); g.body({ top: 'v', to: 350, ease: 2 }, p.c); g.coat({ to: 420, ease: 9, hem: 56, boxy: 0.4, lapel: 'peak', gap: 8, button: 286, shoulder: 9, buttons: 2, db: 1, pockets: 356 }, p.a); g.sleeves(0.95, 5.5, p.a); }],
    ['suittie', 'Slim suit, shirt and tie', D, N, SUIT, 'hip', function (g, p) { g.trousers({ knee: 15, hem: 13, to: 866, crease: 1 }, p.a); g.shoes('loafer', p.d); g.body({ top: 'shirt', to: 350, ease: 2 }, lum(p.a) > 0.8 ? p.b : p.c); g.collar(lum(p.a) > 0.8 ? p.b : p.c, p.d); g.coat({ to: 404, ease: 6, hem: 49, lapel: 'notch', gap: 12, button: 284, shoulder: 6, buttons: 1, pockets: 350 }, p.a); g.sleeves(0.94, 4, p.a); }],
    ['suitbare', 'Trouser suit with nothing under it', D, F, set('black', 'inkblack', 'charcoal', 'navy', 'cobalt', 'emerald', 'violet', 'plum', 'white', 'silver', 'lilac'), 'hip', function (g, p) { g.trousers({ knee: 18, hem: 26, to: 902, crease: 1 }, p.a); g.shoes('pump', p.d); g.coat({ to: 412, ease: 5, hem: 52, lapel: 'peak', closed: 1, button: 278, v: 262, shoulder: 8, buttons: 1, pockets: 350 }, p.a); g.sleeves(0.94, 4, p.a); g.necklace(METAL, 0); }],
    ['column', 'Strapless column gown', D, F, GOWN, 'down', function (g, p) { g.legs(); g.shoes('pump', p.d); g.body({ top: 'strapless', to: 926, ease: 1, hem: 44, curve: 0.25 }, p.a); g.gloves(lum(p.a) < 0.2 ? p.a : p.b, 0.36); }],
    ['ballgown', 'Full-skirted gown', D, F, GOWN, 'hip', function (g, p) { g.legs(); g.body({ top: 'strapless', to: 310, ease: 0.5 }, p.a); g.skirt({ to: 930, hem: 158, curve: 0.62, wave: 5, noband: 1, sag: 12 }, p.a); var k = g.on(p.a); [[-0.75, 0.1], [-0.35, 0.3], [0.05, 0.5], [0.4, 0.7], [0.78, 0.9]].forEach(function (t) { g.line([[lerp(184, 234, t[1]), 304], [208 + t[0] * 78, 560], [208 + t[0] * 146, 922]], 1.6, k); }); g.belt(288, p.b); }],
    ['halter', 'Halter gown with a slit', D, F, GOWN, 'hip', function (g, p) { g.legs(); g.shoes('sandal', p.d); g.skirt({ to: 926, hem: 62, slit: 500, curve: 0.35, noband: 1 }, p.a); g.body({ top: 'halter', to: 304, ease: 1 }, p.a); }],
    ['oneshoulder', 'One-shoulder draped dress', D, F, GOWN, 'down', function (g, p) { g.legs(); g.shoes('sandal', p.d); g.body({ top: 'one', to: 720, ease: 1.5, hem: 52, curve: 0.3 }, p.a); var k = g.on(p.a); [[240, 176, 196, 250, 178, 300], [246, 186, 212, 262, 176, 326], [250, 200, 226, 274, 174, 352]].forEach(function (l) { g.line([[l[0], l[1]], [l[2], l[3]], [l[4], l[5]]], 1.3, k); }); g.bag('clutch', p.b); }],
    ['sequin', 'Sequin dress', D, F, set('black', 'blacksilver', 'inkblack', 'navy', 'cobalt', 'teal', 'emerald', 'violet', 'plum', 'silver', 'burgundy'), 'hip', function (g, p) { var c = p.id === 'blacksilver' ? p.b : p.a; g.legs(); g.shoes('pump', p.d); g.body({ top: 'crew', to: 498, ease: 2, hem: 44, curve: 0.35, pattern: pat.sparkle, nofold: 1 }, c); g.sleeves(0.95, 2.5, c, { pattern: pat.sparkle }); }],
    ['velvet', 'Long velvet dress', D, F, set('black', 'inkblack', 'navy', 'teal', 'emerald', 'forest', 'violet', 'plum', 'burgundy', 'chocolate'), 'down', function (g, p) { g.legs(); g.shoes('pump', p.d); g.body({ top: 'deepv', to: 900, ease: 1.5, hem: 78, curve: 0.3, pattern: pat.sheen }, p.a); g.sleeves(0.98, function (u) { return 1.5 + 5 * u * u; }, p.a); g.necklace(METAL); }],
    ['offshoulder', 'Off-the-shoulder cocktail dress', D, F, GOWN, 'hip', function (g, p) { g.legs(); g.shoes('pump', p.d); g.body({ top: 'strapless', to: 640, ease: 1, hem: 42, curve: 0.2 }, p.a); g.shape([smooth([[149, 192], [180, 198], [211, 206], [242, 194], [270, 186]], 5), smooth([[270, 186], [274, 200], [268, 212]], 4), smooth([[268, 212], [240, 220], [211, 230], [180, 224], [150, 216]], 5), smooth([[150, 216], [145, 204], [149, 192]], 4)], p.a, { sx: -3 }); g.line([[153, 204], [182, 211], [211, 218], [242, 207], [269, 199]], 1.1, g.on(p.a)); }],
    ['jumpsuit', 'Wide-leg jumpsuit', D, F, set('black', 'inkblack', 'navy', 'cobalt', 'teal', 'emerald', 'violet', 'plum', 'silver', 'white', 'forest'), 'hip', function (g, p) { g.trousers({ knee: 28, hem: 38, to: 902, ease: 3 }, p.a); g.shoes('pump', p.d); g.body({ top: 'deepv', bare: 1, to: 300, ease: 2 }, p.a); g.belt(290, p.b); g.bag('clutch', p.d); }],
    ['corset', 'Corset top and wide satin trousers', D, F, set(B, 'lilac', 'emerald', 'violet', 'silver', 'plum'), 'pocket', function (g, p) { g.trousers({ knee: 27, hem: 35, to: 900, pattern: pat.sheen }, p.id === 'black' ? p.a : p.b); g.shoes('pump', p.d); g.body({ top: 'strapless', to: 316, ease: 0.5, nofold: 1 }, p.a); var k = g.on(p.a); [186, 198, 211, 223, 234].forEach(function (x, i) { g.line([[x, 212], [lerp(x, 210, 0.16), 288], [x, 316]], 1.2, k); }); g.necklace(METAL); }],
    ['capedress', 'Cape and slim trousers', D, N, set('black', 'inkblack', 'charcoal', 'navy', 'cobalt', 'emerald', 'plum', 'silver', 'white', 'violet'), 'down', function (g, p) { g.trousers({ knee: 14, hem: 11, to: 858, crease: 1 }, lum(p.a) > 0.6 ? p.b : p.d); g.shoes('heelboot', p.d); g.hideArms = 1; g.cape({ to: 430 }, p.a); g.roll(p.a); }],
    ['velvetsuit', 'Velvet jacket, roll-neck and trousers', D, N, set('black', 'inkblack', 'navy', 'teal', 'emerald', 'forest', 'violet', 'plum', 'burgundy', 'cobalt'), 'pocket', function (g, p) { g.trousers({ knee: 16, hem: 15, to: 868, crease: 1 }, BLACKDENIM); g.shoes('heelboot', p.d); g.body({ top: 'high', to: 350, ease: 2 }, rgb('#1d1e22')); g.roll(rgb('#1d1e22')); g.coat({ to: 410, ease: 7, hem: 51, lapel: 'peak', gap: 18, button: 292, shoulder: 7, pockets: 352, pattern: pat.sheen }, p.a); g.sleeves(0.94, 4.6, p.a); g.necklace(METAL, 1); }],
    ['sheer', 'Sheer blouse and long skirt', D, F, set(B, 'plum', 'navy', 'teal', 'violet'), 'hip', function (g, p) { var c = p.id === 'black' ? p.b : lum(p.b) < 0.2 ? p.a : p.b; g.legs(); g.shoes('heelboot', p.d); g.body({ top: 'straps', to: 310, ease: 0 }, p.a); g.body({ top: 'high', to: 310, ease: 4, alpha: 0.5, line: 1.2 }, c); g.sleeves(0.96, function (u) { return 3 + 9 * Math.sin(u * 2.6); }, c, { alpha: 0.5, cuff: 1 }); g.skirt({ to: 880, hem: 64, curve: 0.3 }, p.a); }],
    ['tulle', 'Fitted top and tulle skirt', D, F, set('black', 'blackice', 'blacksilver', 'navy', 'ice', 'lilac', 'emerald', 'plum', 'mint', 'rose', 'slate'), 'hip', function (g, p) { var t = p.id === 'black' ? p.b : lum(p.a) < 0.15 ? p.b : p.a, top = lum(t) < 0.3 ? p.a : BLACKDENIM; g.legs(); g.shoes('pump', p.d); [[748, 128, 0.5], [724, 116, 0.55], [690, 100, 0.6]].forEach(function (s) { g.skirt({ to: s[0], hem: s[1], curve: 0.68, alpha: s[2], wave: 4, noband: 1 }, t); }); g.body({ top: 'scoop', to: 306, ease: 1 }, top); g.sleeves(0.94, 1.8, top); g.belt(290, top); }],
    ['waistcoat', 'Waistcoat and tailored trousers', D, N, SUIT, 'hip', function (g, p) { g.trousers({ knee: 20, hem: 24, to: 892, crease: 1 }, p.a); g.shoes('loafer', p.d); g.body({ top: 'deepv', bare: 1, to: 322, ease: 2, nofold: 1, bust: 0 }, p.a); g.placket(246, 326, p.a); var k = g.on(p.a); g.line([[186, 292], [200, 294]], 1.8, k); g.line([[222, 293], [235, 290]], 1.8, k); g.necklace(METAL); }],
    ['opera', 'Evening coat over a slip', D, F, GOWN, 'pocket', function (g, p) { var o = { to: 860, ease: 11, hem: 98, curve: 0.45, lapel: 'shawl', lapelCol: p.b, gap: 40, button: 300, shoulder: 6 }; g.coatBack(o, p.a); g.legs(); g.shoes('sandal', p.d); g.body({ top: 'straps', to: 780, ease: 1, hem: 40, curve: 0.2, pattern: pat.sheen }, lum(p.a) < 0.3 ? p.c : p.b); g.coat(o, p.a); g.sleeves(0.94, function (u) { return 5 + 6 * u; }, p.a); }]
  ];
  var outBy = {}, outfits = OUT.map(function (o) { outBy[o[0]] = o; return { id: o[0], name: o[1], occasion: o[2], cut: o[3], colours: o[4].filter(function (c, i, a) { return palBy[c] && a.indexOf(c) === i; }) }; });

  /* One fixed browsing order: shuffled, then arranged so that nearby looks differ in outfit and colour. */
  var ALL = (function () {
    var pool = [], s = 20261, out = []; outfits.forEach(function (o) { o.colours.forEach(function (c) { pool.push({ id: o.id + '.' + c, outfit: o.id, palette: c, name: o.name, colourName: palBy[c].name, o: o, f: palBy[c].family }); }); });
    pool.forEach(function (_, i) { s = (s * 16807) % 2147483647; var j = i + s % (pool.length - i), t = pool[i]; pool[i] = pool[j]; pool[j] = t; });
    while (pool.length) {
      var last = out.slice(-7), k = -1, best = 1e9;
      for (var i = 0; i < pool.length && best > 0; i++) { var c = 0, p = pool[i]; for (var j = 0; j < last.length; j++) { var d = last.length - j; if (last[j].outfit === p.outfit) c += 12 - d; if (last[j].palette === p.palette && d < 4) c += 5 - d; if (d === 1 && last[j].o.occasion === p.o.occasion) c += 0.5; } if (c < best) { best = c; k = i; } if (i > 160 && best < 1) break; }
      out.push(pool.splice(k, 1)[0]);
    }
    return out;
  })();
  function list(f) { f = f || {}; return ALL.filter(function (l) { return (!f.occasion || l.o.occasion === f.occasion) && (!f.cut || l.o.cut === f.cut) && (!f.family || l.f === f.family); }).map(function (l) { return { id: l.id, outfit: l.outfit, palette: l.palette, name: l.name, colourName: l.colourName }; }); }

  /* ---------- head and hair, drawn about the middle of the face ---------- */
  var ST = {
    swept: { px: -9, L: 50, l: [[[-9, -42], [-21, -33], [-29, -12], [-31, 10], [-28, 34], [-31, 50]], [[-9, -47], [-31, -43], [-43, -14], [-43, 14], [-39, 36], [-48, 52]]], r: [[[-9, -41], [10, -35], [25, -17], [27, 8], [23, 32], [25, 54]], [[-9, -48], [25, -50], [45, -20], [47, 12], [42, 38], [54, 53]]], ear: 1 },
    centre: { px: 0, L: 48, l: [[[0, -41], [-13, -33], [-23, -14], [-25, 8], [-23, 30], [-22, 48]], [[0, -47], [-30, -46], [-43, -16], [-44, 14], [-42, 36], [-40, 50]]], r: [[[0, -41], [13, -33], [23, -14], [25, 8], [23, 30], [22, 48]], [[0, -47], [30, -46], [43, -16], [44, 14], [42, 36], [40, 50]]] },
    long: { px: 4, L: 74, l: [[[4, -41], [-12, -34], [-23, -15], [-26, 10], [-24, 42], [-19, 72]], [[4, -47], [-29, -47], [-44, -16], [-46, 18], [-46, 50], [-42, 76]]], r: [[[4, -41], [15, -33], [24, -14], [26, 10], [24, 42], [20, 74]], [[4, -47], [31, -46], [44, -15], [46, 18], [46, 50], [47, 76]]] }
  };
  function lockAt(side, t, ks) { return side[0].map(function (p, i) { return [lerp(p[0], side[1][i][0], t), lerp(p[1], side[1][i][1], t)]; }); }
  function ribbons(place, amt) {
    var o = [], n, i, a = clamp(amt, 0.03, 1);
    if (place === 'moneypiece') return [[0, 0.06 + 0.3 * a, 0]];
    if (place === 'peekaboo') return [];
    n = place === 'fine' ? 9 : place === 'classic' ? 6 : place === 'balayage' ? 5 : 3;
    for (i = 0; i < n; i++) { var w = a / n, c = (i + (place === 'chunky' ? [0.3, 0.52, 0.62][i] : 0.5)) / n; o.push([Math.max(0, c - w / 2), Math.min(1, c + w / 2), place === 'balayage' ? 0.36 + 0.14 * (i % 2) : 0]); }
    return o;
  }
  Pen.prototype.strand = function (side, t0, t1, u0, col) {
    var A = smooth(lockAt(side, t0), 8), B2 = smooth(lockAt(side, t1), 8), n = A.length - 1, i0 = Math.round(u0 * n), x = this.x, L = [], R = [];
    for (var i = i0; i <= n; i++) { var u = (i - i0) / Math.max(1, n - i0), k = Math.min(1, u0 ? u * 1.7 : 0.35 + u * 3, 1), e = i > n - 7 ? 1 - Math.pow((i - n + 7) / 7, 2) * 0.9 : 1, m = [(A[i][0] + B2[i][0]) / 2, (A[i][1] + B2[i][1]) / 2]; k *= e; L.push([lerp(m[0], A[i][0], k), lerp(m[1], A[i][1], k)]); R.push([lerp(m[0], B2[i][0], k), lerp(m[1], B2[i][1], k)]); }
    x.fillStyle = col; x.beginPath(); this.trace([L, rev(R)]); x.fill();
  };
  Pen.prototype.hairBack = function () {
    var o = this.o, s = ST[o.style] || ST.swept, b = mixc(o.base, [0, 0, 0], 0.42), L = s.L, x = this.x; x.fillStyle = hex(this.c(b));
    x.beginPath(); this.trace([smooth([[-22, -38], [-39, 6], [-31, L - 14], [-24, L + 1]], 6), smooth([[-24, L + 1], [4, L - 9], [30, L - 3]], 5), smooth([[30, L - 3], [40, 6], [22, -38]], 6)]); x.fill();
    if (o.placement === 'peekaboo') for (var i = 0; i < 6; i++) if ((i + 0.5) / 6 <= 0.3 + 0.7 * o.amount) { var a = [-27, 27, -20, 21, -32, 33][i]; this.line([[a * 0.9, 2], [a, L * 0.55], [a * 1.06, L + 5 + (i % 3) * 3]], 8, hex(this.c(o.highlight)), 'brush'); }
  };
  /* Hair is the most worked part: long loaded strokes from the parting, each one ending dry and at its own length. */
  Pen.prototype.hairFront = function () {
    var P = this, x = P.x, o = P.o, s = ST[o.style] || ST.swept, base = P.c(o.base), hl = P.c(o.highlight), rb = ribbons(o.placement, o.amount), dk = hex(mixc(base, [0, 0, 0], 0.4)), lt = hex(mixc(base, [1, 0.93, 0.86], 0.2));
    function stroke(sd, t0, t1, u0, col, n, over) {
      for (var i = 0; i < n; i++) {
        var a = lerp(t0, t1, i / n), b = lerp(t0, t1, (i + 1) / n), j = Math.sin(a * 41 + n * 3) * 0.5 + 0.5, A = lockAt(sd, a), B2 = lockAt(sd, Math.min(1.04, b + (n === 6 ? 0.05 : 0.012))), e = A.length - 1, ext = over * (0.25 + j);
        A[e] = [A[e][0] + (A[e][0] - A[e - 1][0]) * ext, A[e][1] + 15 * ext]; B2[e] = [B2[e][0] + (B2[e][0] - B2[e - 1][0]) * ext, B2[e][1] + 15 * ext];
        P.strand([A, B2], 0, 1, u0 ? u0 + 0.1 * j : 0, col);
      }
    }
    [s.l, s.r].forEach(function (sd) {
      var i0 = smooth(lockAt(sd, 0), 8), o0 = smooth(lockAt(sd, 1), 8), cut = Math.round(i0.length * 0.72); x.fillStyle = hex(base); x.beginPath(); P.trace([i0.slice(0, cut), rev(o0.slice(0, cut))]); x.fill();
      stroke(sd, 0, 1, 0, hex(base), 6, 0.5);
      stroke(sd, 0.12, 0.2, 0.05, dk, 1, 0.3); stroke(sd, 0.44, 0.5, 0.05, lt, 1, 0.4); stroke(sd, 0.78, 0.86, 0.1, dk, 1, 0.3);
      if (o.placement === 'peekaboo') stroke(sd, 0.02, 0.06 + 0.24 * o.amount, 0.6, hex(hl), 2, 0.7);
      rb.forEach(function (r) {
        var w = r[1] - r[0]; stroke(sd, r[0], r[1], r[2], hex(hl), w > 0.1 ? 2 : 1, 0.75);
        if (w > 0.07) { stroke(sd, lerp(r[0], r[1], 0.12), lerp(r[0], r[1], 0.3), Math.max(r[2], 0.12), hex(mixc(hl, [1, 0.96, 0.84], 0.3)), 1, 0.5); stroke(sd, lerp(r[0], r[1], 0.7), lerp(r[0], r[1], 0.84), Math.max(r[2], 0.2), hex(mixc(hl, [0.3, 0.06, 0], 0.22)), 1, 0.6); }
      });
    });
    var out = lockAt(s.r, 1.07); P.line([out[1], out[2], out[3], out[4]], P.o.fine ? 1.5 : 1.8);
  };
  /* A blank face in two planes. Makeup is a mark of colour where it would go. */
  Pen.prototype.face = function () {
    var P = this, x = P.x, o = P.o, m = mkBy[o.makeup] || {}, sk = P.c(o.skin), c = function (h) { return hex(P.c(rgb(h))); };
    var jaw = [smooth([[-24, -20], [-25, 2], [-19, 21], [-7, 36], [0, 39], [8, 35], [20, 20], [25, 2], [24, -20]], 6), smooth([[24, -20], [14, -40], [-14, -40], [-24, -20]], 5)];
    x.fillStyle = hex(sk); x.beginPath(); P.trace(jaw); x.fill(); x.save(); x.clip();
    x.globalAlpha = 0.2; x.fillStyle = hex(mixc(sk, [0.1, 0.03, 0.12], 0.75)); x.beginPath(); P.trace([smooth([[7, -44], [4, -12], [9, 4], [2, 15], [6, 26], [0, 42]], 6), [[0, 42], [40, 42], [40, -44]]]); x.fill();
    if (m.blush) { x.globalAlpha = m.ba * 1.35; P.line([[-22, 4], [-14, 11], [-6, 15]], 9, c(m.blush), 'brush'); P.line([[23, 3], [16, 11], [9, 15]], 9, c(m.blush), 'brush'); }
    x.restore();
    if (m.eye) { x.save(); x.globalAlpha = m.ea; P.line([[-4, -1], [-11, -4], [-21, -4.6]], 8.5, c(m.eye), 'brush'); P.line([[4.5, -1], [12, -4], [22, -5]], 8.5, c(m.eye), 'brush'); x.restore(); }
    if (m.liner && (o.fine || m.wing > 0.9)) { var w = m.wing; P.line([[-4.5, 2], [-12, 3], [-19 - 5 * w, -1 - 3 * w]], 2.2 + w, c(m.liner)); P.line([[5, 2], [12.5, 3], [20 + 5 * w, -1.4 - 3 * w]], 2.2 + w, c(m.liner)); }
    if (m.lip) { x.save(); x.globalAlpha = Math.max(0.75, m.la); P.line([[-7.4, 23.2], [-1, 24.6], [7.6, 22.6]], o.fine ? 6.4 : 5, c(m.lip)); x.restore(); }
  };

  function skinBody(g) {
    var sk = g.o.skin;
    var a = [[158, 177], [166, 196], [173, 218]], b = [[251, 214], [255, 192], [259, 172]]; a.quiet = b.quiet = true;
    g.shape([smooth([[200, 122], [199, 142], [192, 154], [170, 165], [158, 177]], 5), a, sides(218, 372, { ease: -2 }).L, [[178, 400], [244, 400]], rev(sides(214, 372, { ease: -2 }).R), b, smooth([[259, 172], [248, 161], [227, 151], [221, 140], [221, 120]], 5)], sk, { sx: 0, line: 1.4 });
    g.x.save(); g.x.globalAlpha = 0.24; g.x.fillStyle = hex(mixc(g.c(sk), [0.05, 0.05, 0.16], 0.6)); g.x.beginPath(); g.trace([smooth([[199, 116], [200.5, 128], [207, 137], [221, 132], [221, 116]], 6)]); g.x.fill(); g.x.restore();
    
  }
  /* Hands are a taper of colour, nothing more. */
  function hand(g, arm, hipped) { var e = arm[4], p = arm[3], L = Math.hypot(e[0] - p[0], e[1] - p[1]), ux = (e[0] - p[0]) / L, uy = (e[1] - p[1]) / L, n = hipped ? 12 : 26; g.line([[e[0] - ux * 6, e[1] - uy * 6], [e[0] + ux * n * 0.5, e[1] + uy * n * 0.5], [e[0] + ux * n, e[1] + uy * n]], 6, hex(g.c(g.gloved || g.o.skin)), 'brush'); }

  function draw(canvas, o) {
    var x = canvas.getContext('2d'), cw = canvas.width, ch = canvas.height, face = o.crop === 'face', id = String(o.look || '').split('.'), out = outBy[id[0]] || OUT[0], p = palBy[id[1]] || palBy[out[4][0]];
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.clearRect(0, 0, cw, ch); if (cw < 2 || ch < 2) return;
    var box = face ? [126, 36, 166, 150] : [10, 26, 386, 942], k = Math.min(cw / box[2], ch / box[3]);
    x.setTransform(k, 0, 0, k, cw / 2 - (box[0] + box[2] / 2) * k, face ? Math.min(ch * 0.05, (ch - box[3] * k) / 2) - box[1] * k : ch - (box[1] + box[3]) * k);
    var g = new Pen(x, { base: o.base, highlight: o.highlight, skin: o.skin, placement: o.placement || 'chunky', amount: o.amount === undefined ? 0.45 : o.amount, style: o.style || 'swept', light: o.light || 'daylight', fine: face, makeup: o.makeup || 'bare' });
    g.armR = ARMS[out[5]] || ARMS.down; g.armL = out[5] === 'hip' || out[5] === 'pocket' ? ARMS.leftdown : ARMS.leftout;
    var HX = 211, HY = 87, tilt = -0.1, HS = 0.9, head = function (f) { x.save(); x.translate(HX, HY); x.rotate(tilt); x.scale(HS, HS); g.warp = false; f(); g.warp = true; x.restore(); };
    x.lineJoin = 'round';
    head(function () { g.hairBack(); });
    g.legs(null, 1, 0.8);
    /* Arms go on under the clothes; the wardrobe then draws from the feet up, with sleeves last. */
    var arms = function () { [g.armR, g.armL].forEach(function (a) { var t = tube(a, 0, 1); var cap = smooth([t.b[0], [a[0][0] + (a === g.armR ? 1 : -1), a[0][1] - 9.5], t.a[0]], 5); cap.quiet = true; g.shape([cap, t.a, rev(t.b)], g.o.skin, { sx: -3, line: 1.3 }); g.blob(a[0][0] + (a === g.armR ? -1 : 1), a[0][1] + 2, 9, hex(g.c(g.o.skin))); }); };
    if (out[0] !== 'capedress') arms();
    skinBody(g);
    out[6](g, p);
    if (!g.hideArms) { if (out[5] !== 'pocket') hand(g, g.armR, out[5] === 'hip'); hand(g, g.armL, false); }
    head(function () { g.face(); g.hairFront(); });
    if (face) {   // the close view fades out at the sides and foot rather than being cut
      x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'destination-out';
      [[0, 0, cw * 0.16, 0], [cw, 0, cw * 0.84, 0], [0, ch, 0, ch * 0.8]].forEach(function (e) { var f = x.createLinearGradient(e[0], e[1], e[2], e[3]); f.addColorStop(0, '#000'); f.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = f; if (e[1]) x.fillRect(0, ch * 0.8, cw, ch * 0.2); else x.fillRect(Math.min(e[0], e[2]), ch * 0.42, cw * 0.16, ch * 0.58); });
      x.globalCompositeOperation = 'source-over';
    }
  }

  global.Looks = { outfits: outfits, palettes: palettes.map(function (p) { return { id: p.id, name: p.name, family: p.family, swatch: p.swatch }; }), makeup: makeup, list: list, draw: draw };
})(typeof window !== 'undefined' ? window : this);
