/* Colour: shade model for brunette bases and orange highlights.
 * window.Colour (also module.exports in node). No DOM.
 *
 * Colours cross the API as sRGB [r,g,b] in 0..1.
 * Interpolation happens in OKLab. Every shade also reports CIELAB (D65, 2 degree
 * observer, computed from sRGB) so a reading can be reproduced.
 * All screen colours are estimates of dyed hair in diffuse daylight, not measurements.
 *
 * Notation: L'Oréal-style "depth.primary tone, secondary tone" (e.g. 7.43), because that
 * key is the best sourced here. Other brands use other digits; see tables.toneKeys.
 * Sources and verification status: research/colour-systems.md
 */
(function (root) {
  'use strict';

  /* ---------- colour maths ---------- */
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function toLin(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function fromLin(c) { return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; }

  function linToOklab(r, g, b) {
    var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    var m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    var s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
      0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
    ];
  }
  function oklabToLin(L, a, b) {
    var l = L + 0.3963377774 * a + 0.2158037573 * b;
    var m = L - 0.1055613458 * a - 0.0638541728 * b;
    var s = L - 0.0894841775 * a - 1.2914855480 * b;
    l = l * l * l; m = m * m * m; s = s * s * s;
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
    ];
  }
  function rgbToOklab(rgb) { return linToOklab(toLin(rgb[0]), toLin(rgb[1]), toLin(rgb[2])); }
  function oklabToRgb(lab, noClamp) {
    var l = oklabToLin(lab[0], lab[1], lab[2]);
    var o = [fromLin(l[0]), fromLin(l[1]), fromLin(l[2])];
    return noClamp ? o : [clamp(o[0], 0, 1), clamp(o[1], 0, 1), clamp(o[2], 0, 1)];
  }
  function inGamutLin(l) {
    var e = 1e-6;
    return l[0] >= -e && l[0] <= 1 + e && l[1] >= -e && l[1] <= 1 + e && l[2] >= -e && l[2] <= 1 + e;
  }
  function oklchToOklab(L, C, hDeg) {
    var h = hDeg * Math.PI / 180;
    return [L, C * Math.cos(h), C * Math.sin(h)];
  }
  function oklabToOklch(lab) {
    var C = Math.sqrt(lab[1] * lab[1] + lab[2] * lab[2]);
    var h = Math.atan2(lab[2], lab[1]) * 180 / Math.PI;
    return [lab[0], C, h < 0 ? h + 360 : h];
  }
  /* Reduce chroma at constant lightness and hue until the colour fits in sRGB. */
  function fitGamut(lab) {
    if (inGamutLin(oklabToLin(lab[0], lab[1], lab[2]))) return lab;
    var lo = 0, hi = 1;
    for (var i = 0; i < 30; i++) {
      var mid = (lo + hi) / 2;
      if (inGamutLin(oklabToLin(lab[0], lab[1] * mid, lab[2] * mid))) lo = mid; else hi = mid;
    }
    return [lab[0], lab[1] * lo, lab[2] * lo];
  }
  function rgbToHex(rgb) {
    var s = '#';
    for (var i = 0; i < 3; i++) {
      var v = Math.round(clamp(rgb[i], 0, 1) * 255).toString(16);
      s += v.length < 2 ? '0' + v : v;
    }
    return s;
  }
  function hexToRgb(hex) {
    var h = String(hex).replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return [parseInt(h.substr(0, 2), 16) / 255, parseInt(h.substr(2, 2), 16) / 255, parseInt(h.substr(4, 2), 16) / 255];
  }
  /* CIELAB, D65 white (0.95047, 1, 1.08883), from sRGB. */
  function rgbToLab(rgb) {
    var r = toLin(rgb[0]), g = toLin(rgb[1]), b = toLin(rgb[2]);
    var X = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047;
    var Y = 0.2126729 * r + 0.7151522 * g + 0.0721750 * b;
    var Z = (0.0193339 * r + 0.1191920 * g + 0.9503041 * b) / 1.08883;
    function f(t) { return t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116; }
    var fx = f(X), fy = f(Y), fz = f(Z);
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
  }
  /* CIEDE2000 between two CIELAB triples. */
  function deltaE2000(l1, l2) {
    var rad = Math.PI / 180, deg = 180 / Math.PI;
    var L1 = l1[0], a1 = l1[1], b1 = l1[2], L2 = l2[0], a2 = l2[1], b2 = l2[2];
    var C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cm = (C1 + C2) / 2;
    var G = 0.5 * (1 - Math.sqrt(Math.pow(Cm, 7) / (Math.pow(Cm, 7) + Math.pow(25, 7))));
    var a1p = (1 + G) * a1, a2p = (1 + G) * a2;
    var C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2);
    var h1p = C1p === 0 ? 0 : (Math.atan2(b1, a1p) * deg + 360) % 360;
    var h2p = C2p === 0 ? 0 : (Math.atan2(b2, a2p) * deg + 360) % 360;
    var dLp = L2 - L1, dCp = C2p - C1p, dhp = 0;
    if (C1p * C2p !== 0) {
      dhp = h2p - h1p;
      if (dhp > 180) dhp -= 360; else if (dhp < -180) dhp += 360;
    }
    var dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(dhp * rad / 2);
    var Lpm = (L1 + L2) / 2, Cpm = (C1p + C2p) / 2, hpm = h1p + h2p;
    if (C1p * C2p !== 0) {
      if (Math.abs(h1p - h2p) > 180) hpm += (h1p + h2p < 360) ? 360 : -360;
      hpm /= 2;
    }
    var T = 1 - 0.17 * Math.cos((hpm - 30) * rad) + 0.24 * Math.cos(2 * hpm * rad) +
      0.32 * Math.cos((3 * hpm + 6) * rad) - 0.20 * Math.cos((4 * hpm - 63) * rad);
    var dTheta = 30 * Math.exp(-Math.pow((hpm - 275) / 25, 2));
    var Rc = 2 * Math.sqrt(Math.pow(Cpm, 7) / (Math.pow(Cpm, 7) + Math.pow(25, 7)));
    var Sl = 1 + 0.015 * Math.pow(Lpm - 50, 2) / Math.sqrt(20 + Math.pow(Lpm - 50, 2));
    var Sc = 1 + 0.045 * Cpm, Sh = 1 + 0.015 * Cpm * T;
    var Rt = -Math.sin(2 * dTheta * rad) * Rc;
    return Math.sqrt(Math.pow(dLp / Sl, 2) + Math.pow(dCp / Sc, 2) + Math.pow(dHp / Sh, 2) + Rt * (dCp / Sc) * (dHp / Sh));
  }

  /* ---------- monotone cubic interpolation (Fritsch-Carlson) ---------- */
  function pchipSlopes(xs, ys) {
    var n = xs.length, h = [], d = [], m = [], i;
    for (i = 0; i < n - 1; i++) { h[i] = xs[i + 1] - xs[i]; d[i] = (ys[i + 1] - ys[i]) / h[i]; }
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (i = 1; i < n - 1; i++) {
      if (d[i - 1] * d[i] <= 0) m[i] = 0;
      else {
        var w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
        m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
      }
    }
    return m;
  }
  function pchip(xs, ys, m, x) {
    var n = xs.length;
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    var i = 0;
    while (x > xs[i + 1]) i++;
    var h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] +
      (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  }
  /* grid[row][col] = [L,a,b]; rows = depths (xsR), cols = tones (xsC). */
  function makeSurface(xsR, xsC, grid) {
    var comp = [0, 1, 2].map(function (k) {
      return grid.map(function (row) {
        var ys = row.map(function (p) { return p[k]; });
        return { ys: ys, m: pchipSlopes(xsC, ys) };
      });
    });
    return function (r, c) {
      var out = [];
      for (var k = 0; k < 3; k++) {
        var col = comp[k].map(function (row) { return pchip(xsC, row.ys, row.m, c); });
        out.push(pchip(xsR, col, pchipSlopes(xsR, col), r));
      }
      return out;
    };
  }

  /* ---------- anchors: my estimates of dyed hair in diffuse daylight ---------- */
  // Lightness of natural-looking hair by depth (OKLab L). Same curve for base and highlight.
  var DEPTH_L = { 2: 0.245, 3: 0.305, 4: 0.375, 5: 0.455, 6: 0.535, 7: 0.615, 8: 0.695, 9: 0.775, 10: 0.850 };

  // Highlight run. t: 0 yellow, 1 gold, 2 gold-copper, 3 copper-gold, 4 copper, 5 copper-red, 6 red-copper, 7 red.
  // hLo is the hue at depth 5, hHi at depth 9 and lighter: dark yellow must read amber, never olive,
  // and light red must stay orange-red, never pink.
  var HL_TONES = [
    { id: 'yellow',      hLo: 72, hHi: 100, C: 0.130, dL: 0.055 },
    { id: 'gold',        hLo: 72, hHi: 84, C: 0.120, dL: 0.030 },
    { id: 'gold-copper', hLo: 67, hHi: 72, C: 0.120, dL: 0.008 },
    { id: 'copper-gold', hLo: 59, hHi: 62, C: 0.132, dL: 0.000 },
    { id: 'copper',      hLo: 51, hHi: 54, C: 0.138, dL: -0.012 },
    { id: 'copper-red',  hLo: 44, hHi: 47, C: 0.140, dL: -0.026 },
    { id: 'red-copper',  hLo: 37, hHi: 43, C: 0.145, dL: -0.040 },
    { id: 'red',         hLo: 30, hHi: 38, C: 0.150, dL: -0.050 }
  ];
  var HL_DEPTH_C = { 5: 0.80, 6: 0.92, 7: 1.03, 8: 1.05, 9: 1.0, 10: 0.90 };
  // Base run. t: 0 ash, 1 natural, 2 gold (warm), 3 mahogany (red-brown).
  var BASE_TONES = [
    { id: 'ash',      hLo: 68, hHi: 68,  C: 0.014, dL: 0.004 },
    { id: 'natural',  hLo: 62, hHi: 62, C: 0.046, dL: 0.000 },
    { id: 'gold',     hLo: 70, hHi: 70, C: 0.066, dL: 0.008 },
    { id: 'mahogany', hLo: 40, hHi: 40, C: 0.064, dL: -0.010 }
  ];
  var BASE_DEPTH_C = { 2: 0.55, 3: 0.75, 4: 0.90, 5: 1.0, 6: 1.05 };

  var RANGES = {
    highlight: { depth: [5, 10], tone: [0, 7], intensity: [0, 1] },
    base: { depth: [2, 6], tone: [0, 3] }
  };

  function chromaMul(i) { return 0.55 + 0.9 * i; }        // muted 0.55x .. vivid 1.45x
  function intensityDL(i) { return 0.04 * (i - 0.5); }   // vivid is brighter, muted is flatter

  var HL_DEPTHS = [5, 6, 7, 8, 9, 10], BASE_DEPTHS = [2, 3, 4, 5, 6];
  function anchorLab(depth, tone, depthC, depthFactor, intensity) {
    var L = DEPTH_L[depth] + tone.dL + (intensity === undefined ? 0 : intensityDL(intensity));
    var C = tone.C * depthFactor[depth] * (intensity === undefined ? 1 : chromaMul(intensity));
    var hf = clamp((depth - 5) / 4, 0, 1);
    var hue = tone.hLo + (tone.hHi - tone.hLo) * hf * hf; // slow start: dark hair stays amber
    return fitGamut(oklchToOklab(L, C, hue));
  }
  function buildGrid(depths, tones, depthFactor, intensity) {
    return depths.map(function (d) {
      return tones.map(function (t) { return anchorLab(d, t, 0, depthFactor, intensity); });
    });
  }
  var hlSurfaces = {}; // intensity grids at 0, 0.5, 1 blended smoothly (quadratic in intensity)
  var HL_I = [0, 0.5, 1];
  var hlGrids = HL_I.map(function (i) { return buildGrid(HL_DEPTHS, HL_TONES, HL_DEPTH_C, i); });
  var hlSurf = hlGrids.map(function (g) { return makeSurface(HL_DEPTHS, [0, 1, 2, 3, 4, 5, 6, 7], g); });
  function hlLab(depth, tone, intensity) {
    var a = hlSurf[0](depth, tone), b = hlSurf[1](depth, tone), c = hlSurf[2](depth, tone), o = [];
    var i = intensity, u = i <= 0.5 ? i / 0.5 : (i - 0.5) / 0.5, k;
    // C1-smooth blend across intensity using the same monotone scheme
    var xs = HL_I;
    for (k = 0; k < 3; k++) {
      var ys = [a[k], b[k], c[k]];
      o.push(pchip(xs, ys, pchipSlopes(xs, ys), i));
    }
    return fitGamut(o);
  }
  var baseSurf = makeSurface(BASE_DEPTHS, [0, 1, 2, 3], buildGrid(BASE_DEPTHS, BASE_TONES, BASE_DEPTH_C));
  function baseLab(depth, tone) { return fitGamut(baseSurf(depth, tone)); }

  /* ---------- trade vocabulary tables ---------- */
  var SRC = {
    wellaFolder: 'https://wella.bynder.com/m/4b5e1d126ebbebd1/original/WellaProfessionals_COL_KP_Technical-Folder_digital_2023-indd.pdf',
    igoraManual: 'https://dm.henkel-dam.com/is/content/henkel/GB_IG_Royal_TechnicalManual_0326_053918_X',
    igoraWheel: 'https://dm.henkel-dam.com/is/content/henkel/IGORA-Color-Wheels-One-Pagers-07-2025',
    igoraConv: 'https://dm.henkel-dam.com/is/content/henkel/IGORA-ROYAL-Conversion-Guide',
    lorealUk: 'https://www.lorealprofessionnel.co.uk/what-do-the-numbers-in-hair-colour-mean',
    lorealGuide: 'https://www.readkong.com/page/essential-guide-colour-texture-7346213',
    wella6644: 'https://us.wella.professionalstore.com/en-US/product/koleston-perfect-66-44-intense-dark-blonde-red-red-permanent/000000099350119486',
    directions: 'https://www.directionshair.com/hair-colour/yellow-hair-dye',
    wella743: 'https://us.wella.professionalstore.com/en-US/product/koleston-perfect-7-43-medium-blonde-red-gold-permanent/000000099240007034',
    wella834: 'https://us.wella.professionalstore.com/en-US/product/koleston-perfect-8-34-light-blonde-gold-red-permanent/000000099350119532',
    wellaCare: 'https://www.wella.com/professional/en-NL/blog/hair-colour/coloured-hair-care-guide',
    nhs: 'https://www.nhs.uk/conditions/hair-dye-allergy/'
  };

  var DEPTH_NAMES = { // L'Or\u00e9al wording, to sit beside L'Or\u00e9al codes; other brands' names are in tables.depths
    2: 'very dark brown', 3: 'dark brown', 4: 'brown', 5: 'light brown', 6: 'dark blonde',
    7: 'blonde', 8: 'light blonde', 9: 'very light blonde', 10: 'lightest blonde'
  };
  var DEPTH_TABLE = [
    [1, 'black', 'black', 'black', 'very very dark red', null],
    [2, 'black', null, 'very dark brown', 'very dark red', 'black'],
    [3, 'dark brown', 'dark brown', 'dark brown', 'dark red', 'brown'],
    [4, 'medium brown', 'medium brown', 'brown', 'red', 'reddish brown'],
    [5, 'light brown', 'light brown', 'light brown', 'orange red', 'reddish orange'],
    [6, 'dark blonde', 'dark blonde', 'dark blonde', 'orange', 'orange yellow'],
    [7, 'medium blonde', 'medium blonde', 'blonde', 'yellow orange', 'orange yellow'],
    [8, 'light blonde', 'light blonde', 'light blonde', 'yellow', 'yellow'],
    [9, 'very light blonde', 'extra light blonde', 'very light blonde', 'light yellow', 'pale yellow'],
    [10, 'lightest blonde', 'ultra blonde', 'lightest blonde', 'very pale yellow', 'very pale yellow']
  ].map(function (r) {
    return { depth: r[0], names: { wella: r[1], igora: r[2], loreal: r[3] },
             undercoat: { loreal: r[4], wella: r[5] } };
  });

  // Underlying pigment colour when lightened to each depth (own estimate, daylight, OKLCH).
  var UNDER = {
    3: { name: 'dark red', h: 30, C: 0.060 },
    4: { name: 'red', h: 34, C: 0.090 },
    5: { name: 'orange red', h: 42, C: 0.115 },
    6: { name: 'orange', h: 58, C: 0.125 },
    7: { name: 'yellow orange', h: 75, C: 0.120 },
    8: { name: 'yellow', h: 92, C: 0.115 },
    9: { name: 'light yellow', h: 98, C: 0.090 },
    10: { name: 'very pale yellow', h: 100, C: 0.060 }
  };
  function underRgb(depth) {
    var u = UNDER[depth];
    return oklabToRgb(fitGamut(oklchToOklab(DEPTH_L[depth] + 0.01, u.C, u.h)));
  }

  var COPPER_LADDER = [
    { code: '04', name: 'copper natural', upTo: 0.2 },
    { code: '4', name: 'copper', upTo: 0.6 },
    { code: '44', name: 'true copper', upTo: 0.85 },
    { code: '40', name: 'intense copper', upTo: 1.0001 }
  ];
  // Highlight stops, brand digits (digits are quoted from each brand's own key).
  var RED_LADDER = [ // digit pattern follows the copper ladder; 6.60 and 6.66 exist (Schwarzkopf conversion guide) but L'Oreal names no red ladder
    { code: '6', name: 'red', upTo: 0.45 },
    { code: '66', name: 'red', upTo: 0.8 },
    { code: '60', name: 'red', upTo: 1.0001 }
  ];
  var HL_STOPS = [
    { id: 'yellow', t: 0, label: 'yellow (intense gold)', tick: 'yellow', loreal: '33', wella: null, igora: '-55', ladder: null,
      text: 'Soft golden yellow to clear yellow. Numbered shades stop at intense gold, so a bright yellow is usually a direct dye.' },
    { id: 'gold', t: 1, label: 'gold', tick: 'gold', loreal: '3', wella: '/3', igora: '-5', ladder: null,
      text: 'Pure gold: warm honey, no orange.' },
    { id: 'gold-copper', t: 2, label: 'gold-copper', tick: 'gold-copper', loreal: '34', wella: '/34', igora: '-57', ladder: null,
      text: 'Mostly gold with a hint of copper. A honey to light amber.' },
    { id: 'copper-gold', t: 3, label: 'copper-gold', tick: 'copper-gold', loreal: '43', wella: '/43', igora: null, ladder: null,
      text: 'Mostly copper with a little gold. Warm orange, soft edge.' },
    { id: 'copper', t: 4, label: 'copper', tick: 'copper', loreal: '4', wella: null, igora: '-7', ladder: 'copper',
      text: 'Copper: clear orange. L\u2019Or\u00e9al also has a strength ladder (copper natural, copper, true copper, intense copper).' },
    { id: 'copper-red', t: 5, label: 'copper-red', tick: 'copper-red', loreal: '46', wella: '/44', igora: null, ladder: null,
      text: 'Copper leaning red: deeper, rustier orange.' },
    { id: 'red-copper', t: 6, label: 'red-copper', tick: 'red-copper', loreal: '64', wella: null, igora: null, ladder: null,
      text: 'Red with a copper glow. The digits follow the key, but I found no published shade listing for .64.' },
    { id: 'red', t: 7, label: 'red', tick: 'red', loreal: '6', wella: '/44', igora: '-88', ladder: 'red',
      text: 'Clear red, from a soft red to an intense red. Stops before violet or pink.' }
  ];
  var BASE_STOPS = [
    { id: 'ash', t: 0, label: 'ash', tick: 'ash', loreal: '1', wella: '/1', igora: '-2', text: 'Cool, slightly grey-brown. Little warmth.' },
    { id: 'natural', t: 1, label: 'natural', tick: 'natural', loreal: '0', wella: '/0', igora: '-0', text: 'Neutral brown, balanced warmth.' },
    { id: 'gold', t: 2, label: 'gold', tick: 'gold', loreal: '3', wella: '/3', igora: '-5', text: 'Warm gold-brown, with golden light.' },
    { id: 'mahogany', t: 3, label: 'mahogany', tick: 'mahogany', loreal: '5', wella: null, igora: null,
      text: 'Red-brown, with a cool red edge. Wella writes its nearest as /5 (red-violet); Schwarzkopf has no mahogany digit.' }
  ];

  var TONE_KEYS = {
    loreal: { brand: 'L\u2019Or\u00e9al Professionnel', separator: 'dot (7.43)', source: [SRC.lorealUk, SRC.lorealGuide], verified: true,
      tones: [['0', 'natural'], ['1', 'ash'], ['2', 'iridescent'], ['3', 'gold'], ['4', 'copper'], ['5', 'mahogany'], ['6', 'red'], ['7', 'metallic'], ['8', 'mocha']] },
    wella: { brand: 'Wella Koleston Perfect', separator: 'slash (7/43)', source: [SRC.wellaFolder], verified: true,
      tones: [['/0', 'natural'], ['/1', 'ash'], ['/2', 'matt'], ['/3', 'gold'], ['/4', 'red'], ['/5', 'red-violet'], ['/6', 'violet'], ['/7', 'brown'], ['/8', 'pearl'], ['/9', 'cendr\u00e9']] },
    igora: { brand: 'Schwarzkopf IGORA ROYAL', separator: 'dash (7-77)', source: [SRC.igoraManual, SRC.igoraWheel], verified: true,
      tones: [['-0', 'natural'], ['-1', 'cendr\u00e9'], ['-2', 'ash'], ['-3', 'matte'], ['-4', 'beige'], ['-5', 'gold'], ['-6', 'chocolate'], ['-7', 'copper'], ['-8', 'red'], ['-9', 'violet']] }
  };
  var CLASHES = [
    { digit: '3', loreal: 'gold', wella: 'gold', igora: 'matte (green)' },
    { digit: '4', loreal: 'copper', wella: 'red', igora: 'beige' },
    { digit: '5', loreal: 'mahogany', wella: 'red-violet', igora: 'gold' },
    { digit: '6', loreal: 'red', wella: 'violet', igora: 'chocolate' }
  ];

  // Schwarzkopf's own nearest-match table (conversion guide). One brand's nearest, not equivalence.
  var HUB = [
    { loreal: '7.43', igora: '7-57' }, { loreal: '7.40', igora: '8-77' }, { loreal: '6.45', igora: '7-57' },
    { loreal: '6.46', igora: '6-77 + 6-88 (2:1)' }, { loreal: '5.4', igora: '6-68' },
    { wella: '77/43', igora: '7-77' }, { wella: '88/43', igora: '8-77' }, { wella: '7/43', igora: '7-77 + 8-4 (3:1)' },
    { wella: '6/34', igora: '7-57' }, { wella: '8/34', igora: '7-77 + 8-4 (3:1)' }, { wella: '77/44', igora: '7-77 + 6-88 (2:1)' },
    { wella: '6/43', igora: '7-70' }
  ].map(function (r) { r.source = SRC.igoraConv; r.verified = true; return r; });

  var LOREAL_LISTED = { '7.34': 1, '6.34': 1, '8.34': 1, '7.43': 1, '7.4': 1, '7.44': 1, '7.40': 1, '6.45': 1, '6.46': 1, '5.4': 1, '6.3': 1 };
  var IGORA_LISTED = { '5-88': 1, '6-88': 1, '5-7': 1, '6-77': 1, '7-77': 1, '8-77': 1, '9-7': 1, '7-76': 1, '7-57': 1, '5-57': 1, '6-5': 1, '7-55': 1, '9-55': 1 };
  var WELLA_LISTED = { // codes that exist in Wella's own list, by depth then stop
    5: { 1: '5/3', 3: '5/43', 5: '55/44', 7: '55/44' },
    6: { 1: '6/3', 2: '6/34', 3: '6/43', 7: '66/44' },
    7: { 1: '7/3', 2: '7/34', 3: '7/43', 4: '77/43', 5: '77/44', 7: '77/44' },
    8: { 1: '8/3', 2: '8/34', 3: '8/43', 4: '88/43' },
    9: { 1: '9/3', 7: '99/44' },
    10: { 1: '10/3' }
  };
  var WELLA_NAMES = { '7/43': 'Medium Blonde/Red Gold', '8/34': 'Light Blonde/Gold Red', '66/44': 'Intense Dark Blonde/Red Red', '0/33': 'Intense Gold (retailer wording)' };

  var UNDERTONES = [3, 4, 5, 6, 7, 8, 9, 10].map(function (d) {
    var row = DEPTH_TABLE.filter(function (r) { return r.depth === d; })[0];
    return { depth: d, name: UNDER[d].name, hex: rgbToHex(underRgb(d)),
      wellaName: row.undercoat.wella, source: [SRC.lorealGuide, SRC.wellaFolder], verified: true,
      text: d >= 8 ? 'Lightened this far, hair shows yellow. Orange has to be added back with colour.' :
        d >= 6 ? 'Lightened to here, hair shows orange. It already leans towards copper.' :
        'Lightened to here, hair still shows red to orange-red, so it is a long way from pale.' };
  });

  var LIFT_LIMITS = {
    dyeLevels: 3,
    highliftLevels: [4, 5],
    text: 'Permanent colour lifts natural hair about 1 to 3 levels. High-lift colour can reach 4 to 5 on a light base. Beyond that, or on hair that is already coloured, lightener is used first.',
    source: [SRC.wella743, SRC.igoraManual, SRC.lorealGuide],
    verified: 'partly: the "already coloured hair" claim is standard practice but I could not fetch a primary page'
  };

  var PLACEMENTS = [
    { id: 'fine', term: 'babylights', text: 'Very fine, low-contrast strands that look sun-lightened.' },
    { id: 'classic', term: 'foils', text: 'Sections lightened and wrapped in foil. More defined than babylights.' },
    { id: 'chunky', term: 'chunky highlights', text: 'Thick streaks. A common name but not a defined trade term.' },
    { id: 'balayage', term: 'balayage', text: 'Painted by hand, usually starting a few inches from the root, strongest towards the ends.' },
    { id: 'moneypiece', term: 'money piece', text: 'Brighter colour on the front sections that frame the face.' },
    { id: 'peekaboo', term: 'peekaboo', text: 'Colour on the underlayers, seen when the hair moves or is tied up.' }
  ];
  var SAFETY = [
    { id: 'allergy', text: 'Ask for an allergy alert (patch) test at least 48 hours before colouring, and again before each colour.',
      source: [SRC.wellaFolder, SRC.nhs], verified: 'yes for 48 hours; "each time" is Wella and Anaphylaxis UK (the NHS page does not say it)' },
    { id: 'fade', text: 'Copper and red fade faster than other shades. Wash cool or lukewarm, use a colour-safe shampoo, protect from heat and sun, and ask about a gloss.',
      source: [SRC.wellaCare], verified: true },
    { id: 'fade-direct', text: 'Direct (semi-permanent) yellows and other bright dyes fade gradually over weeks, so expect to refresh them.', source: [SRC.directions], verified: true },
    { id: 'screen', text: 'Screen colours are approximations. Hair colour also depends on starting colour, porosity and how far it is lightened.', source: [], verified: true }
  ];

  /* ---------- naming ---------- */
  function round1(x) { return Math.round(x * 10) / 10; }
  function depthName(d) { return DEPTH_NAMES[clamp(Math.round(d), 2, 10)]; }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function ladderFor(i) { for (var k = 0; k < COPPER_LADDER.length; k++) if (i < COPPER_LADDER[k].upTo) return COPPER_LADDER[k]; return COPPER_LADDER[3]; }

  function ladderOf(stop, i) {
    var l = HL_STOPS[stop].ladder;
    var tab = l === 'copper' ? COPPER_LADDER : l === 'red' ? RED_LADDER : null;
    if (!tab) return null;
    for (var k = 0; k < tab.length; k++) if (i < tab[k].upTo) return tab[k];
    return tab[tab.length - 1];
  }
  function hlStopCode(d, stop, i) {
    var lad = ladderOf(stop, i);
    return d + '.' + (lad ? lad.code : HL_STOPS[stop].loreal);
  }
  function hlStopWords(stop, i) { var lad = ladderOf(stop, i); return lad ? lad.name : HL_STOPS[stop].label; }
  function baseStopCode(d, stop) { return d + '.' + BASE_STOPS[stop].loreal; }

  function nearestInt(x, lo, hi) { return clamp(Math.round(x), lo, hi); }

  // Neighbours when a value sits roughly halfway between two integer positions.
  function ambiguous(x, lo, hi) {
    if (x <= lo || x >= hi) return null;
    var f = x - Math.floor(x);
    if (f < 0.3 || f > 0.7) return null;
    return [Math.floor(x), Math.ceil(x)];
  }
  function joinCodes(codes) {
    if (codes.length === 1) return codes[0];
    return codes.slice(0, -1).join(', ') + ' and ' + codes[codes.length - 1];
  }

  function locate(kind, depth, tone, intensity) {
    var r = RANGES[kind];
    var dN = nearestInt(depth, r.depth[0], r.depth[1]);
    var tN = nearestInt(tone, r.tone[0], r.tone[1]);
    var aD = ambiguous(depth, r.depth[0], r.depth[1]);
    var aT = ambiguous(tone, r.tone[0], r.tone[1]);
    var ds = aD || [dN], ts = aT || [tN], codes = [], words = [];
    var make = kind === 'highlight' ? function (d, t) { return hlStopCode(d, t, intensity); } : baseStopCode;
    ds.forEach(function (d) { ts.forEach(function (t) { codes.push(make(d, t)); }); });
    ts.forEach(function (t) { words.push(kind === 'highlight' ? hlStopWords(t, intensity) : BASE_STOPS[t].label); });
    var code = make(dN, tN);
    var between = null;
    if (aD || aT) {
      codes = codes.filter(function (c, i) { return codes.indexOf(c) === i; });
      between = { codes: codes, depths: ds, tones: words,
        text: 'between ' + joinCodes(codes) };
    }
    return { dN: dN, tN: tN, code: code, between: between,
      toneWord: kind === 'highlight' ? hlStopWords(tN, intensity) : BASE_STOPS[tN].label };
  }

  // Registries of codes that appear in our verified tables, as {code, d: depth, t: stop}.
  function regFrom(obj) { var o = []; Object.keys(obj).forEach(function (d) { Object.keys(obj[d]).forEach(function (t) { o.push({ code: obj[d][t], d: +d, t: +t }); }); }); return o; }
  var WELLA_REG = regFrom(WELLA_LISTED);
  var IGORA_REG = [['5-7', 5, 4], ['6-77', 6, 4], ['7-77', 7, 4], ['8-77', 8, 4], ['9-7', 9, 4], ['5-57', 5, 2], ['7-57', 7, 2],
    ['6-5', 6, 1], ['7-55', 7, 0], ['9-55', 9, 0], ['5-88', 5, 7], ['6-88', 6, 7]].map(function (r) { return { code: r[0], d: r[1], t: r[2] }; });
  var WELLA_BASE_REG = [['2/0', 2, 1], ['3/0', 3, 1], ['4/0', 4, 1], ['5/0', 5, 1], ['6/0', 6, 1], ['5/1', 5, 0], ['6/1', 6, 0],
    ['4/3', 4, 2], ['5/3', 5, 2], ['6/3', 6, 2]].map(function (r) { return { code: r[0], d: r[1], t: r[2] }; });
  var IGORA_BASE_REG = [['3-0', 3, 1], ['4-0', 4, 1], ['5-0', 5, 1], ['6-0', 6, 1], ['6-5', 6, 2]].map(function (r) { return { code: r[0], d: r[1], t: r[2] }; });

  function nearestListed(reg, d, t, names) {
    var best = null;
    reg.forEach(function (e) { if (e.t === t && (!best || Math.abs(e.d - d) < Math.abs(best.d - d))) best = e; });
    return best ? { code: best.code, name: names && names[best.code] || null, depth: best.d } : null;
  }
  function pickListed(reg, cands, d, t) {
    for (var k = 0; k < cands.length; k++) if (reg.some(function (e) { return e.code === cands[k] && e.d === d && e.t === t; })) return cands[k];
    return null;
  }
  function eqRow(brand, reg, cands, d, t, relation, note, source, names, extra) {
    var code = cands ? pickListed(reg, cands, d, t) : null, near = code ? null : nearestListed(reg, d, t, names);
    var n = note;
    if (!code) n += near ? ' We found no listed shade at this depth; the nearest listed one is ' + near.code + '.' : ' We found no listed shade for this tone.';
    var row = { brand: brand, code: code, relation: code ? relation : 'none listed at this depth', listed: !!code,
      name: code && names && names[code] || null, nearestListed: near, note: n, source: source, verified: true };
    if (extra) Object.keys(extra).forEach(function (k) { row[k] = extra[k]; });
    return row;
  }

  function equivalents(kind, loc, intensity) {
    var d = loc.dN, t = loc.tN, out = [];
    if (kind === 'highlight') {
      var lc = loc.code;
      out.push({ brand: TONE_KEYS.loreal.brand, code: lc, relation: 'notation used here', listed: !!LOREAL_LISTED[lc],
        note: 'L\u2019Or\u00e9al digits: ' + hlStopWords(t, intensity) + '.' + (LOREAL_LISTED[lc] ? '' : ' Built from L\u2019Or\u00e9al\u2019s tone key; not checked against a published shade list.'),
        source: [SRC.lorealUk, SRC.lorealGuide], verified: true });
      var wnote, wc;
      if (t === 0) {
        out.push({ brand: TONE_KEYS.wella.brand, code: '0/33', relation: 'mixer, not a depth shade', listed: true, name: WELLA_NAMES['0/33'], nearestListed: null,
          note: 'Wella\u2019s strongest gold is the 0/33 "Intense Gold" mix tone, a booster used with other shades. Numbered shades stop around here.',
          source: [SRC.wellaFolder], verified: true });
      } else {
        if (t === 1) wnote = 'Wella /3 is gold, as in L\u2019Or\u00e9al.';
        else if (t === 2 || t === 3) wnote = 'Wella names these ' + (t === 2 ? 'gold red' : 'red gold') + '. Same family, not the same shade as ' + loc.code + '.';
        else if (t === 4) wnote = 'Wella has no copper digit (its /4 is red). Its nearest copper is the intense red-gold 77/43; Schwarzkopf pairs it with IGORA 7-77.';
        else if (t === 5) wnote = 'Wella\u2019s 77/44 ("Red Red") sits here; Schwarzkopf converts it to a copper plus red mix.';
        else if (t === 6) wnote = 'Wella has no listed shade between copper and red.';
        else wnote = 'Wella /44 is "Red Red" (66/44 is Intense Dark Blonde/Red Red). Wella\u2019s /4 is red, not copper.';
        wc = WELLA_LISTED[d] && WELLA_LISTED[d][t];
        out.push(eqRow(TONE_KEYS.wella.brand, WELLA_REG, wc ? [wc] : null, d, t, 'nearest by name', wnote, [SRC.wellaFolder, SRC.wella743, SRC.wella6644], WELLA_NAMES));
      }
      var cands, inote;
      if (t === 0) { cands = [d + '-55']; inote = 'IGORA -55 is the doubled "extra" gold, the strongest numbered gold.'; }
      else if (t === 1) { cands = [d + '-5']; inote = 'IGORA -5 is gold. (-3 is matte, not gold.)'; }
      else if (t === 2) { cands = [d + '-57']; inote = 'IGORA -57 is gold with copper. Schwarzkopf pairs Majirel 7.43 and 6.45 with 7-57.'; }
      else if (t === 4) { cands = [d + '-77', d + '-7']; inote = 'IGORA -7 is copper and -77 is the stronger "extra" version.'; }
      else if (t === 3) { cands = null; inote = 'No IGORA code with copper first and gold second is listed. Schwarzkopf pairs Majirel 7.43 with 7-57 and Koleston 7/43 with a 7-77 mix.'; }
      else if (t === 5) { cands = null; inote = 'IGORA has no single copper-red code listed; Schwarzkopf suggests 6-77 + 6-88 (2:1) for Majirel 6.46.'; }
      else if (t === 6) { cands = null; inote = 'No IGORA code is listed between copper and red; a hairdresser would mix -77 and -88.'; }
      else { cands = [d + '-88']; inote = 'IGORA -8 is red and -88 is the doubled "extra" red.'; }
      out.push(eqRow(TONE_KEYS.igora.brand, IGORA_REG, cands, d, t, 'nearest by name', inote, [SRC.igoraManual, SRC.igoraConv], null));
    } else {
      var bs = BASE_STOPS[t];
      out.push({ brand: TONE_KEYS.loreal.brand, code: loc.code, relation: 'notation used here', listed: true, note: 'L\u2019Or\u00e9al digit .' + bs.loreal + ' is ' + bs.label + '.', source: [SRC.lorealGuide], verified: true });
      out.push(eqRow(TONE_KEYS.wella.brand, WELLA_BASE_REG, bs.wella ? [d + bs.wella] : null, d, t, 'same word',
        bs.wella ? 'Wella ' + bs.wella + ' is ' + bs.label + '.' : 'Wella has no mahogany digit; /5 is red-violet.', [SRC.wellaFolder], null));
      out.push(eqRow(TONE_KEYS.igora.brand, IGORA_BASE_REG, bs.igora && d > 2 ? [d + bs.igora] : null, d, t, 'same word',
        d <= 2 ? 'IGORA has no depth 2 shade.' : bs.igora ? (t === 2 ? 'IGORA -5 is gold, not -3 (matte).' : 'IGORA ' + bs.igora + ' is ' + bs.label + '.') : 'IGORA has no mahogany digit; -6 is chocolate.', [SRC.igoraManual], null));
    }
    return out;
  }

  /* ---------- shade objects ---------- */
  function labelLab(lab) { return [round1(lab[0]), round1(lab[1]), round1(lab[2])]; }

  /* Exact reading: one-decimal depth and the tone as a stop plus a lean towards its neighbour. */
  function exactOf(kind, depth, tone, loc, intensity) {
    var tN = loc.tN, off = tone - tN, hi = RANGES[kind].tone[1];
    var word = kind === 'highlight' ? hlStopWords(tN, intensity) : BASE_STOPS[tN].label;
    var lean = null;
    if (Math.abs(off) >= 0.095) {
      var nb = clamp(tN + (off > 0 ? 1 : -1), 0, hi);
      if (nb !== tN) lean = kind === 'highlight' ? hlStopWords(nb, intensity) : BASE_STOPS[nb].label;
    }
    var toneText = word + (lean ? ', leaning ' + lean : '');
    return { depth: depth.toFixed(1), tone: toneText, text: 'Depth ' + depth.toFixed(1) + ', ' + toneText };
  }

  function finish(kind, depthIn, toneIn, intensityIn, oklab) {
    var rgb = oklabToRgb(oklab);
    var hex = rgbToHex(rgb);
    var rgbQ = hexToRgb(hex); // quantised so readings reproduce from the hex
    var cie = rgbToLab(rgbQ);
    var r = RANGES[kind];
    var depth = round1(clamp(depthIn, r.depth[0], r.depth[1]));
    var tone = round1(clamp(toneIn, r.tone[0], r.tone[1]) * 10) / 10;
    var intensity = kind === 'highlight' ? Math.round(clamp(intensityIn, 0, 1) * 100) / 100 : undefined;
    var loc = locate(kind, depth, clamp(toneIn, r.tone[0], r.tone[1]), intensity);
    var toneNames = kind === 'highlight' ? hlStopWords(loc.tN, intensity) : loc.toneWord;
    var name = cap(depthName(loc.dN)) + ', ' + toneNames;
    var short = 'Depth ' + round1(depth).toFixed(1) + ', ' + toneNames;
    var rd = Math.round;
    var text = 'Depth ' + depth.toFixed(1) + ', nearest ' + loc.code + (loc.between ? ', ' + loc.between.text : '') +
      ' (L\u2019Or\u00e9al numbering). ' + hex.toUpperCase() +
      '. CIELAB (D65) L ' + rd(cie[0]) + ', a ' + rd(cie[1]) + ', b ' + rd(cie[2]) + '.';
    var shade = {
      exact: exactOf(kind, depth, clamp(toneIn, r.tone[0], r.tone[1]), loc, intensity),
      beyondNumbered: null,
      kind: kind, depth: depth, tone: tone, intensity: intensity,
      rgb: rgb, hex: hex, lab: labelLab(cie), labIlluminant: 'D65',
      oklab: oklab, oklch: oklabToOklch(oklab),
      code: loc.code, name: name, depthName: depthName(loc.dN), toneName: toneNames,
      nearest: { depth: loc.dN, tone: loc.tN },
      between: loc.between,
      reading: { text: text, short: short },
      equivalents: equivalents(kind, loc, intensity)
    };
    if (kind === 'highlight') {
      shade.strength = ladderOf(loc.tN, intensity) ? hlStopWords(loc.tN, intensity) : null;
      shade.strengthText = strengthText(intensity);
      shade.beyondNumbered = beyondNumbered(loc, depth, clamp(toneIn, 0, 7), intensity);
    }
    return shade;
  }
  /* Honest flag: where a screen colour sits past what numbered oxidative shades reach. */
  function beyondNumbered(loc, depth, tone, intensity) {
    if (tone < 0.5 && intensity >= 0.35 && depth >= 8.5) {
      return { kind: 'yellow', nearest: d1(loc.dN) + '.33',
        text: 'Brighter than numbered shades go. The strongest numbered golds are the doubled gold tones (' + loc.dN + '.33 in L\u2019Or\u00e9al-style notation, the -55 shades in IGORA, or Wella\u2019s 0/33 mixer), so a clear yellow is usually a direct (semi-permanent) dye on hair lightened to level 9 or 10. Ask your hairdresser about one.',
        source: [SRC.directions, SRC.wellaFolder, SRC.lorealGuide] };
    }
    if (tone >= 3.5 && intensity >= 0.9 && depth >= 7.5) {
      return { kind: 'vivid', nearest: loc.code,
        text: 'At full strength this is at the edge of numbered shades. A hairdresser usually gets here with a copper or red mixer, or a direct dye, on lightened hair. Ask what they would use.',
        source: [SRC.igoraConv, SRC.wellaFolder] };
    }
    return null;
  }
  function d1(x) { return String(x); }
  function strengthText(i) {
    return i < 0.2 ? 'much softer than a standard shade' : i < 0.4 ? 'softer than standard' :
      i < 0.6 ? 'standard strength' : i < 0.85 ? 'stronger than standard' : 'as strong as it goes';
  }

  function highlight(depth, tone, intensity) {
    var r = RANGES.highlight;
    var d = clamp(+depth, r.depth[0], r.depth[1]);
    var t = clamp(+tone, r.tone[0], r.tone[1]);
    var i = clamp(intensity === undefined ? 0.5 : +intensity, 0, 1);
    return finish('highlight', d, t, i, hlLab(d, t, i));
  }
  function base(depth, tone) {
    var r = RANGES.base;
    var d = clamp(+depth, r.depth[0], r.depth[1]);
    var t = clamp(+tone, r.tone[0], r.tone[1]);
    return finish('base', d, t, undefined, baseLab(d, t));
  }
  function make(s) {
    if (s && s.rgb && s.kind) return s;
    if (s && s.kind === 'base') return base(s.depth, s.tone);
    return highlight(s.depth, s.tone, s.intensity);
  }

  /* ---------- relationships ---------- */
  function levelsText(n) {
    var a = Math.abs(n), s = a === 1 ? 'level' : 'levels';
    return round1(a) + ' ' + s;
  }
  function interpolateStopWord(kind, t, i) {
    var r = RANGES[kind].tone, tt = clamp(t, r[0], r[1]);
    var lo = Math.floor(tt), hi = Math.ceil(tt);
    var w = kind === 'highlight' ? function (k) { return hlStopWords(k, i); } : function (k) { return BASE_STOPS[k].label; };
    return lo === hi || tt - lo < 0.3 ? w(Math.round(tt)) : hi - tt < 0.3 ? w(Math.round(tt)) : 'between ' + w(lo) + ' and ' + w(hi);
  }

  function fracWord(a) {
    if (a >= 0.95) return round1(a) + (round1(a) === 1 ? ' level' : ' levels');
    if (Math.abs(a - 0.25) < 0.04) return 'a quarter of a level';
    if (Math.abs(a - 0.5) < 0.04) return 'half a level';
    if (Math.abs(a - 0.75) < 0.04) return 'three quarters of a level';
    if (a < 0.15) return 'a tenth of a level';
    return (Math.round(a * 10) / 10) + ' of a level';
  }
  function adverb(m) { return m < 0.3 ? 'very slightly' : m < 0.7 ? 'slightly' : m < 1.5 ? 'a little' : 'clearly'; }
  function r2(x) { return Math.round(x * 100) / 100; }

  /* describe(from, to): the move from one shade to another, in trade words.
   * describe(b, a) is the exact reverse of describe(a, b). */
  function describe(from, to) {
    var a = make(from), b = make(to);
    var dD = r2(b.depth - a.depth), dT = r2(b.tone - a.tone);
    var sameKind = a.kind === b.kind;
    var dI = a.kind === 'highlight' && b.kind === 'highlight' ? Math.round((b.intensity - a.intensity) * 100) / 100 : 0;
    var parts = [];
    if (Math.abs(dD) >= 0.05) parts.push(fracWord(Math.abs(dD)) + (dD > 0 ? ' lighter' : ' deeper'));
    if (sameKind) {
      if (Math.abs(dT) >= 0.05) {
        var mag = Math.abs(dT), w;
        if (a.kind === 'highlight') w = dT > 0 ? 'redder' : 'more golden';
        else { var tn = clamp(Math.round(a.tone) + (dT > 0 ? 1 : -1), 0, 3); w = 'towards ' + BASE_STOPS[tn].label; }
        var tp = adverb(mag) + ' ' + w;
        if (a.nearest.tone !== b.nearest.tone) tp += ' (' + a.toneName + ' towards ' + b.toneName + ')';
        parts.push(tp);
      }
      if (a.kind === 'highlight' && Math.abs(dI) >= 0.03) parts.push((Math.abs(dI) < 0.1 ? 'very slightly ' : Math.abs(dI) < 0.25 ? 'slightly ' : 'clearly ') + (dI > 0 ? 'stronger' : 'softer'));
    } else {
      parts.push('from ' + a.kind + ' ' + a.toneName + ' to ' + b.kind + ' ' + b.toneName);
    }
    if (!parts.length) parts.push('no change');
    var dE = deltaE2000(a.lab, b.lab);
    return {
      from: a.code, to: b.code, kindFrom: a.kind, kindTo: b.kind,
      depthLevels: dD, toneSteps: sameKind ? dT : null, intensity: dI,
      lighter: dD > 0.05, deeper: dD < -0.05, warmer: sameKind && dT > 0.05 && a.kind === 'highlight',
      deltaE: Math.round(dE * 10) / 10,
      text: parts.join('; '),
      summary: cap(parts.join('; ')) + '.'
    };
  }

  /* lift(base, highlight, opts): how far the highlight has to be lightened, and what shows.
   * kind is 'highlight' (lighter than the base), 'same', or 'lowlight' (deeper than the base). */
  function lift(baseShade, hlShade, opts) {
    opts = opts || {};
    var b = make(baseShade), h = make(hlShade);
    var levels = round1(h.depth - b.depth);
    var coloured = !!opts.baseColoured;
    var kind = levels > 0.5 ? 'highlight' : levels < -0.5 ? 'lowlight' : 'same';
    var need = false, status = 'none', text, support = null, toneNote = null, exposed = null;
    var deepYellow = h.tone < 0.5 && h.depth < 8.5;
    if (kind !== 'highlight') {
      text = (kind === 'lowlight' ? 'Deeper than the base, so this is a lowlight.' : 'Same depth as the base.') +
        ' Nothing needs to be lifted. Colour alone may be enough; your hairdresser will check.';
      if (deepYellow) toneNote = 'This deep it is an amber or gold, not a clear yellow.';
      support = toneNote;
    } else {
      var lv = 'About ' + levelsText(levels) + ' of lift. ';
      if (coloured) {
        status = levels > 3.5 ? 'multiple' : 'likely'; need = true;
        text = lv + 'Colour usually cannot lift colour that is already in the hair, so lightener or a colour remover is likely to be discussed. Your hairdresser will confirm.';
      } else if (levels <= 2) { status = 'unlikely'; text = lv + 'Permanent colour may be enough on natural hair; your hairdresser will check.'; }
      else if (levels <= 3.5) { status = 'possible'; text = lv + 'Right at the limit of permanent colour on natural hair, so your hairdresser may bring in lightener.'; }
      else if (levels <= 5) { status = 'likely'; need = true; text = lv + 'Lightener (or a high-lift colour on a light base) is likely.'; }
      else { status = 'multiple'; need = true; text = lv + 'Lightener is needed, probably in more than one session.'; }
      var ex = Math.round(clamp(h.depth, 3, 10));
      var exLow = Math.floor(clamp(h.depth, 3, 10)), exHigh = Math.ceil(clamp(h.depth, 3, 10));
      var exposedName = exLow === exHigh || h.depth - exLow < 0.3 || exHigh - h.depth < 0.3 ? UNDER[ex].name : UNDER[exLow].name + ' to ' + UNDER[exHigh].name;
      exposed = { depth: ex, name: exposedName, hex: rgbToHex(underRgb(ex)), rgb: underRgb(ex), source: [SRC.lorealGuide, SRC.wellaFolder] };
      support = h.depth <= 7 ? 'At depth ' + h.depth.toFixed(1) + ' lightened hair shows ' + exposedName + (h.tone < 1.5 ? ', which is more orange than this shade, so expect it to be toned.' : ', which already leans towards copper, so orange is the easy direction.') :
        'At depth ' + h.depth.toFixed(1) + ' lightened hair shows ' + exposedName + (h.tone < 1.5 ? ', which is close to this shade already.' : h.tone >= 5.5 ? '. Red has to be put back with colour, so expect toning and more care.' : '. Orange has to be put back with colour, so expect toning and more care.');
      if (deepYellow) toneNote = 'This deep it is an amber or gold, not a clear yellow.';
      else if (h.tone < 0.5) toneNote = 'A clear yellow needs hair lightened to about level 9 or 10 first, so expect lightener and then a direct dye or toner.';
      else if (h.tone >= 5.5) toneNote = 'Reds show up with little lift. Brunette hair already shows red to orange-red when lightened to level 4 or 5, so red goes on easily and stays deeper.';
      if (toneNote) support += ' ' + toneNote;
    }
    return {
      kind: kind, toneNote: toneNote,
      levels: levels, levelsRounded: Math.round(levels), preLightening: status, needsLightener: need,
      exposed: exposed, support: support, limits: LIFT_LIMITS,
      text: text, summary: support ? text + ' ' + support : text
    };
  }

  /* ---------- anchors table for the UI ---------- */
  var anchors = { highlight: [], base: [] };
  HL_DEPTHS.forEach(function (d) {
    HL_STOPS.forEach(function (s) { var sh = highlight(d, s.t, 0.5); anchors.highlight.push({ depth: d, tone: s.t, intensity: 0.5, hex: sh.hex, code: sh.code, name: sh.name }); });
  });
  BASE_DEPTHS.forEach(function (d) {
    BASE_STOPS.forEach(function (s) { var sh = base(d, s.t); anchors.base.push({ depth: d, tone: s.t, hex: sh.hex, code: sh.code, name: sh.name }); });
  });

  var tables = {
    depths: DEPTH_TABLE,
    highlightTones: HL_STOPS,
    baseTones: BASE_STOPS,
    redLadder: RED_LADDER.map(function (c) { return { loreal: '.' + c.code, name: c.name, verified: false, source: SRC.igoraConv, note: 'Digit pattern only. Majirel 6.60 and 6.66 are listed as reds in the Schwarzkopf conversion guide; L\u2019Or\u00e9al\u2019s own guide gives no red strength ladder.' }; }),
    copperLadder: COPPER_LADDER.map(function (c) { return { loreal: '.' + c.code, name: c.name, source: SRC.lorealGuide, verified: true, note: c.code === '04' ? 'Igora marks the strongest copper as -77 "Extra" (retailer wording, unverified)' : '' }; }),
    toneKeys: TONE_KEYS,
    clashes: CLASHES,
    hubConversions: HUB,
    undertones: UNDERTONES,
    liftLimits: LIFT_LIMITS,
    placements: PLACEMENTS,
    safety: SAFETY,
    anchors: anchors,
    sources: SRC,
    notes: {
      notation: 'Codes use L\u2019Or\u00e9al-style digits: depth, a dot, primary tone, secondary tone. Other brands use other digits for the same word.',
      screen: 'Colours on screen are approximations of dyed hair in daylight.',
      cielab: 'CIELAB values are D65, 2 degree observer, computed from the sRGB hex.',
      numbered: 'Numbered oxidative shades run from gold to intense gold at the yellow end. A clear bright yellow normally comes from a direct dye (no developer) on hair lightened to level 9 or 10, so those shades are flagged "beyond numbered".',
      pantone: 'No Pantone codes are given. Hairdressers mix and name colour by brand shade numbers, not Pantone, and a screen cannot match a Pantone chip reliably, so any code would be a guess. Use the depth, tone and brand code instead.'
    }
  };

  var api = {
    version: '1.0.0',
    RANGES: RANGES,
    highlight: highlight, base: base, describe: describe, lift: lift,
    tables: tables,
    convert: {
      rgbToOklab: rgbToOklab, oklabToRgb: oklabToRgb, oklabToOklch: oklabToOklch, oklchToOklab: oklchToOklab,
      rgbToLab: rgbToLab, rgbToHex: rgbToHex, hexToRgb: hexToRgb, deltaE2000: deltaE2000, fitGamut: fitGamut
    },
    _internal: { hlLab: hlLab, baseLab: baseLab, DEPTH_L: DEPTH_L, inGamutLin: inGamutLin, oklabToLin: oklabToLin }
  };

  root.Colour = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
