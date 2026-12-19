/* The shared backbone of Perspective and Resilience. Plain script, no dependencies, loaded before each app's own script.
   It holds the map (an azimuthal projection centred on the home: every bearing is true, every straight line from the centre is the
   shortest route, and distance is squeezed logarithmically), the street tiles, the postcode box and the small helpers for panels.
   Each app fills in App with what is its own: what to draw, which rings to show, and what to do when a home has been found. */
'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const gbp = (n, d = 0) => '£' + Number(n).toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
const num = (n, d = 0) => Number(n).toLocaleString('en-GB', { maximumFractionDigits: d });
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const App = {
  geo: { near: [], world: [] }, reach: 20000, // coastlines, and how many kilometres the map shows at first
  nodes: () => [], on: () => false,            // what the lines run to, and whether they are the subject or only decoration
  rings: [.1, 1, 10, 100, 1000, 10000].map(d => [d, d < 1 ? '100 m' : d.toLocaleString('en-GB') + ' km']),
  named: () => true, under: () => {}, caption: () => '', placed: () => {}, // quiet town names, anything painted under the lines, the words on the map, a new home
};

/* ---------- state ---------- */
const S = { home: null, live: {}, thread: null, t: 0, tTo: 1, dmax: 20000, dTo: 20000, night: 0, nightTo: 0 };

/* ---------- geometry ---------- */
const RAD = Math.PI / 180, EARTH = 6371;
let cosH, sinH, lonH;
const setOrigin = (lat, lon) => { cosH = Math.cos(lat * RAD); sinH = Math.sin(lat * RAD); lonH = lon * RAD; };
const polar = (lat, lon) => { // distance km, unit vector (east, north)
  const p = lat * RAD, dl = lon * RAD - lonH, cp = Math.cos(p), sp = Math.sin(p);
  const y = Math.sin(dl) * cp, x = cosH * sp - sinH * cp * Math.cos(dl), h = Math.hypot(x, y);
  return [EARTH * Math.atan2(h, sinH * sp + cosH * cp * Math.cos(dl)), h ? y / h : 0, h ? x / h : 1];
};
const dist = (lat, lon) => polar(lat, lon)[0];
const way = km => km < 1 ? `${Math.round(km * 1000 / 10) * 10 || Math.round(km * 1000)} m` : km < 10 ? `${km.toFixed(1)} km` : `${num(Math.round(km))} km`;
// Long edges are split so that coastlines bend correctly in the warped space.
const ringP = (r, maxDeg) => {
  const out = [];
  for (let i = 0; i < r.length; i++) {
    const [x, y] = r[i];
    if (i && maxDeg) { const [a, b] = r[i - 1], n = Math.abs(x - a) > 180 ? 1 : Math.ceil(Math.hypot(x - a, y - b) / maxDeg); for (let k = 1; k < n && n < 200; k++) out.push(...polar(b + (y - b) * k / n, a + (x - a) * k / n)); }
    out.push(...polar(y, x));
  }
  return Float32Array.from(out);
};
let shapes = {};
const inUK = r => r.some(([x, y]) => x > -12 && x < 9 && y > 48 && y < 62);
const buildShapes = (streets = {}, edge = 0) => {
  shapes = { land: [...App.geo.near.map(r => ringP(r, .6)), ...App.geo.world.filter(r => !inUK(r)).map(r => ringP(r, 4))] };
  for (const k in streets) shapes[k] = streets[k].map(r => ringP(r, 0));
  shapes.edge = edge;
};

/* ---------- map ---------- */
const cv = $('#map'), cx = cv.getContext('2d');
let W = 0, H = 0, R = 0, CX = 0, CY = 0, dpr = 1;
const D0 = .06;
const radius = d => { if (R <= 0) return 0; const lin = d / S.dmax, lg = Math.log(1 + d / D0) / Math.log(1 + S.dmax / D0); return R * (lin + (lg - lin) * S.t); };
const XY = (d, e, n) => { const r = radius(d); return [CX + r * e, CY - r * n]; };
const trace = (rings, close) => {
  cx.beginPath();
  for (const a of rings) {
    for (let i = 0; i < a.length; i += 3) { const r = radius(a[i]), x = CX + r * a[i + 1], y = CY - r * a[i + 2]; i ? cx.lineTo(x, y) : cx.moveTo(x, y); }
    if (close) cx.closePath();
  }
};
const css = getComputedStyle(document.documentElement), C = n => css.getPropertyValue('--' + n).trim();
// Each colour has a day and a night value. Night is used when the power is out, and the two are blended as S.night goes from 0 to 1.
const HEX = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), tone = (n, day, night) => [HEX(C(n) || day), HEX(C('night-' + n) || night || C(n) || day)];
const TONES = { sea: tone('sea'), land: tone('land'), ink: tone('ink'), signal: tone('signal'), home: tone('home'), road: tone('road', '#0c1444'), rail: tone('rail', '#1d33b5'), green: tone('green', '#c9ddb5') };
const COL = {}, hue = (n, a = 1) => { const [d, k] = TONES[n]; return `rgba(${d.map((v, i) => Math.round(v + (k[i] - v) * S.night)).join(',')},${a})`; };
const font = (w, s) => `${w} ${s}px system-ui,-apple-system,"Segoe UI",sans-serif`;
let dash = 0;
const PLACES = [['Westminster', 51.4995, -.1248], ['Heathrow', 51.4677, -.4588], ['Brighton', 50.8225, -.1372], ['Cambridge', 52.2053, .1218], ['Oxford', 51.752, -1.2577], ['London', 51.5074, -.1278], ['Birmingham', 52.4862, -1.8904], ['Manchester', 53.4808, -2.2426], ['Cardiff', 51.4816, -3.1791], ['Edinburgh', 55.9533, -3.1883], ['Belfast', 54.5973, -5.9301], ['Paris', 48.8566, 2.3522], ['Dublin', 53.3498, -6.2603], ['Amsterdam', 52.3676, 4.9041], ['Madrid', 40.4168, -3.7038], ['Rome', 41.9028, 12.4964], ['Warsaw', 52.2297, 21.0122], ['Reykjavik', 64.1466, -21.9426], ['Oslo', 59.9139, 10.7522], ['Istanbul', 41.0082, 28.9784], ['Cairo', 30.0444, 31.2357], ['New York', 40.7128, -74.006], ['Lagos', 6.5244, 3.3792], ['Nairobi', -1.2921, 36.8219], ['Delhi', 28.6139, 77.209], ['Beijing', 39.9042, 116.4074], ['São Paulo', -23.5505, -46.6333], ['Cape Town', -33.9249, 18.4241], ['Sydney', -33.8688, 151.2093], ['Los Angeles', 34.0522, -118.2437]].map(([n, a, b]) => ({ n, ll: [a, b] }));

const draw = () => {
  cx.setTransform(dpr, 0, 0, dpr, 0, 0); for (const k in TONES) COL[k] = hue(k);
  cx.fillStyle = COL.sea; cx.fillRect(0, 0, W, H);
  if (!S.home || R <= 0) return;
  cx.lineJoin = cx.lineCap = 'round';
  cx.fillStyle = COL.land; trace(shapes.land, true); cx.fill();
  const z = Math.max(.6, Math.min(2.2, radius(1) / 90));
  const stroke = (k, col, w) => { if (shapes[k]?.length) { cx.strokeStyle = col; cx.lineWidth = w; trace(shapes[k]); cx.stroke(); } };
  if (shapes.edge) { // close to home the detailed map takes over from the world outline
    cx.save(); cx.beginPath(); cx.arc(CX, CY, radius(shapes.edge), 0, 7); cx.clip(); cx.fillRect(0, 0, W, H);
    cx.fillStyle = COL.green; trace(shapes.green, true); cx.fill(); cx.fillStyle = COL.sea; trace(shapes.water, true); cx.fill(); cx.restore();
  }
  stroke('minor', hue('road', .38), .9 * z); stroke('major', hue('road', .75), 1.7 * z); stroke('rail', hue('rail', .75), 1.1 * z);
  App.under();

  // distance rings
  const scale = [];
  cx.font = font(500, 13); cx.textAlign = 'center'; cx.textBaseline = 'middle';
  for (const [d, s] of App.rings) {
    const r = radius(d); if (r < 22 || r > R * 1.35) continue;
    cx.strokeStyle = hue('road', .28); cx.lineWidth = 1; cx.setLineDash([2, 5]); cx.beginPath(); cx.arc(CX, CY, r, 0, 7); cx.stroke(); cx.setLineDash([]);
    const w = cx.measureText(s).width + 10, y = CY + r;
    if (y < H - 84) { scale.push([CX - w / 2 - 3, y - 11, w + 6, 22]); cx.fillStyle = hue('ink', .82); cx.beginPath(); cx.roundRect(CX - w / 2, y - 9, w, 18, 4); cx.fill(); cx.fillStyle = '#fff'; cx.fillText(s, CX, y + 1); }
  }

  const named = [];
  if (S.t > .85 || S.t < .05) for (const p of PLACES) { const q = p.p || (p.p = polar(p.ll[0], p.ll[1])); if (q[0] > S.dmax * 1.3 || q[0] < S.dmax / 2500 || !App.named(q[0])) continue; named.push([p, ...XY(...q)]); }

  // threads
  const nodes = App.nodes();
  const taken = [[CX - 20, CY - 20, 40, 40], ...scale], placed = [];
  const cap = $('#caption').getBoundingClientRect(), box = cv.getBoundingClientRect();
  if ($('#caption').textContent) taken.push([cap.left - box.left, cap.top - box.top, cap.width, cap.height]);
  taken.push([0, H - 78, W, 78]);
  for (const n of nodes) {
    const [d, e, nn] = n.p || (n.p = polar(n.ll[0], n.ll[1])), [x, y] = XY(d, e, nn);
    if (x < -60 || y < -60 || x > W + 60 || y > H + 60) continue;
    const on = App.on(), w = on ? Math.max(1.4, Math.min(11, n.w || 2)) : 1;
    cx.strokeStyle = on ? COL.signal : hue('signal', .55); cx.lineWidth = w; cx.globalAlpha = n.faint ? .35 : 1;
    if (n.status && n.status !== 'known' && n.status !== 'measured') cx.setLineDash([6, 5]);
    if (n.dot) { cx.globalAlpha = 1; cx.setLineDash([]); placed.push([n, x, y, 3.5]); continue; } // a place worth knowing about, without a line
    if (n.stop) { placed.push([n, x, y, 4]); cx.globalAlpha = 1; continue; } // a station or airport that a journey passes through
    if (n.path) { // a journey drawn leg by leg
      const dots = []; for (const leg of n.path) { cx.lineWidth = leg.fly ? 2 : 4; cx.setLineDash(leg.fly ? [7, 6] : []); cx.beginPath(); leg.p.forEach((q, i) => { const a = XY(...q); i ? cx.lineTo(...a) : cx.moveTo(...a); dots.push(a); }); cx.stroke(); } cx.setLineDash([]);
      if (!calm.matches && S.t > .9) { // one traveller per journey
        const len = dots.map((a, i) => i ? Math.hypot(a[0] - dots[i - 1][0], a[1] - dots[i - 1][1]) : 0), all = len.reduce((a, b) => a + b, 0); let at = dash * 1.6 % (all + 60), i = 1; while (i < len.length && at > len[i]) at -= len[i++];
        if (i < len.length) { const f = len[i] ? at / len[i] : 0, [a, b] = [dots[i - 1], dots[i]]; cx.fillStyle = '#fff'; cx.strokeStyle = COL.ink; cx.lineWidth = 2; cx.beginPath(); cx.arc(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, 4.5, 0, 7); cx.fill(); cx.stroke(); }
      }
      placed.push([n, x, y, 6]); continue;
    }
    cx.beginPath(); cx.moveTo(CX, CY); cx.lineTo(x, y); cx.stroke(); cx.setLineDash([]);
    if (on && !calm.matches && S.t > .9) { // moving beads show which way things flow
      const L = Math.hypot(x - CX, y - CY), dir = n.out ? 1 : -1;
      cx.fillStyle = '#fff';
      for (let k = ((dash * dir) % 46 + 46) % 46; k < L; k += 46) { cx.beginPath(); cx.arc(CX + (x - CX) * k / L, CY + (y - CY) * k / L, Math.max(1.3, w * .3), 0, 7); cx.fill(); }
    }
    cx.globalAlpha = 1;
    placed.push([n, x, y, on ? 4 + Math.min(4, w * .5) : 3]);
  }
  for (const [n, x, y, r] of placed) { cx.fillStyle = COL.signal; cx.strokeStyle = '#fff'; cx.lineWidth = 1.6; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill(); cx.stroke(); }
  // labels: first come first served, never on top of one another
  for (const e of document.querySelectorAll('#credit, #mapctl .seg')) { const q = e.getBoundingClientRect(); taken.push([q.left - box.left - 2, q.top - box.top - 2, q.width + 4, q.height + 4]); }
  let left = W < 500 ? 3 : 99;
  for (const [n, x, y, r] of placed) {
    if (!n.label || !left) continue;
    cx.font = font(700, 14); const a = n.label, b = n.sub || way(n.p[0]);
    const wa = cx.measureText(a).width; cx.font = font(500, 13); const w = Math.max(wa, cx.measureText(b).width) + 12, h = 37;
    const spots = [[x + r + 5, y - h / 2], [x - r - 5 - w, y - h / 2], [x - w / 2, y - r - 5 - h], [x - w / 2, y + r + 5]];
    if (x < CX) spots.unshift(spots.splice(1, 1)[0]);
    const spot = spots.find(([l, t]) => l > 6 && t > 6 && l + w < W - 6 && t + h < H - 6 && !taken.some(q => l < q[0] + q[2] && l + w > q[0] && t < q[1] + q[3] && t + h > q[1]));
    if (!spot) continue;
    left--; taken.push([spot[0] - 2, spot[1] - 2, w + 4, h + 4]);
    cx.fillStyle = '#fff'; cx.beginPath(); cx.roundRect(spot[0], spot[1], w, h, 5); cx.fill();
    cx.textAlign = 'left'; cx.textBaseline = 'alphabetic'; cx.fillStyle = COL.ink;
    cx.font = font(700, 14); cx.fillText(a, spot[0] + 6, spot[1] + 16); cx.font = font(500, 13); cx.fillStyle = C('soft'); cx.fillText(b, spot[0] + 6, spot[1] + 31);
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
  }
  for (const [, x, y, r] of placed) taken.push([x - r, y - r, 2 * r, 2 * r]);
  for (const [p, x, y] of named) { // quiet names, only where there is room
    if (nodes.some(n => n.label === p.n)) continue;
    cx.font = font(500, 13); const w = cx.measureText(p.n).width + 8, l = x - w / 2, t = y - 8; if (l < 6 || t < 6 || l + w > W - 6 || t + 16 > H - 6 || taken.some(q => l < q[0] + q[2] && l + w > q[0] && t < q[1] + q[3] && t + 16 > q[1])) continue;
    taken.push([l, t, w, 16]); cx.lineWidth = 3.5; cx.strokeStyle = COL.land; cx.strokeText(p.n, x, y); cx.fillStyle = COL.road; cx.fillText(p.n, x, y);
  }
  cx.fillStyle = COL.ink; cx.beginPath(); cx.arc(CX, CY, 9, 0, 7); cx.fill(); cx.fillStyle = COL.home; cx.beginPath(); cx.arc(CX, CY, 6, 0, 7); cx.fill();
};

let raf = 0, last = 0;
const tick = now => {
  raf = 0; const dt = Math.min(50, now - last || 16); last = now; let go = false;
  if (Math.abs(S.tTo - S.t) > .0005) { S.t += Math.sign(S.tTo - S.t) * Math.min(Math.abs(S.tTo - S.t), dt / 2400); go = true; } else S.t = S.tTo;
  const a = Math.log(S.dmax), b = Math.log(S.dTo);
  if (Math.abs(b - a) > .002) { S.dmax = Math.exp(a + (b - a) * Math.min(1, dt / 160)); go = true; } else S.dmax = S.dTo;
  if (S.night !== S.nightTo) { const k = S.nightTo - S.night; S.night = calm.matches || Math.abs(k) < .01 ? S.nightTo : S.night + Math.sign(k) * Math.min(Math.abs(k), dt / 900); go = true; }
  if (App.on() && !calm.matches) { dash += dt * .028; go = true; }
  draw(); if (go && !document.hidden) wake();
};
const wake = () => { raf ||= requestAnimationFrame(tick); };
document.addEventListener('visibilitychange', () => { last = 0; wake(); });
const size = new ResizeObserver(() => {
  const b = cv.parentElement.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = b.width; H = b.height;
  cv.width = W * dpr; cv.height = H * dpr; R = Math.min(W, H - 60) * .5; if (W > H) R = Math.min(W * .5, H * .56); CX = W / 2; CY = (H - 40) / 2; wake();
});
size.observe(cv.parentElement);
const setWarp = v => { S.tTo = v; if (calm.matches) S.t = v; $$('#warp button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === v)); caption(); wake(); };
const setReach = d => { S.dTo = d; if (calm.matches) S.dmax = d; $$('#reachctl button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.d === d)); wake(); };
if ($('#warp')) $('#warp').onclick = e => { const b = e.target.closest('button'); if (b) setWarp(+b.dataset.v); };
if ($('#reachctl')) $('#reachctl').onclick = e => { const b = e.target.closest('button'); if (b) setReach(+b.dataset.d); };
const caption = () => { $('#caption').textContent = App.caption(); };

/* ---------- live data ---------- */
const get = async (u, ms = 12000) => { const r = await fetch(u, { signal: AbortSignal.timeout(ms) }); if (!r.ok) throw Error(r.status); return r.json(); };
const CODE = /^[A-Z]\d{8}$/, safe = (v, re) => { if (!re.test(v)) throw Error('Unexpected reply'); return v; };
const real = v => { const n = Number(v); if (v === null || v === '' || !Number.isFinite(n)) throw Error('Unexpected reply'); return n; };
const link = u => /^https:\/\//i.test(u) ? esc(u) : '#'; // an outside service can never hand us a script disguised as a link
const clock = iso => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });

/* ---------- helpers for panels ---------- */
const tag = k => ({ measured: '<span class="tag">Measured</span>', modelled: '<span class="tag e">Modelled</span>', estimate: '<span class="tag e">Estimate</span>', national: '<span class="tag n">National figure, not yours</span>' }[k]);
const bars = (rows, f, top = 0) => { const m = Math.max(top, ...rows.map(r => r.v), 1e-9); return '<div class="bars">' + rows.map(r => `<div class="bar${r.hot ? ' hot' : ''}"><span>${esc(r.l)}</span><span>${esc(f(r.v))}</span><u data-w="${(100 * r.v / m).toFixed(1)}"></u></div>`).join('') + '</div>'; };
const sources = (how, list) => `<details><summary>How we know, and what we don't</summary><p class="note">${how}</p><p class="note"><b>Measured</b> was counted or recorded. <b>Modelled</b> was worked out by an official body. <b>Estimate</b> is our own sum.</p><ul>${list.map(([t, u]) => `<li><a href="${link(u)}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join('')}</ul></details>`;

/* ---------- street tiles ---------- */
// Streets come as vector tiles from OpenFreeMap, which carries OpenStreetMap data. This reads only the parts of the format we draw.
const readTile = buf => {
  const b = new Uint8Array(buf), text = (a, z) => new TextDecoder().decode(b.subarray(a, z)), out = {};
  const int = c => { let v = 0, m = 1, x; do { x = b[c.i++]; v += (x & 127) * m; m *= 128; } while (x > 127); return v; };
  const walk = (a, z, on) => { const c = { i: a }; z = Math.min(z, b.length); while (c.i < z) { const t = int(c), f = Math.floor(t / 8), w = t & 7; if (w === 0) on(f, int(c)); else if (w === 2) { const n = int(c), s = c.i; c.i += n; on(f, s, s + n); } else if (w === 5) c.i += 4; else if (w === 1) c.i += 8; else throw Error('Unreadable map tile'); } };
  const zig = v => v % 2 ? -(v + 1) / 2 : v / 2;
  if (b.length > 4e6) throw Error('Map tile too big'); let points = 0;
  walk(0, b.length, (f, a, z) => {
    if (f !== 3 || z === undefined) return; let name = '', size = 4096; const keys = [], vals = [], raw = [];
    walk(a, z, (f, a, z) => { if (z === undefined) { if (f === 5) size = a || 4096; } else if (f === 1) name = text(a, z); else if (f === 2) raw.push([a, z]); else if (f === 3) keys.push(text(a, z)); else if (f === 4) { let v = 1; walk(a, z, (f, a, z) => { if (f === 1 && z) v = text(a, z); }); vals.push(v); } });
    out[name] = raw.map(([a, z]) => {
      const p = new Map(), lines = [];
      walk(a, z, (f, a, z) => {
        const c = { i: a }; z = Math.min(z ?? 0, b.length);
        if (f === 2) while (c.i < z) { const k = int(c); p.set(keys[k], vals[int(c)]); }
        if (f === 4) { let x = 0, y = 0; while (c.i < z) { const t = int(c), op = t & 7; if (op === 7) continue; for (let n = t >> 3; n > 0 && c.i < z; n--) { x += zig(int(c)); y += zig(int(c)); if (++points > 4e5) throw Error('Map tile too big'); if (op === 1) lines.push([]); lines.at(-1)?.push([x / size, y / size]); } } }
      });
      return { p, lines };
    });
  });
  return out;
};
const TILES = 'https://tiles.openfreemap.org/', N14 = 2 ** 14; let tileUrl;
const streetsLive = async h => { // the nine tiles around the home, each about 1.5 km across
  tileUrl ||= (await get(TILES + 'planet')).tiles[0]; if (!String(tileUrl).startsWith(TILES)) throw Error('Unexpected map address');
  const tx = Math.floor((h.lon + 180) / 360 * N14), ty = Math.floor((1 - Math.asinh(Math.tan(h.lat * RAD)) / Math.PI) / 2 * N14);
  const at = (x, y) => [x / N14 * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * y / N14))) / RAD];
  const out = { major: [], minor: [], rail: [], green: [], water: [] }; let ok = 0;
  const edge = Math.min(dist(h.lat, at(tx - 1, ty)[0]), dist(h.lat, at(tx + 2, ty)[0]), dist(at(tx, ty - 1)[1], h.lon), dist(at(tx, ty + 2)[1], h.lon));
  await Promise.allSettled([-1, 0, 1].flatMap(i => [-1, 0, 1].map(async j => {
    const r = await fetch(tileUrl.replace('{z}', 14).replace('{x}', tx + i).replace('{y}', ty + j), { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw Error(r.status);
    const t = readTile(await r.arrayBuffer()), ll = l => l.map(([x, y]) => at(tx + i + x, ty + j + y)); ok++;
    for (const { p, lines } of t.transportation || []) {
      const c = p.get('class'), k = /^(motorway|trunk|primary|secondary)$/.test(c) ? 'major' : /^(tertiary|minor)$/.test(c) ? 'minor' : c === 'rail' && !p.has('service') && p.get('brunnel') !== 'tunnel' ? 'rail' : 0;
      if (k) for (const l of lines) { let run = []; for (const q of ll(l)) { if (dist(q[1], q[0]) < edge) run.push(q); else { if (run.length > 1) out[k].push(run); run = []; } } if (run.length > 1) out[k].push(run); }
    }
    for (const { p, lines } of t.landcover || []) if (p.get('class') === 'wood' || /^(park|garden|recreation_ground|village_green)$/.test(p.get('subclass'))) out.green.push(...lines.map(ll));
    for (const { lines } of t.water || []) out.water.push(...lines.map(ll));
  })));
  if (!ok) throw Error('No map tiles'); return { streets: out, edge };
};

/* ---------- postcode ---------- */
let asking = 0;
const go = async pc => {
  const turn = ++asking, msg = $('#pcmsg'); msg.textContent = 'Finding ' + pc.toUpperCase() + '…';
  try {
    const r = (await get('https://api.postcodes.io/postcodes/' + encodeURIComponent(pc.replace(/\s/g, '')))).result;
    if (turn !== asking) return; // a later postcode has been typed since
    if (![r.latitude, r.longitude].every(Number.isFinite)) throw Error('404');
    place({ postcode: safe(r.postcode, /^[A-Z\d]{2,4} \d[A-Z]{2}$/), outcode: safe(r.outcode, /^[A-Z\d]{2,4}$/), lat: r.latitude, lon: r.longitude, country: r.country, region: r.region, district: r.codes.admin_district, districtName: r.admin_district, ward: r.admin_ward, constituency: r.parliamentary_constituency_2024 || r.parliamentary_constituency, lsoa: r.codes.lsoa });
    msg.textContent = '';
  } catch (e) { if (turn === asking) msg.textContent = e.message === '404' ? 'We can’t find that postcode. Check it and try again.' : `The postcode service is not answering, so this is still ${S.home.postcode}. Try again in a minute.`; }
};
const place = h => {
  S.home = h; S.live = {}; S.thread = null; setOrigin(h.lat, h.lon); $('#pc').value = h.postcode;
  buildShapes(); PLACES.forEach(n => delete n.p); // positions belong to the previous home
  S.t = calm.matches ? 1 : 0; S.dmax = S.dTo = App.reach; setWarp(1); App.placed(h);
  S.streets = undefined; streetsLive(h).then(s => { if (S.home === h) { buildShapes(s.streets, s.edge); S.streets = true; wake(); } }).catch(() => { if (S.home === h) S.streets = false, $('#pcmsg').textContent = 'Street detail is not loading, so the centre of the map is blank.'; });
};
$('#pcform').onsubmit = e => { e.preventDefault(); const v = $('#pc').value.trim(); if (v) go(v); };
