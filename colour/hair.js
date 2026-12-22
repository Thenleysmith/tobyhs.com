/* hair.js: draws a brunette bob with highlights, wholly in code.
   window.Hair.create(canvas) -> { set(opts), resize(), toBlob(cb), flush() }
   Authored 2D guide curves -> strands (clumped into locks) -> offscreen maps
   (shade/key/spec, highlight priority+weight, body, garment) -> recoloured in a
   WebGL fragment shader (2D fallback available). Lights are uniforms only.
   No external requests, no images. */
(function (global) {
  'use strict';

  var CW = 390, CH = 380, PI = Math.PI;

  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function smooth(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function mix(a, b, t) { return a + (b - a) * t; }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash1(n) { var s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
  function vnoise(x) { var i = Math.floor(x), f = x - i; f = f * f * (3 - 2 * f); return mix(hash1(i), hash1(i + 1), f); }
  function srgb2lin(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function lin2srgb(c) { c = clamp(c, 0, 1); return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; }
  function q8(v) { v = Math.round(v); return v < 0 ? 0 : v > 255 ? 255 : v; }
  function golden(i, off) { var v = (i * 0.6180339887 + off) % 1; return v < 0 ? v + 1 : v; }

  /* ------------------------------------------------------------ curves */
  function cr(p0, p1, p2, p3, t) {
    var t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  }
  // A family: guides (flat [x,y,...] root->tip, same length); at(s,t) is a
  // Catmull-Rom surface through them, so strands interpolate between guides.
  function Fam(G) { this.G = G; this.n = G.length; this.m = G[0].length >> 1; this.cx = new Array(this.m); this.cy = new Array(this.m); }
  Fam.prototype.at = function (s, t, o) {
    var G = this.G, n = this.n, m = this.m, cx = this.cx, cy = this.cy, j;
    var f = clamp(s, 0, 1) * (n - 1), gi = Math.min(n - 2, Math.floor(f)), ft = f - gi;
    var g0 = G[gi > 0 ? gi - 1 : 0], g1 = G[gi], g2 = G[gi + 1], g3 = G[gi + 2 < n ? gi + 2 : n - 1];
    for (j = 0; j < m; j++) { var a = 2 * j, b = a + 1; cx[j] = cr(g0[a], g1[a], g2[a], g3[a], ft); cy[j] = cr(g0[b], g1[b], g2[b], g3[b], ft); }
    var u = clamp(t, 0, 1) * (m - 1), i = Math.min(m - 2, Math.floor(u)), tt = u - i, i0 = i > 0 ? i - 1 : 0, i3 = i + 2 < m ? i + 2 : m - 1;
    o[0] = cr(cx[i0], cx[i], cx[i + 1], cx[i3], tt); o[1] = cr(cy[i0], cy[i], cy[i + 1], cy[i3], tt);
  };
  Fam.prototype.width = function () { var a = [0, 0], b = [0, 0]; this.at(0, 0.5, a); this.at(1, 0.5, b); return Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1])); };

  function mir(g, ax) { var o = g.slice(); for (var i = 0; i < o.length; i += 2) o[i] = 2 * ax - o[i]; return o; }
  function off(g, dx, dy) { var o = g.slice(); for (var j = 0; j < o.length / 2; j++) { o[2 * j] += dx[j] || 0; o[2 * j + 1] += dy[j] || 0; } return o; }
  // lengthen: append points relative to the last point (dx,dy pairs)
  function lengthen(g, rel) { var o = g.slice(), x = g[g.length - 2], y = g[g.length - 1]; for (var i = 0; i < rel.length; i++) o.push(x + rel[i][0], y + rel[i][1]); return o; }

  function shiftTail(g, d) { var o = g.slice(), m = o.length / 2; for (var j = m - 3; j < m; j++) o[2 * j + 1] += d * (j - (m - 4)) / 3; return o; }
  /* ----------------------------------------------------------- styles */
  var DEPTH = { back: 0.50, under: 0.70, mid: 0.88, top: 1.0, framing: 1.02 };

  function guidesSwept(view) {
    var F = {};
    if (view === 'front') {
      var RT = [
        [172, 84, 188, 78, 214, 80, 240, 92, 255, 118, 259, 158, 257, 204, 258, 250, 268, 298, 274, 306],
        [177, 50, 196, 43, 230, 50, 268, 72, 292, 118, 302, 168, 302, 214, 296, 258, 310, 298, 320, 306],
        [184, 10, 210, 5, 248, 12, 288, 42, 314, 100, 326, 160, 326, 216, 314, 262, 330, 298, 342, 306]];
      var LT = [
        [172, 84, 160, 84, 146, 92, 139, 108, 136, 132, 135, 160, 131, 190, 126, 226, 120, 262, 114, 288, 106, 298],
        [177, 50, 158, 47, 134, 57, 116, 80, 104, 118, 98, 160, 96, 196, 98, 232, 104, 266, 98, 290, 86, 300],
        [184, 10, 158, 8, 126, 21, 102, 50, 88, 100, 80, 144, 78, 190, 82, 228, 92, 262, 84, 288, 68, 298]];
      var dxR = [0, 0, 2, 4, 6, 8, 8, 8, 10, 10], dyR = [0, 0, 0, 0, 2, 3, 5, 8, 10, 12];
      F.rt = RT; F.rm = RT.map(function (g) { return off(g, dxR, dyR); });
      F.lt = LT; F.lm = LT.map(function (g) { return off(g, [0, 0, -2, -4, -5, -5, -5, -5, -5, -5, -5], [0, 0, 0, 0, 1, 2, 3, 5, 6, 7, 8]); });
      F.rf = [
        [174, 84, 190, 80, 214, 86, 236, 98, 249, 122, 252, 160, 249, 204, 248, 250, 257, 300, 262, 308],
        [175, 78, 192, 74, 220, 77, 248, 90, 264, 116, 270, 158, 266, 206, 262, 252, 272, 302, 280, 311],
        [176, 72, 192, 67, 224, 70, 258, 84, 278, 112, 288, 158, 284, 208, 280, 254, 290, 304, 300, 312]];
      F.lu = [[150, 120, 138, 160, 130, 200, 126, 240, 122, 280, 118, 306, 112, 316], [104, 100, 92, 150, 86, 200, 84, 245, 84, 280, 80, 306, 72, 316]];
      F.ru = [[226, 96, 242, 116, 249, 150, 250, 188, 249, 226, 250, 262, 256, 296, 264, 312, 270, 320], [260, 90, 290, 112, 308, 150, 314, 196, 313, 238, 312, 272, 316, 300, 324, 314, 332, 320]];
      ['rt', 'rm', 'lt', 'lm', 'rf'].forEach(function (k) { F[k] = F[k].map(function (g) { return shiftTail(g, -20); }); });
      ['lu', 'ru'].forEach(function (k) { F[k] = F[k].map(function (g) { return shiftTail(g, -3); }); });
    } else {
      F.top = [
        [193, 29, 166, 23, 130, 38, 102, 70, 86, 126, 80, 186, 80, 236, 82, 276, 72, 300],
        [186, 50, 160, 46, 126, 70, 104, 118, 94, 172, 94, 226, 98, 266, 96, 290, 90, 304],
        [186, 62, 180, 94, 176, 130, 172, 170, 170, 214, 172, 256, 176, 284, 180, 300, 182, 308],
        [192, 56, 224, 52, 252, 76, 276, 124, 290, 180, 292, 234, 288, 270, 290, 298, 298, 308],
        [194, 29, 222, 22, 264, 34, 298, 66, 316, 118, 322, 180, 320, 236, 318, 278, 328, 304]];
    }
    return F;
  }

  function guidesCentre(view, long) {
    var F = {};
    var ax = 198;
    if (view === 'front') {
      var CL = [
        [198, 86, 182, 84, 160, 90, 143, 110, 133, 144, 130, 190, 132, 238, 135, 284, 128, 301],
        [199, 53, 180, 49, 150, 57, 124, 82, 108, 126, 103, 184, 105, 238, 112, 284, 106, 302],
        [199, 21, 178, 20, 142, 28, 108, 55, 88, 106, 78, 164, 77, 222, 84, 270, 74, 302]];
      var CRr = CL.map(function (g) { var m = mir(g, ax); return off(m, [0, 0, -1, -2, -3, -3, -3, -3, -4], [0, 0, 0, 0, 0, 0, 1, 2, -2]); });
      var FL = [
        [198, 88, 183, 88, 164, 98, 150, 120, 142, 156, 140, 200, 143, 246, 150, 290, 142, 304],
        [199, 80, 182, 78, 160, 88, 142, 112, 132, 150, 129, 198, 131, 248, 139, 292, 130, 306],
        [199, 72, 181, 70, 156, 80, 134, 106, 122, 146, 118, 196, 119, 248, 128, 294, 118, 308]];
      var UL = [[156, 112, 148, 134, 143, 168, 142, 206, 145, 246, 150, 282, 152, 304], [118, 92, 104, 118, 90, 152, 82, 192, 80, 232, 84, 268, 78, 304]];
      F.lt = CL; F.rt = CRr;
      F.lm = CL.map(function (g) { return off(g, [0, 0, -2, -3, -4, -4, -4, -4, -4], [0, 0, 0, 0, 1, 2, 4, 5, 6]); });
      F.rm = CRr.map(function (g) { return off(g, [0, 0, 2, 3, 4, 4, 4, 4, 4], [0, 0, 0, 0, 1, 2, 4, 5, 6]); });
      F.lf = FL; F.rf = FL.map(function (g) { return off(mir(g, ax), [0, 0, -1, -1, -1, -1, -1, -1, -2], [0, 0, 0, 0, 0, 0, 0, 1, -2]); });
      F.lu = UL; F.ru = UL.map(function (g) { return off(mir(g, 196), [0], [2, 0, 0, 0, 0, 0, 0]); });
      if (long) {
        var Lg = function (g, side) { return lengthen(g, [[side * -2, 14], [side * 4, 16]]); };
        ['lt', 'lm'].forEach(function (k) { F[k] = F[k].map(function (g) { return Lg(g, 1); }); });
        ['rt', 'rm'].forEach(function (k) { F[k] = F[k].map(function (g) { return Lg(g, -1); }); });
        F.lf = F.lf.map(function (g) { return lengthen(g, [[-1, 14], [5, 16]]); });
        F.rf = F.rf.map(function (g) { return lengthen(g, [[1, 14], [-5, 16]]); });
        F.lu = F.lu.map(function (g) { return lengthen(g, [[0, 14], [3, 16]]); });
        F.ru = F.ru.map(function (g) { return lengthen(g, [[0, 14], [-3, 16]]); });
      }
    } else {
      F.top = [
        [195, 29, 168, 24, 132, 38, 104, 70, 86, 126, 76, 186, 76, 238, 82, 276, 74, 300],
        [192, 52, 166, 48, 132, 72, 108, 120, 96, 174, 96, 228, 104, 268, 110, 292, 104, 304],
        [194, 62, 192, 98, 190, 140, 190, 190, 190, 240, 191, 272, 192, 290, 193, 300, 194, 306],
        [196, 52, 226, 48, 256, 72, 280, 120, 292, 174, 294, 228, 288, 268, 280, 292, 286, 304],
        [197, 29, 224, 23, 262, 36, 296, 68, 314, 124, 320, 186, 318, 238, 312, 276, 320, 300]];
    }
    return F;
  }

  function backCurtain(x0, hem) {
    var xs = [x0, x0 + 34, x0 + 66, 195, 224, 256, 290], G = [];
    var ys = [100, 140, 185, 228, 262, 284, 0, 0], bow = [1.0, 0.99, 0.985, 0.985, 0.99, 1.0, 1.02, 1.04];
    xs.forEach(function (x, i) {
      var g = [];
      for (var j = 0; j < 8; j++) { var y = j < 6 ? ys[j] : (j === 6 ? hem - 8 : hem + (i === 0 || i === 6 ? -4 : 0)); g.push(195 + (x - 195) * bow[j], y); }
      G.push(g);
    });
    return G;
  }

  function famsFor(style, view) {
    var long = style === 'long', G = style === 'swept' ? guidesSwept(view) : guidesCentre(view, long), out;
    if (view === 'front') {
      if (style === 'swept') {
        out = {
          order: ['back', 'lu', 'ru', '#head', 'lm', 'lt', '#ear', 'rm', 'rt', 'rf'],
          fam: {
            back: { layer: 'back', G: backCurtain(104, 292), nL: 34, dens: 2.8, pm: 0.12, cutB: 0, cutV: 16, flick: 5 },
            lu: { layer: 'under', G: G.lu, nL: 7, dens: 1.3, pm: 0.4, cutB: 0, cutV: 24, flick: 5, side: -1 },
            ru: { layer: 'under', G: G.ru, nL: 7, dens: 1.3, pm: 0.4, cutB: 0, cutV: 24, flick: 5, side: 1 },
            lm: { layer: 'mid', G: G.lm, nL: 8, dens: 1.5, pm: 0.5, cutB: 0, cutV: 18, flick: 7, side: -1, part: -1, wander: 1.3, wave: 8 },
            lt: { layer: 'top', G: G.lt, nL: 8, dens: 1.7, pm: 0.5, cutB: 0, cutV: 18, flick: 7, side: -1, part: -1, slit: 0.1, frameS: 0.42, wander: 1.2, wave: 8 },
            rm: { layer: 'mid', G: G.rm, nL: 9, dens: 1.5, pm: 0.5, cutB: 0, cutV: 20, flick: 10, side: 1, part: 1, wander: 1.4, wave: 9 },
            rt: { layer: 'top', G: G.rt, nL: 10, dens: 1.7, pm: 0.5, cutB: 0, cutV: 20, flick: 10, side: 1, part: 1, slit: 0.1, wander: 1.3, wave: 9 },
            rf: { layer: 'framing', G: G.rf, nL: 6, dens: 1.5, pm: 0.45, cutB: 0, cutV: 18, flick: 10, side: 1, part: 1, wander: 1.0, wave: 9 }
          }
        };
      } else {
        out = {
          order: ['back', 'lu', 'ru', '#head', 'lm', 'rm', 'lt', 'rt', 'lf', 'rf'],
          fam: {
            back: { layer: 'back', G: backCurtain(104, long ? 322 : 296), nL: 34, dens: 2.8, pm: 0.12, cutB: 0, cutV: 16, flick: 5 },
            lu: { layer: 'under', G: G.lu, nL: 7, dens: 1.3, pm: 0.4, cutB: 0, cutV: 24, flick: 6, side: -1 },
            ru: { layer: 'under', G: G.ru, nL: 7, dens: 1.3, pm: 0.4, cutB: 0, cutV: 24, flick: 6, side: 1 },
            lm: { layer: 'mid', G: G.lm, nL: 8, dens: 1.5, pm: 0.5, cutB: 0, cutV: 12, flick: 7, side: -1, part: -1, wander: 1.5 },
            rm: { layer: 'mid', G: G.rm, nL: 8, dens: 1.5, pm: 0.5, cutB: 0, cutV: 12, flick: 7, side: 1, part: 1, wander: 1.5 },
            lt: { layer: 'top', G: G.lt, nL: 9, dens: 1.7, pm: 0.5, cutB: 0, cutV: 12, flick: 7, side: -1, part: -1, slit: 0.1, wander: 1.4 },
            rt: { layer: 'top', G: G.rt, nL: 9, dens: 1.7, pm: 0.5, cutB: 0, cutV: 12, flick: 7, side: 1, part: 1, slit: 0.1, wander: 1.4 },
            lf: { layer: 'framing', G: G.lf, nL: 5, dens: 1.5, pm: 0.45, cutB: 0, cutV: 12, flick: 14, side: -1, part: -1, wander: 1.2 },
            rf: { layer: 'framing', G: G.rf, nL: 5, dens: 1.5, pm: 0.45, cutB: 0, cutV: 12, flick: 14, side: 1, part: 1, wander: 1.2 }
          }
        };
      }
    } else {
      var hem = long ? 30 : 0;
      var topG = G.top.map(function (g, i) { return hem ? lengthen(g, [[(i < 2 ? -1 : 1) * 2, 14], [(i < 2 ? 1 : -1) * 4, 16]]) : g; });
      var midG = topG.map(function (g) { return off(g, [0, 0, 0, 0, -1, -2, -3, -3, -3, -3, -3, -3], [0, 0, 0, 0, 0, 1, 3, 5, 6, 7, 7, 7]); });
      var nape = [[150, 150, 149, 180, 148, 208, 149, 236, 151, 262, 154, 284, 157, 298, 159, 306], [172, 150, 172, 180, 171, 210, 171, 238, 172, 264, 174, 286, 175, 300, 176, 308], [195, 150, 195, 180, 195, 210, 195, 238, 195, 264, 195, 286, 195, 300, 195, 309], [218, 150, 218, 180, 219, 210, 219, 238, 218, 264, 216, 286, 215, 300, 214, 308], [240, 150, 241, 180, 242, 208, 241, 236, 239, 262, 236, 284, 233, 298, 231, 306]];
      if (hem) nape = nape.map(function (g) { return lengthen(g, [[0, 14], [0, 16]]); });
      var fb = [[[108, 96, 92, 130, 80, 170, 75, 214, 77, 256, 85, 291, 93, 305, 99, 311], [122, 104, 108, 138, 98, 176, 95, 218, 97, 258, 104, 288, 111, 300, 116, 306]]];
      fb.push(fb[0].map(function (g) { return mir(g, 196); }));
      if (hem) fb = fb.map(function (a) { return a.map(function (g) { return lengthen(g, [[0, 14], [0, 12]]); }); });
      out = {
        order: ['fl', 'fr', 'under', 'mid', 'top'],
        fam: {
          fl: { layer: 'framing', G: fb[0], nL: 4, dens: 1.3, pm: 0.4, cutB: 0, cutV: 10, flick: 6, side: -1 },
          fr: { layer: 'framing', G: fb[1], nL: 4, dens: 1.3, pm: 0.4, cutB: 0, cutV: 10, flick: 6, side: 1 },
          under: { layer: 'under', G: nape, nL: 8, dens: 1.4, pm: 0.4, cutB: 0, cutV: 24, flick: 5 },
          mid: { layer: 'mid', G: midG, nL: 15, dens: 1.5, pm: 0.3, cutB: 0, cutV: 22, flick: style === 'swept' ? 9 : 6, wander: 1.5 },
          top: { layer: 'top', G: topG, nL: 18, dens: 1.7, pm: 0.3, cutB: 0, cutV: 22, flick: style === 'swept' ? 9 : 6, slit: 0.2, wander: 1.4 }
        }
      };
    }
    var wv = { swept: 8, centre: 7, long: 5 }[style];
    for (var fk in out.fam) if (out.fam[fk].wave === undefined && out.fam[fk].layer !== 'back') out.fam[fk].wave = wv;
    return out;
  }

  /* ----------------------------------------------------------- geometry */
  var NS = 26;
  var GEOM = {}, GKEYS = [];

  function formKey(x, y) {
    var nx = (x - 195) / 128, ny = (y - 140) / 120, r2 = nx * nx + ny * ny, nz = Math.sqrt(Math.max(0, 1 - r2));
    var cyl = smooth(150, 235, y), cx = clamp(nx, -1, 1);
    var Nx = nx, Ny = ny * (1 - cyl), Nz = nz * (1 - cyl) + Math.sqrt(1 - cx * cx) * cyl * 0.85;
    var l = Math.sqrt(Nx * Nx + Ny * Ny + Nz * Nz) || 1;
    var lam = (-0.5 * Nx - 0.55 * Ny + 0.67 * Nz) / l;
    return clamp(0.20 + 0.95 * lam, 0.06, 1.0);
  }
  function specField(x, y, view) {
    var cy0 = view === 'back' ? 150 : 146;
    var nx = (x - 195) / 124, ny = (y - cy0) / 122, rr = Math.sqrt(nx * nx + ny * ny);
    var ring = Math.exp(-Math.pow((rr - 0.80) / 0.085, 2)) * smooth(0.5, -0.05, ny);
    var sideF = 0.55 + 0.45 * clamp(0.5 - nx * 0.9, 0, 1.2);
    var low = 0.34 * Math.exp(-Math.pow((y - 254) / 15, 2)) * smooth(0.12, 0.5, Math.abs(nx));
    return (ring * sideF + low);
  }

  function buildGeom(style, view) {
    var key = style + ':' + view;
    if (GEOM[key]) return GEOM[key];
    var D = famsFor(style, view), R = rng(7000 + style.length * 31 + (view === 'back' ? 99 : 0)), items = [], strandsAll = [];
    var tmp = [0, 0];
    D.order.forEach(function (name) {
      if (name.charAt(0) === '#') { items.push({ type: 'erase', what: name.slice(1) }); return; }
      var sp = D.fam[name], F = new Fam(sp.G), wpx = Math.max(10, F.width());
      var nL = sp.nL, wts = [], sum = 0, i, j, b = 0, fam = { type: 'fam', name: name, spec: sp, F: F, wpx: wpx, locks: [], underlay: null };
      for (i = 0; i < nL; i++) { wts[i] = 0.6 + 0.9 * R(); sum += wts[i]; }
      var dm = DEPTH[sp.layer];
      for (i = 0; i < nL; i++) {
        var a0 = b / sum; b += wts[i]; var a1 = b / sum;
        var lk = { bump: (R() - 0.35) * 8, fl: R() * 1.1 - 0.2, sc: (a0 + a1) / 2, hw: (a1 - a0) / 2 * (0.86 + 0.1 * R()), pm: sp.pm * (0.8 + 0.4 * R()), cutL: sp.cutB + R() * sp.cutV, shF: 0.93 + 0.14 * R(), spF: 0.3 + 0.7 * R(), ph: R() * 6.28, slit: R() < (sp.slit || 0), idx: i, strands: [], poly: null };
        if (lk.slit) { lk.pm = Math.min(0.92, lk.pm + 0.42); lk.cutL += 8; }
        var nS = Math.max(5, Math.round(2 * lk.hw * wpx * sp.dens));
        var offs = []; for (j = 0; j < nS; j++) offs.push((j + 0.15 + 0.7 * R()) / nS * 2 - 1);
        var cxs = [], cys = [], cum = [0];
        for (j = 0; j < NS; j++) { var tt = j / (NS - 1); F.at(lk.sc, tt, tmp); cxs.push(tmp[0]); cys.push(tmp[1]); if (j) cum.push(cum[j - 1] + Math.hypot(cxs[j] - cxs[j - 1], cys[j] - cys[j - 1])); }
        var Lc = cum[NS - 1], tgt = Lc - lk.cutL - 3, tL = 1;
        for (j = 1; j < NS; j++) if (cum[j] >= tgt) { tL = (j - 1 + (tgt - cum[j - 1]) / ((cum[j] - cum[j - 1]) || 1)) / (NS - 1); break; }
        var lp = [], rp = [], M = 14;
        for (j = 0; j < M; j++) {
          var t2 = tL * j / (M - 1), pl = lockPull(lk, t2), hh = lk.hw * 0.8 * (1 - pl) * (1 - 0.8 * smooth(0.84, 1, j / (M - 1)));
          F.at(lk.sc - hh, t2, tmp); lp.push([tmp[0], tmp[1]]); F.at(lk.sc + hh, t2, tmp); rp.push([tmp[0], tmp[1]]);
        }
        F.at(lk.sc, tL, tmp); lk.tip = [tmp[0], tmp[1]]; lk.poly = { l: lp, r: rp };
        var shSum = 0, kSum = 0, cnt = 0;
        for (j = 0; j < nS; j++) {
          var st = genStrand(F, sp, lk, offs[j], R, view);
          st.famName = name; st.lockIdx = i; st.a = st.s0 * wpx;
          lk.strands.push(st); strandsAll.push(st);
          for (var q = 0; q < st.n; q += 3) { shSum += st.sh[q]; kSum += st.ky[q]; cnt++; }
        }
        lk.dm = shSum / cnt; lk.km = kSum / cnt;
        for (j = lk.strands.length - 1; j > 0; j--) { var k2 = Math.floor(R() * (j + 1)), tq = lk.strands[j]; lk.strands[j] = lk.strands[k2]; lk.strands[k2] = tq; }
        fam.locks.push(lk);
      }
      var lu = [], ru = [];
      var tu = sp.layer === 'back' ? 0.58 : sp.layer === 'under' ? 0.5 : (view === 'back' ? 0.72 : 0.7);
      for (j = 0; j < 16; j++) { var t3 = tu * j / 15; F.at(0.04, t3, tmp); lu.push([tmp[0], tmp[1]]); F.at(0.96, t3, tmp); ru.push([tmp[0], tmp[1]]); }
      fam.underlay = { l: lu, r: ru, dm: dm };
      items.push(fam);
    });
    // flyaways: thin escapees from outer strands
    var cand = strandsAll.filter(function (s) { return s.layer !== 'back' && s.layer !== 'under' && (Math.abs(s.off) > 0.55 || s.tipy > 230); });
    var nF = Math.min(90, cand.length >> 2), fly = [];
    for (var f = 0; f < nF; f++) {
      var par = cand[Math.floor(R() * cand.length)], n = par.n, i0 = Math.floor(n * (0.45 + 0.4 * R())), nn = Math.min(n - i0, 7 + Math.floor(R() * 6));
      if (nn < 4) continue;
      var sg = (par.fx > 0 ? 1 : -1) * (R() < 0.7 ? 1 : -1), amp = 4 + 8 * R(), x = new Float32Array(nn + 1), y = new Float32Array(nn + 1), ln = new Float32Array(nn + 1), q2;
      for (q2 = 0; q2 < nn; q2++) {
        var u = q2 / (nn - 1), dd = sg * amp * Math.pow(u, 1.7);
        x[q2] = par.x[i0 + q2] + dd; y[q2] = par.y[i0 + q2] + 0.4 * dd * (R() - 0.3);
      }
      x[nn] = x[nn - 1] + sg * amp * 0.25 + (x[nn - 1] - x[nn - 2]) * 1.5; y[nn] = y[nn - 1] + (y[nn - 1] - y[nn - 2]) * 1.5; nn++;
      ln[0] = par.ln[i0];
      for (q2 = 1; q2 < nn; q2++) ln[q2] = ln[q2 - 1] + Math.hypot(x[q2] - x[q2 - 1], y[q2] - y[q2 - 1]);
      var sh = new Float32Array(nn), sp2 = new Float32Array(nn), ky = new Float32Array(nn);
      for (q2 = 0; q2 < nn; q2++) { var pq = Math.min(par.n - 1, i0 + q2); sh[q2] = par.sh[pq] * 0.95; sp2[q2] = par.sp[pq] * 0.5; ky[q2] = par.ky[pq]; }
      fly.push({ n: nn, x: x, y: y, ln: ln, L: ln[nn - 1], w: 0.5, alpha: 0.55, sh: sh, sp: sp2, ky: ky, parent: par, fly: true, famName: par.famName });
    }
    var cand2 = strandsAll.filter(function (s) { return (s.layer === 'top' || s.layer === 'mid') && Math.abs(s.off) > 0.6; });
    for (f = 0; f < 40 && cand2.length; f++) {
      var pr = cand2[Math.floor(R() * cand2.length)], n2 = pr.n, j0 = Math.floor(n2 * (0.08 + 0.2 * R())), m2 = Math.min(n2 - j0, 6 + Math.floor(R() * 5));
      if (m2 < 4) continue;
      var sg2 = (R() < 0.8 ? 1 : -1) * (pr.fx > 0 ? 1 : -1), am2 = 3 + 6 * R(), x2 = new Float32Array(m2), y2 = new Float32Array(m2), l2 = new Float32Array(m2), sh3 = new Float32Array(m2), sp3 = new Float32Array(m2), ky3 = new Float32Array(m2);
      for (q2 = 0; q2 < m2; q2++) { var u2 = q2 / (m2 - 1); x2[q2] = pr.x[j0 + q2] + sg2 * am2 * Math.pow(u2, 1.4); y2[q2] = pr.y[j0 + q2] - am2 * 0.5 * u2; sh3[q2] = pr.sh[j0 + q2]; sp3[q2] = pr.sp[j0 + q2] * 0.5; ky3[q2] = pr.ky[j0 + q2]; l2[q2] = q2 ? l2[q2 - 1] + Math.hypot(x2[q2] - x2[q2 - 1], y2[q2] - y2[q2 - 1]) : pr.ln[j0]; }
      fly.push({ n: m2, x: x2, y: y2, ln: l2, L: l2[m2 - 1], w: 0.5, alpha: 0.6, sh: sh3, sp: sp3, ky: ky3, parent: pr, fly: true, famName: pr.famName });
    }
    if (style === 'swept' && view === 'front') fly = fly.filter(function (s) { for (var e = 0; e < s.n; e++) if (s.x[e] > 112 && s.x[e] < 140 && s.y[e] > 160 && s.y[e] < 216) return false; return true; });
    var g = { items: items, fly: fly, D: D, view: view, long: style === 'long' };
    GEOM[key] = g; GKEYS.push(key);
    while (GKEYS.length > 3) delete GEOM[GKEYS.shift()];
    return g;
  }

  function lockPull(lk, t) { return lk.pm * Math.pow(smooth(lk.slit ? 0.4 : 0.1, 1, t), 1.25); }
  function genStrand(F, sp, lk, off, R, view) {
    var s0 = lk.sc + off * lk.hw, X = new Float32Array(NS), Y = new Float32Array(NS), o = [0, 0], i;
    var side = sp.side || 0, wamp = sp.wander || 1.0;
    var rW = R(), rW2 = R(), pa = R() * 6.28, pb = R() * 6.28, rE = R(), rP = R(), rT = R(), rJ = R();
    var cutS = lk.cutL + 11 * Math.pow(Math.abs(off), 1.5) * (0.7 + 0.6 * R()) + R() * 3;
    var poff = 0;
    if (sp.part) {
      var cross = 0.04 + 0.5 * smooth(0.3, 1, s0);
      poff = sp.part * (0.9 + 1.2 * R());
      if (R() < cross) poff = -sp.part * (0.5 + 2.4 * R());
    }
    for (i = 0; i < NS; i++) {
      var t = i / (NS - 1), pull = lockPull(lk, t), s = lk.sc + (s0 - lk.sc) * (1 - pull);
      F.at(s, t, o); X[i] = o[0]; Y[i] = o[1];
    }
    var flickAmp = (sp.flick || 0) * (lk.fl * 1.5 + 0.4 * (R() - 0.4)) * 1.0, outSide = side || (X[NS - 1] < 195 ? -1 : 1);
    var edge = 1 + 1.2 * smooth(0.7, 1, s0);
    var dX = new Float32Array(NS), dY = new Float32Array(NS);
    for (i = 0; i < NS; i++) {
      var t2 = i / (NS - 1), ia = Math.max(0, i - 1), ib = Math.min(NS - 1, i + 1), tx = X[ib] - X[ia], ty = Y[ib] - Y[ia], tl = Math.hypot(tx, ty) || 1;
      var nx = -ty / tl, ny = tx / tl, ramp = smooth(0.0, 0.14, t2);
      var d = ramp * (wamp * edge * 0.5 * Math.sin(t2 * 7.5 + lk.ph) + 0.4 * Math.sin(t2 * 17 + pa) * (0.4 + rW) + 0.25 * Math.sin(t2 * 31 + pb));
      d += (rW - 0.3) * 4.5 * smooth(0.8, 1, s0) * smooth(0.08, 0.5, t2);
      d += lk.bump * smooth(0.5, 1, s0) * Math.sin(PI * clamp((t2 - 0.04) / 0.4, 0, 1));
      d += (sp.wave || 0) * Math.sin(t2 * 2 * PI * 1.5 + lk.ph * 0.6 + s0 * 3.2) * smooth(0.3, 0.7, t2);
      var fl = flickAmp * Math.pow(smooth(0.7, 1, t2), 2);
      dX[i] = nx * d + fl * outSide; dY[i] = ny * d;
    }
    for (i = 0; i < NS; i++) {
      var t3 = i / (NS - 1);
      X[i] += dX[i] + poff * (1 - smooth(0.02, 0.14, t3)); Y[i] += dY[i];
    }
    var cum = new Float32Array(NS); for (i = 1; i < NS; i++) cum[i] = cum[i - 1] + Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]);
    var Lfull = cum[NS - 1], Lend = Math.max(Lfull * 0.35, Lfull - cutS), n = NS;
    for (i = 1; i < NS; i++) if (cum[i] >= Lend) { n = i + 1; break; }
    var x = new Float32Array(n), y = new Float32Array(n), ln = new Float32Array(n), sh = new Float32Array(n), spc = new Float32Array(n), ky = new Float32Array(n);
    for (i = 0; i < n; i++) { x[i] = X[i]; y[i] = Y[i]; ln[i] = cum[i]; }
    if (n < NS) {
      var f = (Lend - cum[n - 2]) / ((cum[n - 1] - cum[n - 2]) || 1); f = clamp(f, 0, 1);
      x[n - 1] = mix(X[n - 2], X[n - 1], f); y[n - 1] = mix(Y[n - 2], Y[n - 1], f); ln[n - 1] = Lend;
    }
    var L = ln[n - 1], jit = 1 + (rJ - 0.5) * 0.34, prof = 1 - 0.16 * off * off, dd = DEPTH[sp.layer];
    var nph = R() * 50;
    for (i = 0; i < n; i++) {
      var fk = formKey(x[i], y[i]);
      var root = 0.62 + 0.38 * smooth(0, 70, ln[i]);
      var hemAo = 1 - 0.16 * smooth(240, 305, y[i]);
      sh[i] = clamp(dd * root * prof * jit * lk.shF * hemAo * (0.96 + 0.08 * vnoise(ln[i] * 0.06 + nph)), 0.04, 1.3);
      ky[i] = clamp(fk * (0.9 + 0.2 * prof) * (0.85 + 0.15 * smooth(0, 60, ln[i])), 0.03, 1);
      var ang = Math.atan2((x[i] - 195), -(y[i] - 146));
      var br = smooth(0.2, 0.62, vnoise(ang * 3.1 + lk.idx * 1.7 + 4.3));
      var sf = specField(x[i], y[i], view) * (0.35 + 0.65 * br) * lk.spF * (0.55 + 0.45 * vnoise(ln[i] * 0.045 + nph * 0.7));
      spc[i] = clamp(sf * (sp.layer === 'back' ? 0.2 : sp.layer === 'under' ? 0.45 : 1), 0, 1);
    }
    return { n: n, x: x, y: y, ln: ln, L: L, w: (0.65 + 0.8 * rW2) * (sp.layer === 'back' ? 1.7 : sp.layer === 'under' ? 1.3 : 1), alpha: 0.55 + 0.4 * R(), sh: sh, sp: spc, ky: ky, layer: sp.layer, s0: s0, off: off, rE: rE, rP: rP, rT: rT, fx: x[n - 1] - 195, tipy: y[n - 1] };
  }

  /* --------------------------------------------------------- placements */
  var PLACEMENTS = ['fine', 'classic', 'chunky', 'balayage', 'moneypiece', 'peekaboo'];
  var RIB = {};
  function ribbonsFor(pl, fam, geomKey, ribW) {
    var rk = fam.name.replace(/^([lr])m$/, '$1t').replace(/^mid$/, 'top'), key = geomKey + ':' + rk + ':' + pl;
    if (RIB[key]) return RIB[key];
    var R = rng(900 + pl.length * 17 + rk.length * 131 + rk.charCodeAt(0) * 7), cfg = {
      fine: { pitch: [5, 8], w: [1.2, 2.6] }, classic: { pitch: [12, 19], w: [4, 8] },
      chunky: { pitch: [38, 54], w: [15, 25] }, balayage: { pitch: [14, 26], w: [7, 15] }
    }[pl], rib = [], a = -R() * 3, i = 0;
    if (cfg) {
      var off0 = golden(rk.charCodeAt(0) * 3 + rk.length, 0.3);
      while (a < ribW + 4) {
        var p = cfg.pitch[0] + (cfg.pitch[1] - cfg.pitch[0]) * R(), w = cfg.w[0] + (cfg.w[1] - cfg.w[0]) * R();
        rib.push({ c: a + w / 2, w: w, rank: rk !== 'top' && (pl === 'chunky' || pl === 'balayage') ? clamp((0.55 * golden(i + 1, off0) + 0.3 * clamp((a + w / 2) / ribW, 0, 1)) * (fam.spec.layer === 'framing' ? 0.5 : 1), 0, 1) : rk === 'top' && pl === 'chunky' ? (i % 2 ? 0.5 : 0.05) + 0.4 * golden(i + 1, off0) : golden(i + 1, off0), r: R(), r2: R() });
        a += Math.max(w + 1, p); i++;
      }
    }
    RIB[key] = rib; return rib;
  }
  function nearestRib(rib, a) {
    var best = null, bd = 1e9;
    for (var i = 0; i < rib.length; i++) { var d = Math.abs(rib[i].c - a) / (rib[i].w * 0.5); if (d < bd) { bd = d; best = rib[i]; } }
    return { r: best, d: bd };
  }
  function placeStrand(pl, st, fam, geomKey, farr, ribW) {
    var n = st.n, i, p = 1, layer = st.layer, eligible;
    if (pl === 'moneypiece') eligible = layer === 'framing' || (fam.spec.frameS && st.s0 < fam.spec.frameS);
    else if (pl === 'peekaboo') eligible = layer === 'under' || layer === 'back' || layer === 'mid';
    else eligible = true;
    for (i = 0; i < n; i++) farr[i] = 0;
    if (!eligible) return 9;
    var strong = st.rP < 0.55 ? 1 : st.rP < 0.85 ? 0.72 + 0.28 * st.rT : 0.3 + 0.4 * st.rT;
    var ln0, fade, t0;
    if (pl === 'moneypiece') {
      var fs = fam.spec.frameS || 1, rk = clamp(0.04 + 0.74 * (fam.spec.frameS ? st.s0 / fs : st.s0), 0, 1);
      p = clamp(rk * 0.8 + 0.12 * st.rP + 0.02, 0, 0.94);
      var edge = 1 - 0.4 * smooth(0.55, 1, fam.spec.frameS ? st.s0 / fs : st.s0);
      ln0 = 6 + 22 * st.rE; fade = 20 + 8 * st.rT;
      for (i = 0; i < n; i++) farr[i] = smooth(ln0, ln0 + fade, st.ln[i]) * strong * edge;
      return p;
    }
    if (pl === 'peekaboo') {
      var lr = golden(st.lockIdx * 3 + 1, 0.13);
      p = clamp(lr * 0.82 + 0.10 * st.rP, 0, 0.94);
      ln0 = (layer === 'mid' ? 110 : 10) + 30 * st.rE; fade = layer === 'mid' ? 60 : 24;
      for (i = 0; i < n; i++) farr[i] = smooth(ln0, ln0 + fade, st.ln[i]) * strong;
      return p;
    }
    var rib = ribbonsFor(pl, fam, geomKey, ribW), nr = nearestRib(rib, st.s0 * ribW), r = nr.r, d = nr.d;
    if (!r) return 9;
    var over = Math.max(0, d - (pl === 'fine' ? 0.8 : 0.75) + 0.5 * (st.rE - 0.5));
    p = 0.02 + r.rank * 0.8 + 0.05 * st.rP + over * (pl === 'fine' ? 0.25 : 0.7);
    var fe = 1;
    var soft = fe;
    if (pl === 'fine') { ln0 = 12 + 34 * st.rE; fade = 18 + 12 * st.rT; }
    else if (pl === 'classic') { ln0 = 14 + 30 * st.rE; fade = 18 + 10 * st.rT; }
    else { ln0 = 18 + 30 * r.r + 16 * st.rE; fade = 36 + 22 * st.rT; }
    if (pl === 'balayage') {
      t0 = 0.20 + 0.14 * r.r2 + 0.16 * Math.min(1, d) * (0.6 + 0.4 * st.rE);
      for (i = 0; i < n; i++) { var tf = st.ln[i] / (st.L || 1); farr[i] = smooth(t0, t0 + 0.34, tf) * (0.45 + 0.55 * smooth(0.45, 1, tf)) * strong * soft; }
    } else {
      for (i = 0; i < n; i++) farr[i] = smooth(ln0, ln0 + fade, st.ln[i]) * strong * soft;
    }
    return p;
  }

  /* ------------------------------------------------------------ painting */
  function mkCanvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function HEADS(c) {
    c.beginPath(); c.moveTo(195, 264);
    c.bezierCurveTo(216, 264, 237, 253, 247, 230); c.bezierCurveTo(255, 210, 260, 190, 259, 166); c.bezierCurveTo(258, 118, 238, 52, 195, 48);
    c.bezierCurveTo(152, 52, 132, 118, 131, 166); c.bezierCurveTo(130, 190, 135, 210, 143, 230); c.bezierCurveTo(153, 253, 174, 264, 195, 264); c.closePath(); c.fill();
    c.beginPath(); c.ellipse(195, 92, 104, 58, 0, 0, 2 * PI); c.fill();
    c.beginPath(); c.moveTo(167, 220); c.lineTo(166, 280); c.bezierCurveTo(166, 298, 160, 308, 150, 318); c.lineTo(240, 318); c.bezierCurveTo(230, 308, 224, 298, 224, 280); c.lineTo(223, 220); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(-10, 390); c.lineTo(-10, 372); c.bezierCurveTo(20, 361, 60, 346, 100, 333); c.bezierCurveTo(130, 324, 150, 318, 164, 312); c.lineTo(226, 312); c.bezierCurveTo(240, 318, 260, 324, 290, 333); c.bezierCurveTo(330, 346, 370, 361, 400, 372); c.lineTo(400, 390); c.closePath(); c.fill();
  }
  function earPath(c) {
    c.beginPath(); c.moveTo(134, 168); c.bezierCurveTo(126, 163, 117, 170, 117, 185); c.bezierCurveTo(117, 201, 123, 213, 133, 212); c.lineTo(137, 190); c.closePath();
  }

  function qpoly(c, P, start) {
    var n = P.length;
    if (start) c.moveTo(P[0][0], P[0][1]);
    for (var i = 1; i < n - 1; i++) c.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2);
    c.lineTo(P[n - 1][0], P[n - 1][1]);
  }
  var LP = [], RP = [];
  function strandPath(c, st, wscale, i0, i1) {
    var x = st.x, y = st.y, i, n = st.n, m = i1 - i0 + 1;
    LP.length = m; RP.length = m;
    for (i = i0; i <= i1; i++) {
      var ia = i > 0 ? i - 1 : 0, ib = i < n - 1 ? i + 1 : n - 1, tx = x[ib] - x[ia], ty = y[ib] - y[ia], tl = Math.hypot(tx, ty) || 1;
      var fr = st.ln[i] / (st.L || 1);
      var w = st.w * wscale * (0.7 + 0.3 * smooth(0, 0.07, fr)) * (1 - 0.7 * smooth(0.86, 1, fr)) * 0.5 + 0.05;
      var nx = -ty / tl * w, ny = tx / tl * w;
      var k = i - i0;
      if (!LP[k]) { LP[k] = [0, 0]; RP[k] = [0, 0]; }
      LP[k][0] = x[i] + nx; LP[k][1] = y[i] + ny; RP[k][0] = x[i] - nx; RP[k][1] = y[i] - ny;
    }
    c.beginPath(); qpoly(c, LP, true);
    var R2 = []; for (i = m - 1; i >= 0; i--) R2.push(RP[i]);
    c.lineTo(R2[0][0], R2[0][1]); qpoly(c, R2, false); c.closePath();
  }
  function gradFor(c, st, colfn, i0, i1) {
    var x0 = st.x[i0], y0 = st.y[i0], x1 = st.x[i1], y1 = st.y[i1], dx = x1 - x0, dy = y1 - y0, d2 = dx * dx + dy * dy;
    if (d2 < 0.5) return colfn(i0);
    var g = c.createLinearGradient(x0, y0, x1, y1), last = 0;
    for (var i = i0; i <= i1; i++) {
      var o = clamp(((st.x[i] - x0) * dx + (st.y[i] - y0) * dy) / d2, 0, 1); if (o < last) o = last; last = o;
      g.addColorStop(o, colfn(i));
    }
    return g;
  }

  function paintHair(ctx, G, mode, W, H, pl, geomKey, amount) {
    var cut = 0;   // set below from the strands themselves, so the amount is the share of eligible hair that is coloured
    var k = Math.min(W / CW, H / CH), ox = (W - CW * k) / 2, oy = (H - CH * k) / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.setTransform(k, 0, 0, k, ox, oy);
    var items = G.items, ii, jj, ss, pcache = new Map(), famByName = {};
    items.forEach(function (it) { if (it.name) famByName[it.name] = it; });
    function pOf(st, fam) { var r = pcache.get(st); if (!r) { var fa = new Float32Array(st.n), p = placeStrand(pl, st, fam, geomKey, fa, (famByName[fam.name.replace(/^([lr])m$/, '$1t').replace(/^mid$/, 'top')] || fam).wpx); r = { p: p, f: fa, no: p === 9 }; pcache.set(st, r); } return r; }
    if (mode !== 'A') {
      var ps = [], tot = 0, acc = 0, VIS = { top: 1, framing: 1, mid: 0.4, under: 0.15, back: 0.15 };
      items.forEach(function (it) { if (it.locks) it.locks.forEach(function (lk) { lk.strands.forEach(function (st) { var q = pOf(st, it); if (q.no) return; var w = VIS[st.layer] * st.L; ps.push([q.p, w]); tot += w; }); }); });
      ps.sort(function (a, b) { return a[0] - b[0]; });
      for (ii = 0; ii < ps.length; ii++) { acc += ps[ii][1]; cut = ps[ii][0]; if (acc >= tot * Math.max(0.015, amount || 0)) break; }
      if ((amount || 0) >= 0.995) cut += 1;
    }
    function lockPath(lk) {
      var P1 = lk.poly.l.concat([lk.tip]), P2 = lk.poly.r.slice().reverse();
      ctx.beginPath(); qpoly(ctx, P1, true); ctx.lineTo(P2[0][0], P2[0][1]); qpoly(ctx, P2, false); ctx.closePath();
    }
    function drawStrand(st, fam, wsc) {
      var par = st.fly ? st.parent : st, r = null, tone = 0, colfn, n = st.n, i0 = 0, PIECE = 6;
      if (mode === 'A') {
        colfn = function (i) { return 'rgb(' + q8(st.sh[i] / 1.3 * 255) + ',' + q8(st.sp[i] * 255) + ',' + q8(st.ky[i] * 255) + ')'; };
        ctx.globalAlpha = st.alpha;
      } else {
        r = pOf(par, fam); tone = q8(par.rT * 255);
        var on = 1 - smooth(cut - 0.01, cut + 0.012, r.p);
        if (on < 0.01) colfn = null;
        else colfn = function (i) { return 'rgb(0,' + q8(on * r.f[Math.min(r.f.length - 1, st.fly ? (r.f.length >> 1) : i)] * 255) + ',' + tone + ')'; };
        ctx.globalAlpha = st.alpha;
        if (!colfn) { strandPath(ctx, st, wsc, 0, n - 1); ctx.fillStyle = 'rgb(0,0,128)'; ctx.fill(); ctx.globalAlpha = 1; return; }
      }
      while (i0 < n - 1) {
        var i1 = Math.min(n - 1, i0 + PIECE);
        if (n - 1 - i1 < 3) i1 = n - 1;
        strandPath(ctx, st, wsc, i0, i1);
        ctx.fillStyle = gradFor(ctx, st, colfn, i0, i1);
        ctx.fill();
        if (i1 >= n - 1) break;
        i0 = i1 - 1;
      }
      ctx.globalAlpha = 1;
    }
    for (ii = 0; ii < items.length; ii++) {
      var fam = items[ii];
      if (fam.name === 'top' && G.view === 'back') { ctx.beginPath(); ctx.ellipse(196, 122, 100, 90, 0, 0, 2 * PI); var hy = G.long ? 312 : 282; ctx.moveTo(100, 130); for (var hx = 0; hx <= 48; hx++) ctx.lineTo(100 + hx * 4, hy - 16 * hash1(hx + 3) - 22 * Math.pow(Math.abs(hx - 24) / 24, 3)); ctx.lineTo(292, 130); ctx.closePath(); ctx.fillStyle = mode === 'A' ? 'rgb(' + q8(0.55 / 1.3 * 255) + ',0,' + q8(0.4 * 255) + ')' : 'rgb(0,0,128)'; ctx.fill(); }
      if (fam.type === 'erase') {
        ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000';
        if (fam.what === 'head') { ctx.save(); ctx.translate(195, 150); ctx.scale(0.97, 0.985); ctx.translate(-195, -150); HEADS(ctx); ctx.restore(); } else { earPath(ctx); ctx.fill(); }
        ctx.globalCompositeOperation = 'source-over'; continue;
      }
      if (mode === 'A') {
        ctx.beginPath(); qpoly(ctx, fam.underlay.l, true); var rr = fam.underlay.r.slice().reverse(); ctx.lineTo(rr[0][0], rr[0][1]); qpoly(ctx, rr, false); ctx.closePath();
        ctx.fillStyle = 'rgb(' + q8(fam.underlay.dm * 0.55 / 1.3 * 255) + ',0,' + q8(0.35 * 255) + ')'; ctx.fill();
      }
      for (jj = 0; jj < fam.locks.length; jj++) {
        var lk = fam.locks[jj];
        if (mode === 'A') {
          if (fam.spec.layer !== 'back') {
            // soft contact shadow of the lock onto what is beneath (shadow only, via an off-canvas shape)
            ctx.save();
            ctx.setTransform(k, 0, 0, k, ox - 4000, oy);
            lockPath(lk);
            ctx.globalCompositeOperation = 'source-atop';
            ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 5 * k; ctx.shadowOffsetX = 4000 + 2 * k; ctx.shadowOffsetY = 3 * k;
            ctx.fillStyle = '#000'; ctx.fill();
            ctx.restore();
          }
          lockPath(lk);
          ctx.fillStyle = 'rgb(' + q8(lk.dm * 0.66 / 1.3 * 255) + ',0,' + q8(lk.km * 255) + ')'; ctx.fill();
        } else {
          var ws = 0; for (ss = 0; ss < lk.strands.length; ss++) { var q = pOf(lk.strands[ss], fam); ws += (1 - smooth(cut - 0.01, cut + 0.012, q.p)) * q.f[q.f.length >> 1]; }
          ws = 0.7 * ws / lk.strands.length;
          var y0 = lk.poly.l[0][1], y1 = lk.tip[1], lg = ctx.createLinearGradient(0, Math.min(y0, y1), 0, Math.max(y0, y1) + 1);
          lg.addColorStop(0, 'rgb(0,0,128)'); lg.addColorStop(0.3, 'rgb(0,' + q8(ws * 255) + ',128)'); lg.addColorStop(1, 'rgb(0,' + q8(ws * 255) + ',128)');
          lockPath(lk); ctx.fillStyle = lg; ctx.fill();
        }
        var wsc = 1;
        for (ss = 0; ss < lk.strands.length; ss++) drawStrand(lk.strands[ss], fam, wsc);
      }
    }
    for (ii = 0; ii < G.fly.length; ii++) drawStrand(G.fly[ii], famByName[G.fly[ii].famName], 1);
  }

  /* ------------------------------------------------------------- body */
  function blurCanvas(src, W, H, levels) {
    if (levels === 0) return src;
    var c = src, w = W, h = H, steps = [], i;
    for (i = 0; i < (levels || 4); i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); var n = mkCanvas(w, h), x = n.getContext('2d'); x.imageSmoothingEnabled = true; x.drawImage(c, 0, 0, w, h); steps.push(n); c = n; }
    for (i = steps.length - 2; i >= -1; i--) {
      var tw = i >= 0 ? steps[i].width : W, th = i >= 0 ? steps[i].height : H, n2 = mkCanvas(tw, th), x2 = n2.getContext('2d'); x2.imageSmoothingEnabled = true; x2.drawImage(c, 0, 0, tw, th); c = n2;
    }
    return c;
  }
  // low-alpha edge pixels lose colour precision when un-premultiplied: borrow R,B from solid neighbours
  function fixEdges(d, W, H) {
    var out = new Uint8ClampedArray(d), x, y, i, dx, dy;
    for (y = 1; y < H - 1; y++) for (x = 1; x < W - 1; x++) {
      i = (y * W + x) * 4; var a = d[i + 3]; if (a === 0 || a >= 250) continue;
      var sr = 0, sb = 0, n = 0;
      for (dy = -2; dy <= 2; dy++) for (dx = -2; dx <= 2; dx++) { var j = ((y + dy) * W + x + dx) * 4; if (y + dy >= 0 && y + dy < H && x + dx >= 0 && x + dx < W && d[j + 3] >= 250) { sr += d[j]; sb += d[j + 2]; n++; } }
      if (n) { out[i] = sr / n; out[i + 2] = sb / n; }
    }
    return out;
  }
  function paintBody(view, style, W, H, hairCv) {
    var k = Math.min(W / CW, H / CH), ox = (W - CW * k) / 2, oy = (H - CH * k) / 2;
    var cv = mkCanvas(W, H), c = cv.getContext('2d', { willReadFrequently: true });
    c.setTransform(k, 0, 0, k, ox, oy);
    var front = view === 'front';
    function softBlob(x, y, rx, ry, rot, col, a) { c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(rx, ry); var g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, col.replace('A', a)); g.addColorStop(0.55, col.replace('A', a * 0.55)); g.addColorStop(1, col.replace('A', 0)); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, 2 * PI); c.fill(); c.restore(); }
    var DK = 'rgba(0,0,0,A)', LT = 'rgba(255,0,0,A)';
    c.fillStyle = 'rgb(150,0,0)';
    c.beginPath(); c.moveTo(167, 200); c.lineTo(166, 280); c.bezierCurveTo(166, 298, 160, 308, 148, 320); c.lineTo(242, 320); c.bezierCurveTo(230, 308, 224, 298, 224, 280); c.lineTo(223, 200); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(-10, 390); c.lineTo(-10, 372); c.bezierCurveTo(20, 361, 60, 346, 100, 333); c.bezierCurveTo(130, 324, 150, 318, 164, 312); c.lineTo(226, 312); c.bezierCurveTo(240, 318, 260, 324, 290, 333); c.bezierCurveTo(330, 346, 370, 361, 400, 372); c.lineTo(400, 390); c.closePath(); c.fill();
    c.globalCompositeOperation = 'source-atop';
    softBlob(195, 335, 70, 40, 0, LT, 0.10);
    c.save(); c.beginPath(); c.rect(150, 200, 100, 125); c.clip();
    var ng = c.createLinearGradient(166, 0, 224, 0); ng.addColorStop(0, 'rgba(255,0,0,0.10)'); ng.addColorStop(0.55, 'rgba(0,0,0,0)'); ng.addColorStop(1, 'rgba(0,0,0,0.32)'); c.fillStyle = ng; c.fillRect(150, 200, 100, 125);
    var jg = c.createLinearGradient(0, 240, 0, 300); jg.addColorStop(0, 'rgba(0,0,0,0.62)'); jg.addColorStop(0.45, 'rgba(0,0,0,0.30)'); jg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = jg; c.fillRect(150, 240, 100, 70);
    softBlob(197, 272, 36, 12, 0, DK, 0.35);
    c.restore();
    softBlob(195, 322, 40, 6, 0, DK, 0.12);
    c.globalCompositeOperation = 'source-over';
    if (front) {
      c.fillStyle = 'rgb(88,0,0)';
      c.beginPath(); c.ellipse(195, 92, 104, 58, 0, 0, 2 * PI); c.fill();
      var face = new Path2D();
      face.moveTo(195, 262); face.bezierCurveTo(216, 262, 237, 251, 247, 228); face.bezierCurveTo(255, 208, 260, 190, 259, 166); face.bezierCurveTo(258, 118, 238, 56, 195, 52);
      face.bezierCurveTo(152, 56, 132, 118, 131, 166); face.bezierCurveTo(130, 190, 135, 208, 143, 228); face.bezierCurveTo(153, 251, 174, 262, 195, 262); face.closePath();
      if (style === 'swept') {
        c.fillStyle = 'rgb(138,0,0)'; earPath(c); c.fill();
        c.save(); earPath(c); c.clip();
        softBlob(127, 190, 6, 14, 0.1, DK, 0.55); softBlob(122, 176, 4, 6, 0, LT, 0.25);
        c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(131, 178); c.bezierCurveTo(124, 178, 122, 188, 126, 200); c.stroke();
        c.restore();
      }
      c.fillStyle = 'rgb(160,0,0)'; c.fill(face);
      c.save(); c.clip(face); c.globalCompositeOperation = 'source-atop';
      var bg = c.createLinearGradient(150, 56, 250, 262); bg.addColorStop(0, 'rgba(255,0,0,0.14)'); bg.addColorStop(0.5, 'rgba(0,0,0,0)'); bg.addColorStop(1, 'rgba(0,0,0,0.20)'); c.fillStyle = bg; c.fillRect(120, 40, 150, 230);
      softBlob(262, 175, 50, 110, 0, DK, 0.34);
      softBlob(128, 200, 30, 90, 0, DK, 0.14);
      softBlob(186, 104, 56, 24, 0, LT, 0.14);
      softBlob(164, 190, 24, 32, -0.3, LT, 0.10);
      softBlob(226, 196, 26, 30, 0.3, DK, 0.10);
      softBlob(195, 248, 30, 12, 0, LT, 0.07);
      var jg2 = c.createLinearGradient(0, 214, 0, 266); jg2.addColorStop(0, 'rgba(0,0,0,0)'); jg2.addColorStop(1, 'rgba(0,0,0,0.24)'); c.fillStyle = jg2; c.fillRect(120, 214, 150, 56);
      softBlob(195, 60, 80, 26, 0, DK, 0.36);
      [[166, 202], [224, 202]].forEach(function (p) { var g = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], 24); g.addColorStop(0, 'rgba(150,0,255,0.45)'); g.addColorStop(1, 'rgba(150,0,255,0)'); c.fillStyle = g; c.fillRect(p[0] - 26, p[1] - 26, 52, 52); });
      c.restore();
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    var bl2 = blurCanvas(hairCv, W, H), sc = mkCanvas(W, H), sx = sc.getContext('2d');
    sx.drawImage(bl2, 0, 0); sx.globalCompositeOperation = 'source-in'; sx.fillStyle = '#000'; sx.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'source-atop'; c.globalAlpha = 0.6; c.drawImage(sc, 3 * k, 6 * k); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    var bd = fixEdges(c.getImageData(0, 0, W, H).data, W, H);
    var gc = mkCanvas(W, H), g = gc.getContext('2d', { willReadFrequently: true });
    g.setTransform(k, 0, 0, k, ox, oy);
    g.fillStyle = 'rgb(112,0,0)';
    g.beginPath(); g.moveTo(-10, 390); g.lineTo(-10, 372); g.bezierCurveTo(20, 361, 60, 346, 100, 333); g.bezierCurveTo(130, 324, 150, 318, 164, 312);
    if (front) { g.bezierCurveTo(172, 330, 184, 346, 195, 348); g.bezierCurveTo(206, 346, 218, 330, 226, 312); }
    else { g.bezierCurveTo(176, 322, 186, 326, 195, 326); g.bezierCurveTo(204, 326, 214, 322, 226, 312); }
    g.bezierCurveTo(240, 318, 260, 324, 290, 333); g.bezierCurveTo(330, 346, 370, 361, 400, 372); g.lineTo(400, 390); g.closePath(); g.fill();
    g.save(); g.clip();
    var gg = g.createLinearGradient(0, 0, 390, 0); gg.addColorStop(0, 'rgba(255,0,0,0.12)'); gg.addColorStop(0.5, 'rgba(0,0,0,0)'); gg.addColorStop(1, 'rgba(0,0,0,0.30)'); g.fillStyle = gg; g.fillRect(-10, 300, 410, 90);
    var gv = g.createLinearGradient(0, 310, 0, 380); gv.addColorStop(0, 'rgba(255,0,0,0.10)'); gv.addColorStop(1, 'rgba(0,0,0,0.25)'); g.fillStyle = gv; g.fillRect(-10, 300, 410, 90);
    g.restore();
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.7; g.drawImage(sc, 3 * k, 6 * k); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    return { body: bd, gar: fixEdges(g.getImageData(0, 0, W, H).data, W, H) };
  }

  /* ---------------------------------------------------------------- caches */
  var MAPS = {}, MAPKEYS = [];
  var STATS = { geo: 0, hair: 0, prio: 0, body: 0 };
  function now() { return (global.performance || Date).now(); }
  function getMaps(style, view, W, H) {
    var key = style + ':' + view + ':' + W + 'x' + H;
    if (MAPS[key]) return MAPS[key];
    var t0 = now(), G = buildGeom(style, view), t1 = now(); STATS.geo = t1 - t0;
    var cv = mkCanvas(W, H), cx = cv.getContext('2d', { willReadFrequently: true });
    paintHair(cx, G, 'A', W, H, 'fine', style + ':' + view);
    var hair = cx.getImageData(0, 0, W, H).data, t2 = now(); STATS.hair = t2 - t1;
    var bd = paintBody(view, style, W, H, cv); STATS.body = now() - t2;
    var m = { key: key, style: style, view: view, W: W, H: H, hair: hair, body: bd.body, gar: bd.gar, prio: {}, pkeys: [], G: G };
    MAPS[key] = m; MAPKEYS.push(key);
    while (MAPKEYS.length > 2) delete MAPS[MAPKEYS.shift()];
    return m;
  }
  function getPrio(m, placement, amount) {
    var qa = Math.round(clamp(amount, 0, 1) * 50) / 50, pk = placement + qa;
    if (m.prio[pk]) return m.prio[pk];
    var t0 = now(), cv = mkCanvas(m.W, m.H), cx = cv.getContext('2d', { willReadFrequently: true });
    paintHair(cx, m.G, 'P', m.W, m.H, placement, m.style + ':' + m.view, qa);
    var out = cx.getImageData(0, 0, m.W, m.H).data;
    m.prio[pk] = out; m.pkeys.push(pk);
    while (m.pkeys.length > 3) delete m.prio[m.pkeys.shift()];
    STATS.prio = now() - t0;
    return out;
  }

  /* ------------------------------------------------------------- lights */
  // amb: fill level; key: directional level; fill/keyCol: colours; spec: shine; exp: exposure
  var LIGHTS = {
    daylight: { amb: 0.46, key: 0.95, fill: [0.975, 0.995, 1.02], keyCol: [1.015, 1.0, 0.975], spec: 1.35, exp: 1.0 },
    sun: { amb: 0.16, key: 2.25, fill: [0.80, 0.90, 1.06], keyCol: [1.08, 0.98, 0.82], spec: 2.8, exp: 0.88 },
    shade: { amb: 1.02, key: 0.12, fill: [0.88, 0.95, 1.08], keyCol: [0.90, 0.96, 1.06], spec: 0.15, exp: 0.88 },
    evening: { amb: 0.34, key: 0.95, fill: [1.0, 0.82, 0.63], keyCol: [1.1, 0.89, 0.64], spec: 0.9, exp: 0.74 }
  };
  LIGHTS.indoor = LIGHTS.evening;
  var GARMENT = [0.30, 0.34, 0.37];
  function lin3(c) { return [srgb2lin(c[0]), srgb2lin(c[1]), srgb2lin(c[2])]; }

  /* ----------------------------------------------------------------- shader */
  var VS = 'attribute vec2 p;varying vec2 vUv;void main(){vUv=p*0.5+0.5;gl_Position=vec4(p,0.0,1.0);}';
  var FS = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH', 'precision highp float;', '#else', 'precision mediump float;', '#endif',
    'varying vec2 vUv;uniform sampler2D tHair,tPrio,tBody,tGar;uniform vec3 uBase,uHl,uSkin,uGar,uFill,uKeyCol;uniform float uAmb,uKey,uSpec,uExp,uDark;',
    'vec3 enc(vec3 c){c=clamp(c,0.0,1.0);return mix(c*12.92,1.055*pow(c,vec3(1.0/2.4))-0.055,step(0.0031308,c));}',
    'vec3 soft(vec3 c){vec3 o=max(c-0.85,0.0);return min(c,vec3(0.85))+0.15*(1.0-exp(-o/0.15));}',
    'vec3 lightS(float s){return uAmb*uFill*pow(s,0.6)+uKey*uKeyCol*0.6*pow(s,1.6);}',
    'void main(){',
    ' vec2 uv=vec2(vUv.x,1.0-vUv.y);',
    ' vec4 H=texture2D(tHair,uv);vec4 Pm=texture2D(tPrio,uv);vec4 B=texture2D(tBody,uv);vec4 G=texture2D(tGar,uv);',
        ' float hm=Pm.g;',
    ' vec3 alb=mix(uBase,uHl,hm)*(1.0+0.55*(Pm.b-0.5)*hm);',
    ' vec3 lh=uAmb*uFill+uKey*H.b*uKeyCol;',
    ' vec3 hair=alb*H.r*1.3*lh*uExp;',
    ' hair+=(mix(alb*3.0,vec3(1.0,0.95,0.88),0.10)*0.34*H.g*uSpec*uKeyCol)*(1.0+uDark)*uExp;',
    ' float s=B.r*1.6;',
    ' vec3 skin=uSkin*lightS(s)*uExp;',
    ' skin=mix(skin,skin*vec3(1.0,0.80,0.80),B.b*0.6);',
    ' float sg=G.r*1.6;vec3 gar=uGar*lightS(sg)*uExp;',
    ' vec3 bp=skin*B.a;float ba=B.a;',
    ' bp=gar*G.a+bp*(1.0-G.a);ba=G.a+ba*(1.0-G.a);',
    ' vec3 op=hair*H.a+bp*(1.0-H.a);float oa=H.a+ba*(1.0-H.a);',
    ' vec3 col=oa>0.0?op/oa:vec3(0.0);',
    ' col=enc(soft(col));',
    ' gl_FragColor=vec4(col*oa,oa);',
    '}'
  ].join('\n');

  function compile(gl, type, src) {
    var sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    return sh;
  }
  function makeProgram(gl) {
    var pr = gl.createProgram();
    gl.attachShader(pr, compile(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(pr, compile(gl, gl.FRAGMENT_SHADER, FS));
    gl.bindAttribLocation(pr, 0, 'p');
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    return pr;
  }
  function probeGL() {
    try {
      var c = document.createElement('canvas'), gl = c.getContext('webgl') || c.getContext('experimental-webgl');
      if (!gl) return false;
      makeProgram(gl);
      var ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
      return true;
    } catch (e) { return false; }
  }

  /* ----------------------------------------------------------------- create */
  var STYLES = ['swept', 'centre', 'long'];
  function create(canvas, options) {
    options = options || {};
    var st = { base: [0.20, 0.12, 0.07], highlight: [0.85, 0.45, 0.15], skin: [0.87, 0.69, 0.58], placement: 'chunky', amount: 0.45, view: 'front', light: 'daylight', style: 'swept' };
    var gl = null, prog = null, tex = {}, U = {}, lost = false, mode2d = false, ctx2 = null, pending = false, uploaded = {}, W = 0, H = 0, buf = null;
    var lastCss = [CW, CH];   // last good CSS size: never derived from canvas.width (display:none would compound it)
    var useGL = options.forceFallback ? false : probeGL();
    function initGL() {
      var attrs = { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true };
      gl = canvas.getContext('webgl', attrs) || canvas.getContext('experimental-webgl', attrs);
      if (!gl) throw new Error('no gl');
      prog = makeProgram(gl); gl.useProgram(prog);
      buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      ['uBase', 'uHl', 'uSkin', 'uGar', 'uFill', 'uKeyCol', 'uAmb', 'uKey', 'uSpec', 'uExp', 'uDark', 'tHair', 'tPrio', 'tBody', 'tGar'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
      ['hair', 'prio', 'body', 'gar'].forEach(function (n, i) {
        tex[n] = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[n]);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      });
      gl.uniform1i(U.tHair, 0); gl.uniform1i(U.tPrio, 1); gl.uniform1i(U.tBody, 2); gl.uniform1i(U.tGar, 3);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      uploaded = {};
    }
    if (useGL) { try { initGL(); } catch (e) { useGL = false; gl = null; } }
    if (!useGL) { mode2d = true; ctx2 = canvas.getContext('2d'); }
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost = true; });
    canvas.addEventListener('webglcontextrestored', function () { try { initGL(); lost = false; schedule(); } catch (e) { } });

    function measure() {
      var r = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : { width: 0, height: 0 };
      if (r.width >= 2 && r.height >= 2) lastCss = [r.width, r.height];   // display:none gives 0x0: keep the last good size
      var dpr = Math.min(global.devicePixelRatio || 1, 2);
      if (mode2d) dpr = Math.min(dpr, 1);
      var w = Math.max(2, Math.round(lastCss[0] * dpr)), h = Math.max(2, Math.round(lastCss[1] * dpr));
      if (mode2d) { var cap = 430 / Math.max(w, h); if (cap < 1) { w = Math.round(w * cap); h = Math.round(h * cap); } }
      return [w, h];
    }
    function ensureSize() {
      var m = measure();
      if (m[0] !== canvas.width || m[1] !== canvas.height) { canvas.width = m[0]; canvas.height = m[1]; if (gl) gl.viewport(0, 0, m[0], m[1]); }
      W = m[0]; H = m[1];
    }
    function upload(name, data, w, h, key) {
      if (uploaded[name] === key) return;
      var i = { hair: 0, prio: 1, body: 2, gar: 3 }[name];
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[name]);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      uploaded[name] = key;
    }
    function uniforms() {
      var L = LIGHTS[st.light] || LIGHTS.daylight, b = lin3(st.base), lum = 0.2126 * b[0] + 0.7152 * b[1] + 0.0722 * b[2];
      return { base: b, hl: lin3(st.highlight), skin: lin3(st.skin), gar: lin3(GARMENT), L: L, amount: clamp(st.amount, 0, 1), dark: 0.9 * (1 - smooth(0.012, 0.11, lum)) };
    }
    function draw() {
      if (lost) return;
      ensureSize();
      if (W < 2 || H < 2) return;
      var view = st.view === 'back' ? 'back' : 'front', placement = PLACEMENTS.indexOf(st.placement) >= 0 ? st.placement : 'chunky', style = STYLES.indexOf(st.style) >= 0 ? st.style : 'swept';
      var m = getMaps(style, view, W, H), prio = getPrio(m, placement, st.amount), u = uniforms();
      if (gl) {
        gl.viewport(0, 0, W, H);
        upload('hair', m.hair, W, H, m.key + 'h'); upload('prio', prio, W, H, m.key + placement + Math.round(clamp(st.amount, 0, 1) * 50));
        upload('body', m.body, W, H, m.key + 'b'); upload('gar', m.gar, W, H, m.key + 'g');
        gl.uniform3fv(U.uBase, u.base); gl.uniform3fv(U.uHl, u.hl); gl.uniform3fv(U.uSkin, u.skin); gl.uniform3fv(U.uGar, u.gar);
        gl.uniform3fv(U.uFill, u.L.fill); gl.uniform3fv(U.uKeyCol, u.L.keyCol);
        gl.uniform1f(U.uAmb, u.L.amb); gl.uniform1f(U.uKey, u.L.key); gl.uniform1f(U.uSpec, u.L.spec); gl.uniform1f(U.uExp, u.L.exp); gl.uniform1f(U.uDark, u.dark);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      } else {
        recolor2D(ctx2, m, prio, u, W, H);
      }
    }
    function schedule() {
      if (pending) return; pending = true;
      var go = function () { if (!pending) return; pending = false; try { draw(); } catch (e) { if (global.console) console.error(e); } };
      if (global.requestAnimationFrame) { global.requestAnimationFrame(go); global.setTimeout(go, 250); } else global.setTimeout(go, 16);
    }
    var api = {
      set: function (o) {
        if (o) for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k) && o[k] !== undefined) st[k] = o[k];
        schedule();
      },
      resize: function () { schedule(); },
      flush: function () { pending = false; draw(); },
      toBlob: function (cb, type, quality) { pending = false; try { draw(); } catch (e) { } canvas.toBlob(cb, type || 'image/png', quality); },
      mode: function () { return mode2d ? '2d' : 'webgl'; },
      stats: STATS
    };
    schedule();
    return api;
  }

  function recolor2D(ctx, m, prio, u, W, H) {
    var img = ctx.createImageData(W, H), o = img.data, hd = m.hair, bd = m.body, gd = m.gar, n = W * H, L = u.L;
    var LUT = recolor2D.lut;
    if (!LUT) { LUT = recolor2D.lut = new Uint8Array(4097); for (var i = 0; i <= 4096; i++) LUT[i] = Math.round(lin2srgb(i / 4096) * 255); }
    function soft(c) { return c <= 0.85 ? c : 0.85 + 0.15 * (1 - Math.exp(-(c - 0.85) / 0.15)); }
    var out = [0, 0, 0];
    for (var p = 0; p < n; p++) {
      var Ha = hd[p * 4 + 3] / 255, Ba = bd[p * 4 + 3] / 255, Ga = gd[p * 4 + 3] / 255;
      if (!Ha && !Ba && !Ga) continue;
      var F = prio[p * 4 + 1] / 255, T = prio[p * 4 + 2] / 255, hm = F;
      var tone = 1 + 0.55 * (T - 0.5) * hm, dr = hd[p * 4] / 255 * 1.3, spc = hd[p * 4 + 1] / 255 * L.spec, key = hd[p * 4 + 2] / 255;
      var s = bd[p * 4] / 255 * 1.6, sg = gd[p * 4] / 255 * 1.6, bl = bd[p * 4 + 2] / 255 * 0.6;
      var ps = Math.pow(s, 0.6), pk = Math.pow(s, 1.6), gs = Math.pow(sg, 0.6), gk = Math.pow(sg, 1.6);
      var oa = 0;
      for (var c = 0; c < 3; c++) {
        var alb = mix(u.base[c], u.hl[c], hm) * tone, lh = L.amb * L.fill[c] + L.key * key * L.keyCol[c];
        var hr = alb * dr * lh * L.exp + (mix(alb * 3, c === 0 ? 1 : c === 1 ? 0.95 : 0.88, 0.10) * 0.34 * spc * L.keyCol[c]) * (1 + u.dark) * L.exp;
        var sk = u.skin[c] * (L.amb * L.fill[c] * ps + L.key * L.keyCol[c] * 0.6 * pk) * L.exp;
        sk = mix(sk, sk * (c === 0 ? 1 : 0.8), bl);
        var gr = u.gar[c] * (L.amb * L.fill[c] * gs + L.key * L.keyCol[c] * 0.6 * gk) * L.exp;
        var bp = sk * Ba, ba = Ba; bp = gr * Ga + bp * (1 - Ga); ba = Ga + ba * (1 - Ga);
        var op = hr * Ha + bp * (1 - Ha); oa = Ha + ba * (1 - Ha);
        out[c] = oa > 0 ? op / oa : 0;
      }
      o[p * 4] = LUT[clamp(soft(out[0]), 0, 1) * 4096 | 0]; o[p * 4 + 1] = LUT[clamp(soft(out[1]), 0, 1) * 4096 | 0]; o[p * 4 + 2] = LUT[clamp(soft(out[2]), 0, 1) * 4096 | 0]; o[p * 4 + 3] = Math.round(oa * 255);
    }
    ctx.putImageData(img, 0, 0);
  }

  /* The skin colour as drawn at the middle of the face, so a swatch can match the picture in any light. */
  function skinIn(rgb, light) {
    var L = LIGHTS[light] || LIGHTS.daylight, D = LIGHTS.daylight, c0 = lin3(rgb);
    function lit(Q, s, c) { return (Q.amb * Q.fill[c] * Math.pow(s, 0.6) + Q.key * Q.keyCol[c] * 0.6 * Math.pow(s, 1.6)) * Q.exp; }
    var s = 1, lo = 0, hi = 1.6; for (var i = 0; i < 24; i++) { s = (lo + hi) / 2; if (lit(D, s, 1) > 0.97) hi = s; else lo = s; }
    return c0.map(function (v, c) { v *= lit(L, s, c); if (v > 0.85) v = 0.85 + 0.15 * (1 - Math.exp(-(v - 0.85) / 0.15)); return clamp(lin2srgb(v), 0, 1); });
  }

  global.Hair = { skinIn: skinIn, create: create, placements: PLACEMENTS, styles: STYLES, lights: ['daylight', 'sun', 'shade', 'evening'], stats: STATS, _internals: { buildGeom: buildGeom, maps: function (style, view, pl, W, H, amount) { var m = getMaps(style, view, W, H); return { hair: m.hair, prio: getPrio(m, pl, amount === undefined ? 1 : amount), W: W, H: H }; }, debugPrio: function (style, view, pl, W, H) { var m = getMaps(style, view, W, H), p = getPrio(m, pl, 0.45), c = mkCanvas(W, H), x = c.getContext('2d'), im = x.createImageData(W, H); for (var i = 0; i < W * H; i++) { var a = m.hair[i * 4 + 3]; var f = p[i * 4 + 1]; im.data[i * 4] = f; im.data[i * 4 + 1] = p[i * 4] < 250 ? 255 - p[i * 4] : 0; im.data[i * 4 + 2] = a ? 60 : 0; im.data[i * 4 + 3] = 255; } x.putImageData(im, 0, 0); return c; } } };
})(typeof window !== 'undefined' ? window : this);
