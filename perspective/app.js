/* Perspective prototype. Plain script, no dependencies.
   The map is an azimuthal projection centred on the home: every bearing is true, every straight line from
   the centre is the shortest route, and distance is squeezed logarithmically so street and planet share one picture. */
{
const PV = window.PV, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const gbp = (n, d = 0) => '£' + Number(n).toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
const num = (n, d = 0) => Number(n).toLocaleString('en-GB', { maximumFractionDigits: d });
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const DEMO = 'HX7 7BY';

/* ---------- state ---------- */
const S = { home: null, live: {}, thread: null, t: 0, tTo: 1, dmax: 20000, dTo: 20000,
  ans: { band: 'D', salary: null, tenure: null, items: ['cotton t-shirt', 'banana', 'coffee'], visits: 3, spend: 4 } };
const fresh = JSON.stringify(S.ans);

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
  shapes = { land: [...PV.geo.near.map(r => ringP(r, .6)), ...PV.geo.world.filter(r => !inUK(r)).map(r => ringP(r, 4))] };
  for (const k in streets) shapes[k] = streets[k].map(r => ringP(r, 0));
  shapes.edge = edge;
};

/* ---------- map ---------- */
const cv = $('#map'), cx = cv.getContext('2d');
let W = 0, H = 0, R = 0, CX = 0, CY = 0, dpr = 1;
const D0 = .06;
const radius = d => { const lin = d / S.dmax, lg = Math.log(1 + d / D0) / Math.log(1 + S.dmax / D0); return R * (lin + (lg - lin) * S.t); };
const XY = (d, e, n) => { const r = radius(d); return [CX + r * e, CY - r * n]; };
const trace = (rings, close) => {
  cx.beginPath();
  for (const a of rings) {
    for (let i = 0; i < a.length; i += 3) { const r = radius(a[i]), x = CX + r * a[i + 1], y = CY - r * a[i + 2]; i ? cx.lineTo(x, y) : cx.moveTo(x, y); }
    if (close) cx.closePath();
  }
};
const css = getComputedStyle(document.documentElement), C = n => css.getPropertyValue('--' + n).trim();
const COL = { sea: C('sea'), deep: C('deep'), land: C('land'), ink: C('ink'), signal: C('signal'), home: C('home') };
const font = (w, s) => `${w} ${s}px system-ui,-apple-system,"Segoe UI",sans-serif`;
let dash = 0;
const PLACES = [['Westminster', 51.4995, -.1248], ['Heathrow', 51.4677, -.4588], ['Brighton', 50.8225, -.1372], ['Cambridge', 52.2053, .1218], ['Oxford', 51.752, -1.2577], ['London', 51.5074, -.1278], ['Birmingham', 52.4862, -1.8904], ['Manchester', 53.4808, -2.2426], ['Cardiff', 51.4816, -3.1791], ['Edinburgh', 55.9533, -3.1883], ['Belfast', 54.5973, -5.9301], ['Paris', 48.8566, 2.3522], ['Dublin', 53.3498, -6.2603], ['Amsterdam', 52.3676, 4.9041], ['Madrid', 40.4168, -3.7038], ['Rome', 41.9028, 12.4964], ['Warsaw', 52.2297, 21.0122], ['Reykjavik', 64.1466, -21.9426], ['Oslo', 59.9139, 10.7522], ['Istanbul', 41.0082, 28.9784], ['Cairo', 30.0444, 31.2357], ['New York', 40.7128, -74.006], ['Lagos', 6.5244, 3.3792], ['Nairobi', -1.2921, 36.8219], ['Delhi', 28.6139, 77.209], ['Beijing', 39.9042, 116.4074], ['São Paulo', -23.5505, -46.6333], ['Cape Town', -33.9249, 18.4241], ['Sydney', -33.8688, 151.2093], ['Los Angeles', 34.0522, -118.2437]].map(([n, a, b]) => ({ n, ll: [a, b] }));

const draw = () => {
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cx.fillStyle = COL.sea; cx.fillRect(0, 0, W, H);
  if (!S.home) return;
  cx.lineJoin = cx.lineCap = 'round';
  cx.fillStyle = COL.land; trace(shapes.land, true); cx.fill();
  const z = Math.max(.6, Math.min(2.2, radius(1) / 90));
  const stroke = (k, col, w) => { if (shapes[k]?.length) { cx.strokeStyle = col; cx.lineWidth = w; trace(shapes[k]); cx.stroke(); } };
  if (shapes.edge) { // close to home the detailed map takes over from the world outline
    cx.save(); cx.beginPath(); cx.arc(CX, CY, radius(shapes.edge), 0, 7); cx.clip(); cx.fillRect(0, 0, W, H);
    cx.fillStyle = '#c9ddb5'; trace(shapes.green, true); cx.fill(); cx.fillStyle = COL.sea; trace(shapes.water, true); cx.fill(); cx.restore();
  }
  stroke('minor', 'rgba(12,20,68,.38)', .9 * z); stroke('major', 'rgba(12,20,68,.75)', 1.7 * z); stroke('rail', 'rgba(29,51,181,.75)', 1.1 * z);

  // distance rings
  const scale = [];
  cx.font = font(500, 13); cx.textAlign = 'center'; cx.textBaseline = 'middle';
  for (const d of [.1, 1, 10, 100, 1000, 10000]) {
    const r = radius(d); if (r < 22 || r > R * 1.35) continue;
    cx.strokeStyle = 'rgba(12,20,68,.28)'; cx.lineWidth = 1; cx.setLineDash([2, 5]); cx.beginPath(); cx.arc(CX, CY, r, 0, 7); cx.stroke(); cx.setLineDash([]);
    const s = d < 1 ? '100 m' : num(d) + ' km', w = cx.measureText(s).width + 10, y = CY + r;
    if (y < H - 84) { scale.push([CX - w / 2 - 3, y - 11, w + 6, 22]); cx.fillStyle = 'rgba(12,20,68,.82)'; cx.beginPath(); cx.roundRect(CX - w / 2, y - 9, w, 18, 4); cx.fill(); cx.fillStyle = '#fff'; cx.fillText(s, CX, y + 1); }
  }

  const named = [];
  if (S.t > .85 || S.t < .05) for (const p of PLACES) { const q = p.p || (p.p = polar(p.ll[0], p.ll[1])); if (q[0] > S.dmax * 1.3 || q[0] < S.dmax / 2500 || (q[0] < 25 && S.home.region !== 'London')) continue; named.push([p, ...XY(...q)]); }

  // threads
  const nodes = S.thread ? (threadById(S.thread).nodes?.() || []) : idleNodes();
  const taken = [[CX - 20, CY - 20, 40, 40], ...scale], placed = [];
  const cap = $('#caption').getBoundingClientRect(), box = cv.getBoundingClientRect();
  if ($('#caption').textContent) taken.push([cap.left - box.left, cap.top - box.top, cap.width, cap.height]);
  taken.push([0, H - 78, W, 78]);
  for (const n of nodes) {
    const [d, e, nn] = n.p || (n.p = polar(n.ll[0], n.ll[1])), [x, y] = XY(d, e, nn);
    if (x < -60 || y < -60 || x > W + 60 || y > H + 60) continue;
    const on = !!S.thread, w = on ? Math.max(1.4, Math.min(11, n.w || 2)) : 1;
    cx.strokeStyle = on ? COL.signal : 'rgba(255,74,38,.55)'; cx.lineWidth = w; cx.globalAlpha = n.faint ? .35 : 1;
    if (n.status && n.status !== 'known' && n.status !== 'measured') cx.setLineDash([6, 5]);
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
    cx.font = font(700, 14); cx.fillText(a, spot[0] + 6, spot[1] + 16); cx.font = font(500, 13); cx.fillStyle = '#4c5484'; cx.fillText(b, spot[0] + 6, spot[1] + 31);
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
  }
  for (const [, x, y, r] of placed) taken.push([x - r, y - r, 2 * r, 2 * r]);
  for (const [p, x, y] of named) { // quiet names, only where there is room
    if (nodes.some(n => n.label === p.n)) continue;
    cx.font = font(500, 13); const w = cx.measureText(p.n).width + 8, l = x - w / 2, t = y - 8; if (l < 6 || t < 6 || l + w > W - 6 || t + 16 > H - 6 || taken.some(q => l < q[0] + q[2] && l + w > q[0] && t < q[1] + q[3] && t + 16 > q[1])) continue;
    taken.push([l, t, w, 16]); cx.lineWidth = 3.5; cx.strokeStyle = COL.land; cx.strokeText(p.n, x, y); cx.fillStyle = COL.ink; cx.fillText(p.n, x, y);
  }
  cx.fillStyle = COL.ink; cx.beginPath(); cx.arc(CX, CY, 9, 0, 7); cx.fill(); cx.fillStyle = COL.home; cx.beginPath(); cx.arc(CX, CY, 6, 0, 7); cx.fill();
};

let raf = 0, last = 0;
const tick = now => {
  raf = 0; const dt = Math.min(50, now - last || 16); last = now; let go = false;
  if (Math.abs(S.tTo - S.t) > .0005) { S.t += Math.sign(S.tTo - S.t) * Math.min(Math.abs(S.tTo - S.t), dt / 2400); go = true; } else S.t = S.tTo;
  const a = Math.log(S.dmax), b = Math.log(S.dTo);
  if (Math.abs(b - a) > .002) { S.dmax = Math.exp(a + (b - a) * Math.min(1, dt / 160)); go = true; } else S.dmax = S.dTo;
  if (S.thread && !calm.matches) { dash += dt * .028; go = true; }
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
$('#warp').onclick = e => { const b = e.target.closest('button'); if (b) setWarp(+b.dataset.v); };
$('#reachctl').onclick = e => { const b = e.target.closest('button'); if (b) setReach(+b.dataset.d); };
const caption = () => {
  $('#caption').textContent = S.tTo === 0 ? 'This is how a map sees you.' : S.thread ? '' : 'This is how the world reaches you.';
};

/* ---------- live data ---------- */
const get = async (u, ms = 12000) => { const r = await fetch(u, { signal: AbortSignal.timeout(ms) }); if (!r.ok) throw Error(r.status); return r.json(); };
const CODE = /^[A-Z]\d{8}$/, safe = (v, re) => { if (!re.test(v)) throw Error('Unexpected reply'); return v; };
const real = v => { const n = Number(v); if (v === null || v === '' || !Number.isFinite(n)) throw Error('Unexpected reply'); return n; };
const link = u => /^https:\/\//i.test(u) ? esc(u) : '#'; // an outside service can never hand us a script disguised as a link
const clock = iso => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });
// Two censuses for one small area, live from Nomis. Returns null when the boundaries cannot be compared.
const census = async h => {
  if (!/England|Wales/.test(h.country)) return null;
  safe(h.lsoa, CODE);
  const lk = (await get(`https://services1.arcgis.com/ESMARspQHYMw9BZ9/arcgis/rest/services/LSOA11_LSOA21_LAD22_EW_LU_v2/FeatureServer/0/query?where=LSOA21CD%3D%27${h.lsoa}%27&outFields=LSOA11CD,LSOA21CD&returnGeometry=false&f=json`)).features.map(f => safe(f.attributes.LSOA11CD, CODE));
  if (!lk.length) return null;
  const back = (await get(`https://services1.arcgis.com/ESMARspQHYMw9BZ9/arcgis/rest/services/LSOA11_LSOA21_LAD22_EW_LU_v2/FeatureServer/0/query?where=LSOA11CD%20IN%20(${lk.map(c => `%27${c}%27`).join(',')})&outFields=LSOA21CD&returnGeometry=false&f=json`)).features;
  if (back.some(f => f.attributes.LSOA21CD !== h.lsoa)) return null; // a split: no fair comparison
  const N = 'https://www.nomisweb.co.uk/api/v01/dataset/', was = lk.join(',');
  const q = async (ds, geo, dim, cells, extra = '') => { const o = {}; for (const x of (await get(`${N}${ds}.data.json?geography=${geo}&measures=20100&${dim}=${cells}${extra}&select=geography_code,${dim},obs_value`)).obs) { const k = x[dim].value; o[k] = (o[k] || 0) + real(x.obs_value.value); } if (!Object.keys(o).length) throw Error('empty'); return o; };
  const R = '&rural_urban=0', a = [];
  for (const ask of [['NM_144_1', was, 'cell', '0', R], ['NM_2021_1', h.lsoa, 'c2021_restype_3', '0'], ['NM_537_1', was, 'c_tenhuk11', '0,1,8', R], ['NM_2072_1', h.lsoa, 'c2021_tenure_9', '0,1001,1004'], ['NM_548_1', was, 'cell', '0,1', R], ['NM_2063_1', h.lsoa, 'c2021_cars_5', '0,1'], ['NM_554_1', was, 'cell', '0,6', R], ['NM_2084_1', h.lsoa, 'c2021_hiqual_8', '0,6']]) { if (S.home !== h) return null; a.push(await q(...ask)); } // one at a time, as Nomis asks
  const [p1, p2, t1, t2, c1, c2, d1, d2] = a;
  const pc = (o, k) => 100 * o[k] / o[0];
  return { pop: [p1[0], p2[0]], rent: [pc(t1, 8), pc(t2, 1004)], own: [pc(t1, 1), pc(t2, 1001)], nocar: [pc(c1, 1), pc(c2, 1)], deg: [pc(d1, 6), pc(d2, 6)] };
};
// Council descriptions can name a neighbour or their house, so none of their words are ever shown. A record read live is described only by a
// phrase built here, and only if it mentions ten or more homes or a large kind of building. When in doubt it is left out.
const TENS = { ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50 };
const UNITS = new RegExp(String.raw`\b(\d{1,3}(?:,\d{3})+|\d{1,4}|${Object.keys(TENS).join('|')})(?: ?no\b\.?| ?x\b)?(?=[ -])(?:(?:studio|one|two|three|four)(?:[ -]bed(?:room)?)?, |[^.;,\d]|[1-5][ -]bed){0,45}?\b(?:dwellings|homes|apartments|flats|houses|(?:affordable|residential|housing|retirement) units)\b`, 'gi');
const SURE = [['student accommodation', /student accommodation/i], ['a care home', /\b(care home|extra[- ]care)\b/i], ['a data centre', /\bdata cent(re|er)\b/i], ['battery storage', /\bbattery (energy )?storage\b/i], ['a solar farm', /\bsolar farm\b/i], ['a wind farm', /\bwind farm\b/i], ['flood defences', /\bflood (alleviation|defences?|protection) (scheme|works)\b/i], ['a distribution centre', /\bdistribution (centre|unit|warehouse)\b/i], ['a mix of uses', /\bmixed[- ]use\b/i]];
const ONE = [['a hotel', 'hotel'], ['a school', 'school'], ['a nursery', 'nursery'], ['a hospital', 'hospital'], ['a supermarket', 'supermarket'], ['a warehouse', 'warehouse'], ['offices', 'office (?:block|building)'], ['a university', 'university'], ['a college', 'college'], ['a stadium', 'stadium'], ['a theatre', 'theatre'], ['a railway station', 'railway station'], ['a quarry', 'quarry']].map(([t, w]) => [t, new RegExp(String.raw`\b(?:an?|new)(?: [\w-]+){0,3} ${w}\b`, 'i')]);
const STREET = 'road|street|lane|close|avenue|drive|way|place|gardens?|terrace|crescent|court|hill|row|grove|square|mews|park|walk|rise|view|green|yard|villas?|cottages?|farm|lodge|house';
const ADDRESS = new RegExp(String.raw`\b\d+[a-z]?(?: ?(?:-|to|and|&) ?\d+[a-z]?)?,? +(?:[a-z’'-]+ ){1,3}(?:${STREET})\b|\b(?:school|station|hospital|nursery|hotel|theatre|university|college|quarry|warehouse) (?:${STREET})\b|\b[a-z]{1,2}\d[a-z\d]? ?\d[a-z]{2}\b|\b\w+(?:/\w+)+\b`, 'gi');
const HOUSEHOLD = /\b(mr|mrs|ms|miss|dr|rev|reverend|cllr|councillor|lady|sir|applicant|owner|family|annexe?|granny|carer|caretaker|disabled person|dwelling|dwelling\s?house|bungalow|cottage|house|flat|loft|dormer|conservatory|garage|outbuilding|caravan|mobile home|fence|hmo|lawful development)\b/i;
const gist = x => {
  if (!/Full|Outline/.test(x.app_type) || /\/HSE|\/HH/i.test(x.uid)) return null;
  const d = String(x.description).slice(0, 2000).replace(/\s+/g, ' ').replace(ADDRESS, ' '); if (/(screening|scoping) opinion/i.test(d) || /^ ?(the )?(replace|install|repair|remov|retention|display)/i.test(d)) return null;
  const homes = [...d.matchAll(UNITS)].map(m => [TENS[m[1].toLowerCase()] || Number(m[1].replace(/,/g, '')), m.index]).filter(([n, at]) => n >= 10 && !HOUSEHOLD.test(d.slice(0, at))).sort((a, b) => b[0] - a[0])[0];
  if (homes) return `Plans that mention ${num(homes[0])} homes`;
  const kind = !HOUSEHOLD.test(d) && [...SURE, ...ONE].find(([, re]) => re.test(d)); return kind ? 'Plans that mention ' + kind[0] : null;
};
const PLANIT = /^https:\/\/www\.planit\.org\.uk\/planapplic\/[^\s"'<>]+$/;
const place4 = x => [x.location?.coordinates?.[1], x.location?.coordinates?.[0]].map(Number);
const big = a => [...a].sort((x, y) => (y.size === 'Large') - (x.size === 'Large')); // larger first, newest first within each
const isNews = i => i.news && Date.now() - new Date(i.voted) < 60 * 864e5; // a decision stops being news after two months
const unread = i => i.read && Date.now() - new Date(i.read) > 60 * 864e5 ? 'when the register was last read, in ' + new Date(i.read).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : 'yet';
// Planning records are fetched only when someone opens that question: the register behind them is small and free. Answers last until the page is reloaded.
const asked = new Map(), recent = d => Date.now() - new Date(d) < 548 * 864e5;
const planning = async h => {
  const mine = h.postcode, set = v => { if (S.home === h) { S.live.near = v && { ...v, items: v.items.filter(i => dist(...i.ll) <= 1.55) }; render(true); } }, saved = PV.nearby?.[mine];
  if (saved) return set({ ...saved, items: saved.items.filter(i => recent(i.record ? i.voted : i.date)), saved: 1 });
  if (!asked.has(mine)) asked.set(mine, (async () => {
    const r = await get('https://www.planit.org.uk/api/applics/json?' + new URLSearchParams({ lat: h.lat.toFixed(3), lng: h.lon.toFixed(3), krad: 1.5, start_date: new Date(Date.now() - 548 * 864e5).toISOString().slice(0, 10), app_size: 'Medium,Large', pg_sz: 100, sort: '-start_date', select: 'uid,area_name,start_date,description,app_state,app_size,app_type,location,link,last_scraped' }), 30000);
    const own = (o, k) => o && Object.hasOwn(o, k) ? o[k] : undefined;
    const items = r.records.filter(x => x && PLANIT.test(x.link) && place4(x).every(Number.isFinite) && Number.isFinite(Date.parse(x.start_date)) && !PV.decisions?.some(i => i.app === x.link)).map(x => { const ours = own(PV.plain, x.link); return { h: ours?.[0] || gist(x), t: ours?.[1], date: x.start_date, size: x.app_size, state: String(x.app_state).slice(0, 40), open: x.app_state === 'Undecided', read: x.last_scraped, ll: place4(x), link: x.link }; });
    return { at: new Date().toISOString(), stale: own(PV.nearby?.stale, h.districtName), items: items.filter(i => i.h).concat(PV.decisions || []).sort((a, b) => (b.news || 0) - (a.news || 0)) };
  })());
  try { set(await asked.get(mine)); } catch { asked.delete(mine); set(null); }
};
const loadLive = async () => {
  const h = S.home, mine = h.postcode, set = (k, v) => { if (S.home.postcode === mine) { S.live[k] = v; render(true); } };
  const tryGet = async (k, f) => { try { set(k, await f()); } catch { set(k, null); } };
  const jobs = [
    tryGet('grid', async () => { // last complete half hour for Great Britain
      const a = await get('https://data.elexon.co.uk/bmrs/api/v1/generation/outturn/summary'), x = a.at(-1), m = Object.fromEntries(x.data.map(d => [d.fuelType, d.generation]));
      return { at: x.startTime, m };
    }),
    tryGet('mix', async () => { if (h.country === 'Northern Ireland') return null; const d = (await get('https://api.carbonintensity.org.uk/regional/postcode/' + h.outcode)).data[0]; d.data[0].intensity.forecast = real(d.data[0].intensity.forecast); const all = (await get('https://api.carbonintensity.org.uk/regional')).data[0].regions.filter(r => r.regionid <= 14).map(r => ({ n: r.shortname, v: real(r.intensity.forecast) })).sort((x, y) => x.v - y.v);
      return { region: d.shortname, ...d.data[0], all, rank: all.findIndex(r => r.n === d.shortname) + 1, far: Math.abs(all.at(-1).v - d.data[0].intensity.forecast) > Math.abs(all[0].v - d.data[0].intensity.forecast) ? all.at(-1) : all[0] }; }),
    tryGet('cold', async () => { // how much heating the last year called for: degrees below 15.5, added up day by day
      const d = (await get(`https://archive-api.open-meteo.com/v1/archive?latitude=${h.lat.toFixed(2)}&longitude=${h.lon.toFixed(2)}&start_date=2025-12-01&end_date=2026-11-30&daily=temperature_2m_mean`)).daily.temperature_2m_mean;
      return d.reduce((a, t) => a + Math.max(0, 15.5 - real(t ?? 15.5)), 0); }),
    tryGet('nb', () => census(h)),
    tryGet('wx', async () => (await get(`https://api.open-meteo.com/v1/forecast?latitude=${h.lat.toFixed(2)}&longitude=${h.lon.toFixed(2)}&current=temperature_2m,wind_speed_10m`)).current),
    tryGet('mp', async () => { // “app” gives us our own cached copies. Some still lack the header browsers need, so a failure is asked once more for a fresh one
      const ask = u => get(u).catch(() => get(u.replace('app=perspective', 'app=perspective' + Date.now())));
      const q = await ask('https://members-api.parliament.uk/api/Location/Constituency/Search?app=perspective&take=20&searchText=' + encodeURIComponent(h.constituency));
      const c = q.items.map(i => i.value).find(v => v.name.toLowerCase() === h.constituency.toLowerCase()) || q.items[0].value;
      const el = (await ask(`https://members-api.parliament.uk/api/Location/Constituency/${Number(c.id)}/ElectionResults?app=perspective`)).value.filter(e => !e.isNotional).sort((a, b) => b.electionDate.localeCompare(a.electionDate))[0];
      const m = c.currentRepresentation?.member?.value;
      return { name: m?.nameDisplayAs, party: m?.latestParty?.name, majority: real(el.majority), electorate: real(el.electorate), turnout: real(el.turnout), date: el.electionDate.slice(0, 10), title: el.electionTitle };
    }),
  ];
  if (PV.nearby?.[mine] || asked.has(mine)) jobs.push(planning(h));
  if (h.region === 'London') jobs.push(tryGet('stops', async () => {
    const s = (await get(`https://api.tfl.gov.uk/StopPoint?lat=${h.lat.toFixed(3)}&lon=${h.lon.toFixed(3)}&stopTypes=NaptanPublicBusCoachTram,NaptanMetroStation,NaptanRailStation&radius=700`)).stopPoints;
    const near = s.filter(p => p.lines.length).map(p => ({ ...p, km: dist(p.lat, p.lon) })).sort((a, b) => a.km - b.km);
    const first = near.find(p => p.modes.includes('bus')); let next = [];
    if (first) next = (await get(`https://api.tfl.gov.uk/StopPoint/${encodeURIComponent(first.naptanId)}/Arrivals`)).sort((a, b) => a.timeToStation - b.timeToStation).slice(0, 3).map(a => ({ line: a.lineName, to: a.destinationName, min: Math.round(real(a.timeToStation) / 60) }));
    return { near, first, next };
  }));
  await Promise.allSettled(jobs);
};

/* ---------- helpers for panels ---------- */
const tag = k => ({ measured: '<span class="tag">Measured</span>', modelled: '<span class="tag e">Modelled</span>', estimate: '<span class="tag e">Estimate</span>', national: '<span class="tag n">National figure, not yours</span>' }[k]);
const bars = (rows, f) => { const m = Math.max(...rows.map(r => r.v), 1e-9); return '<div class="bars">' + rows.map(r => `<div class="bar${r.hot ? ' hot' : ''}"><span>${esc(r.l)}</span><span>${esc(f(r.v))}</span><u data-w="${(100 * r.v / m).toFixed(1)}"></u></div>`).join('') + '</div>'; };
const sources = (how, list) => `<details><summary>How we know, and what we don't</summary><p class="note">${how}</p><p class="note"><b>Measured</b> was counted or recorded. <b>Modelled</b> was worked out by an official body. <b>Estimate</b> is our own sum.</p><ul>${list.map(([t, u]) => `<li><a href="${link(u)}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join('')}</ul></details>`;
const council = () => Object.hasOwn(PV.councils, S.home?.district) ? PV.councils[S.home.district] : undefined;
const PLAIN = { 'Housing (excl. housing benefit payments)': 'Housing', 'Housing (non-council-housing account)': 'Housing', 'Debt financing': 'Repaying loans', 'Debt & other financing': 'Repaying loans', 'Central administration': 'Running the council', 'Central services': 'Running the council', 'Debt & capital': 'Repaying loans and building things', 'GLA (police, fire, TfL, Mayor)': 'the Mayor of London, for police, fire and transport', 'Planning & economy': 'Planning and local business', 'Highways & transport': 'Roads and transport' };
const FUEL = { wind: ['WIND'], gas: ['CCGT', 'OCGT'], nuclear: ['NUCLEAR'], biomass: ['BIOMASS'], hydro: ['NPSHYD', 'PS'] };
const gridNow = () => {
  const g = S.live.grid; if (!g) return null; const m = g.m, pos = k => Math.max(0, m[k] || 0);
  const gen = Object.fromEntries(Object.entries(FUEL).map(([f, ks]) => [f, ks.reduce((s, k) => s + pos(k), 0)]));
  const imp = Object.keys(m).filter(k => k.startsWith('INT')).reduce((s, k) => s + pos(k), 0), other = pos('OTHER') + pos('OIL') + pos('COAL');
  const total = Object.values(gen).reduce((a, b) => a + b, 0) + imp + other, all = { ...gen, imports: imp, other };
  const top = Object.entries(all).sort((a, b) => b[1] - a[1]); return { at: g.at, total, all, top, pct: k => 100 * all[k] / total };
};
const NAMES = { wind: 'Wind', gas: 'Gas', nuclear: 'Nuclear', biomass: 'Biomass', hydro: 'Hydro', imports: 'Cables from Europe', other: 'Other' };
const PARL = [51.4995, -0.1248], past = d => Date.now() >= new Date(d); // past('2027-01-01') turns wording over once a date has gone

/* ---------- tax, from published 2026-27 rules (England, Wales, NI; Scotland differs on income tax) ---------- */
const SPEND = { 'Pensions, benefits and care': 407.3, 'Health': 257.5, 'Interest on the national debt': 130.3, 'Education': 125.7, 'Transport and the economy': 94, 'Defence': 65.4, 'Police, courts and prisons': 55.7, 'Running government': 35.2, 'Housing and community': 22.5, 'Environment': 19.2, 'Culture and sport': 15.1 };
const SPENT = 1227.6;
const SCOT = [[3967, .19], [16956, .2], [31092, .21], [62430, .42], [125140, .45], [Infinity, .48]], RUK = [[37700, .2], [125140, .4], [Infinity, .45]];
const tax = g => {
  const pa = g <= 100000 ? 12570 : Math.max(0, 12570 - (g - 100000) / 2); let t = Math.max(0, g - pa), it;
  it = 0; let lo = 0; // bands are slices of taxable income, which is why the top one does not move when the allowance is withdrawn
  for (const [hi, r] of S.home?.country === 'Scotland' ? SCOT : RUK) { if (t > lo) it += r * (Math.min(t, hi) - lo); lo = hi; }
  const ni = .08 * Math.max(0, Math.min(g, 50284) - 12584) + .02 * Math.max(0, g - 50284); return { it, ni, all: it + ni };
};

const COLD = [['Land’s End', 1171], ['central London', 1512], ['central Glasgow', 2116]]; // same sum, same twelve months
const coldLine = () => { const v = S.live.cold; if (!v) return '<p>Where you live changes how much it matters, because colder places need more heating.</p>';
  const [n, o] = COLD.reduce((a, b) => Math.abs(b[1] - v) > Math.abs(a[1] - v) ? b : a), d = Math.round(100 * (v / o - 1));
  return `<p>From December 2025 to November 2026, your postcode was cold enough to need about <b>${Math.abs(d)}% ${d > 0 ? 'more' : 'less'} heating</b> than ${n}. The same home on the same tariff would cost ${d > 0 ? 'more' : 'less'} to keep warm where you are. ${tag('estimate')}</p>`; };

// Wales and Scotland publish council budgets on their own terms, so their page is worded separately.
const councilAbroad = c => {
  const W = c.nation === 'W', L = Object.keys(c.bands), b = c.bands[S.ans.band] ? S.ans.band : 'D', k = c.bands[b] / c.bandD_total, top = [...c.services].sort((x, y) => y.v - x.v), p = Math.round(100 * top[0].v / c.own), gov = W ? 'the Welsh Government' : 'the Scottish Government';
  return `<div class="ask"><label>Your council tax band</label><div class="chips" data-chips="band">${L.map(x => `<button type="button" data-band="${x}" aria-pressed="${x === b}">${x}</button>`).join('')}</div><output>${gbp(c.bands[b])}</output> a year <small>before any discount${W ? ', using the average for the county' : ', not counting water and sewerage, which come on the same bill'}</small></div>
    <p class="lead">The biggest share of what ${esc(c.name)} council spends, about <b>${p}p in every pound</b>, goes on ${esc(top[0].s.toLowerCase())}.</p>
    ${bars(top.filter(s => s.v * k >= 1).map((s, i) => ({ l: PLAIN[s.s] || s.s, v: s.v * k, hot: !i })), x => gbp(x))}
    <p class="note">Pounds a year from a Band ${b} bill, shared out by the council’s 2026-27 budget. ${tag('estimate')}</p>
    ${Object.entries(c.parts).map(([n, v]) => `<p>Another <b>${gbp(v * k)}</b> is collected for others: ${esc(n)}.</p>`).join('')}
    <h2>Where the rest comes from</h2><p class="big">${Math.round(c.share)}%</p><p>is how much of ${esc(c.name)}’s general funding comes from council tax. The middle council in ${W ? 'Wales' : 'Scotland'} gets ${Math.round(c.mid)}%. The rest comes from ${gov} and business rates, so a budget vote in ${W ? 'Cardiff Bay' : 'Holyrood'} reaches your street too.</p>
    ${sources(`${W ? 'Wales has nine bands, based on what homes were worth in 2003. Only the Band D average is published, so we worked out the other bands from the legal ratios. Spending is counted before grants for particular services are taken off.' : 'Scotland has eight bands, based on what homes were worth in 1991, and its higher bands pay more than in England. Spending is counted after grants and income for particular services are taken off. Police and fire are paid for nationally.'} England, Wales and Scotland each count this differently, so these figures should not be compared across borders.`, W ? [['Welsh Government: council tax levels 2026-27', 'https://www.gov.wales/council-tax-levels-april-2026-march-2027-html'], ['StatsWales', 'https://stats.gov.wales/']] : [['Scottish Government: local government finance', 'https://www.gov.scot/collections/local-government-finance-statistics/']])}`; };

/* ---------- threads: each is one question, its places on the map, and its story ---------- */
const THREADS = [
{ id: 'power', dir: 'in', q: 'What is lighting my kitchen right now?', reach: 1100,
  tease: () => { const g = gridNow(); const m = S.live.mix; return m ? `${m.intensity.forecast} g of CO₂ a unit where you are, ${m.far.v} g in ${m.far.n}` : g ? `${NAMES[g.top[0][0]]} is doing the most work at the moment` : S.live.grid === null ? 'The live feed is not answering' : 'Asking the grid…'; },
  can: () => S.home.country !== 'Northern Ireland' || 'Northern Ireland runs on a separate all-island grid, which this prototype does not read yet.',
  nodes: () => { const g = gridNow(); return PV.energy.map(n => ({ ll: [n.lat, n.lon], label: n.label, status: n.status, w: n.capacity_mw ? 1.5 + n.capacity_mw / 500 : 2, sub: n.sub, pri: n.capacity_mw || 1e5 })).sort((a, b) => b.pri - a.pri); },
  html: () => {
    const g = gridNow(), mx = S.live.mix; if (!g) return '<p class="lead">The live grid feed is not answering right now. Try again in a minute.</p>';
    const [f, v] = g.top[0];
    return `<p class="lead"><b>${NAMES[f]}</b> is supplying ${Math.round(100 * v / g.total)}% of Great Britain’s metered electricity. Your kitchen light draws from that shared pool, the same one that runs electric trains and cools the hospitals.</p>
    ${bars(g.top.filter(r => r[1] > 0).map(([k, x], i) => ({ l: NAMES[k], v: 100 * x / g.total, hot: !i })), x => Math.round(x) + '%')}
    <p class="note">Great Britain, half hour from ${clock(g.at)}. ${tag('measured')}</p>
    ${mx ? `<h2>Closer to home</h2><p>Britain’s power does not have the same footprint everywhere. This half hour, a unit used in ${esc(mx.region)} is estimated to cause <b>${mx.intensity.forecast} g</b> of CO₂. In ${esc(mx.far.n)} it is <b>${mx.far.v} g</b>. ${tag('modelled')}</p>${bars([...new Map([mx.all[0], { n: mx.region, v: mx.intensity.forecast, me: 1 }, mx.all.at(-1)].map(r => [r.n, r])).values()].map(r => ({ l: r.n + (r.n === mx.region ? ' (you)' : ''), v: r.v, hot: r.n === mx.region })), x => x + ' g')}` : ''}
    <h2>What you add</h2><p>The grid has to match supply to demand every second. Whatever you switch on is met within moments by a power station, a battery or a cable somewhere on this map turning up.</p>
    ${sources('No one can trace a single electron. Power is pooled, so a wind farm feeds the same grid as you and does not “power your home”. Generation counts large metered stations and leaves out most rooftop solar.', [['Elexon: generation by fuel type', 'https://bmrs.elexon.co.uk/generation-by-fuel-type'], ['NESO Carbon Intensity API', 'https://carbonintensity.org.uk/'], ['Power station sizes: DESNZ renewable energy planning database', 'https://www.gov.uk/government/publications/renewable-energy-planning-database-monthly-extract'], ['Power station sizes: Wikidata', 'https://www.wikidata.org/']])}`; } },

{ id: 'origins', dir: 'in', q: 'Where in the world do my clothes and food come from?', reach: 20000,
  tease: () => 'T-shirts, bananas, coffee and more',
  nodes: () => { const m = {}; for (const i of PV.supply.filter(s => S.ans.items.includes(s.item))) for (const o of i.origins.slice(0, 4)) { const k = o.c; (m[k] ||= { ll: o.ll, label: o.c, items: [], w: 0, status: o.dispatch ? 'inferred' : 'known' }).items.push(`${i.item} ${Math.round(o.w)}%`); m[k].w = Math.max(m[k].w, o.w / 6 + 1); }
    return Object.values(m).sort((a, b) => b.w - a.w).map(n => ({ ...n, sub: n.items.slice(0, 2).join(', ') })); },
  html: () => {
    const sel = PV.supply.filter(s => S.ans.items.includes(s.item)), places = new Set(sel.flatMap(s => s.origins.slice(0, 4).map(o => o.c)));
    const far = sel.flatMap(s => s.origins.slice(0, 1).map(o => ({ s, o, d: dist(...o.ll) }))).sort((a, b) => b.d - a.d)[0];
    return `<p class="lead">${sel.length ? `Pick what you wore and ate today. These ${sel.length} things connect you to <b>${places.size} countries</b>, the furthest main source being ${esc(far.o.c)}, ${way(far.d)} away.` : 'Pick what you wore and ate today.'}</p>
    <div class="chips" data-chips="items">${PV.supply.map(s => `<button type="button" data-item="${esc(s.item)}" aria-pressed="${S.ans.items.includes(s.item)}">${esc(s.item[0].toUpperCase() + s.item.slice(1))}</button>`).join('')}</div>
    ${sel.map(s => `<h2>${esc(s.item[0].toUpperCase() + s.item.slice(1))}</h2>${season(s)}${bars(s.origins.slice(0, 4).map((o, i) => ({ l: o.c + (o.dispatch ? ' (shipped from)' : ''), v: o.w, hot: !i })), x => x.toFixed(0) + '%')}`).join('')}
    <p class="note">Share of UK imports by weight, 12 months to October 2026. ${tag('national')}</p>
    <div class="act"><b>Make it yours</b>Turn the label over. “Made in” on clothing, or the country of origin on fruit and vegetables, replaces a national average with a fact about the thing in your hand. The oval mark on milk, meat and fish shows where it was processed, not where it was raised.</div>
    ${sources('These are odds, not origins. They say where Britain’s imports come from, so they are a good guess at yours and no more. Goods from the EU are recorded by the country they were shipped from, which is why Belgium can appear for shoes it did not make. Food grown in Britain is not counted here.', [['HMRC UK Trade Info', 'https://www.uktradeinfo.com/']])}`; } },

{ id: 'council', dir: 'out', q: 'What does my council tax actually do?', reach: 30,
  tease: () => { const c = council(); return c?.nation ? `Band D is ${gbp(c.bandD_total)} in ${c.name}` : c?.ct_share_pct ? `It covers ${Math.round(c.ct_share_pct)}% of what ${c.name} spends` : 'Where the bill goes'; },
  can: () => council() ? true : S.home.country === 'Northern Ireland' ? 'Northern Ireland has rates, not council tax. We have not added them yet.' : 'The national figures have no usable entry for this council.',
  nodes: () => S.home.region === 'London' ? [{ ll: [51.5079, 0.0163], label: 'City Hall', sub: 'Police, fire, transport', w: 3, out: 1, status: 'known' }] : [],
  html: () => {
    const c = council(); if (c.nation) return councilAbroad(c);
    const b = S.ans.band, k = c.bands[b] / c.bandD_total, sv = (c.services || []).filter(s => s.a * k >= 1);
    const cares = ['a', 'b'].map(m => Math.round(100 * (c.services || []).filter(s => /social care/i.test(s.s)).reduce((x, s) => x + s[m], 0) / c.authority_part_D)).sort((x, y) => x - y);
    return `<div class="ask"><label>Your council tax band</label><div class="chips" data-chips="band">${'ABCDEFGH'.split('').map(x => `<button type="button" data-band="${x}" aria-pressed="${x === b}">${x}</button>`).join('')}</div><output>${gbp(c.bands[b])}</output> a year <small>before any discount</small></div>
    ${sv.length ? `<p class="lead">Somewhere between <b>${cares[0]}p and ${cares[1]}p of every pound</b> that ${esc(c.name)}${c.two_tier ? ' and its county council keep' : ' keeps'} goes on social care for adults and children, depending on how you count government grants.</p>
    ${bars(sv.map((s, i) => ({ l: PLAIN[s.s] || s.s, v: s.a * k, hot: i < 2 && /social care/i.test(s.s) })), x => gbp(x))}
    <p class="note">Pounds a year from a Band ${b} bill, using the higher estimate for care. Budget for 2026-27. ${tag('estimate')}</p>` : '<p>The national figures have no usable spending entry for this council, so we can show the bill but not the split.</p>'}
    ${Object.entries(c.precepts_D || {}).map(([n, v]) => `<p>Another <b>${gbp(v * k)}</b> is collected for others: ${esc(PLAIN[n] || n)}.</p>`).join('')}
    ${c.ct_share_pct ? `<h2>How much comes from council tax</h2><p class="big">${Math.round(c.ct_share_pct)}%</p><p>is how much of ${esc(c.name)}’s spending comes from council tax. The middle English council raises ${Math.round(c.ct_share_england_median)}%. The rest is mostly government grants and business rates, so decisions in Westminster matter ${c.ct_share_pct < c.ct_share_england_median ? 'more' : 'less'} to this council’s budget than to most.</p>` : ''}
    ${sources(`Council tax is pooled with grants, so no pound is really labelled. We share it out by each service’s net budget after removing grants that can only be spent on that service. A second method, leaving those grants in, gives different answers: education moves the most${sv.find(s => s.s === 'Education') ? `, from ${gbp(sv.find(s => s.s === 'Education').a * k)} to ${gbp(sv.find(s => s.s === 'Education').b * k)}` : ''}. Treat the bars as proportions, not a receipt.`, [['MHCLG: council tax levels 2026-27', 'https://www.gov.uk/government/collections/council-tax-statistics'], ['MHCLG: local authority revenue budgets', 'https://www.gov.uk/government/collections/local-authority-revenue-expenditure-and-financing']])}`; } },

{ id: 'law', dir: 'both', q: 'Which law could change my life next?', reach: 30,
  tease: () => 'It depends on one thing: who owns your front door',
  nodes: () => [{ ll: PARL, label: 'Parliament', w: 5, status: 'known' }],
  html: () => {
    const t = S.ans.tenure, mp = S.live.mp, ew = /England|Wales/.test(S.home.country);
    const opts = { lease: 'I own a flat on a lease', private: 'I rent privately', social: 'I rent from a council or housing association', free: 'I own the freehold' };
    const ask = `<div class="ask"><label>Which is closest to you?</label><div class="chips" data-chips="tenure">${Object.entries(opts).map(([k, l]) => `<button type="button" data-tenure="${k}" aria-pressed="${t === k}">${l}</button>`).join('')}</div><small>This answer stays on this page.</small></div>`;
    const say = !t ? '<p class="lead">Parliament is working on dozens of bills. One answer from you is enough to find the one that matters most at your address.</p>' :
      !ew && t !== 'social' ? `<p class="lead">Housing law is made separately in ${esc(S.home.country)}. The bill we would show you stops at the border, which is why a UK product has to know where each law applies.</p>` :
      t === 'lease' ? `<p class="lead">A bill that was in the Commons in December 2026 would <b>cap most existing ground rents at £250 a year</b>, then cut them to almost nothing after 40 years.</p>
        <ul class="facts"><li>A law passed in 2024 already promises 990-year lease extensions and no “marriage value” in the price. Neither has started. This bill fixes flaws in that law so they can.</li><li>Losing your home over a breach of the lease would be abolished and replaced by a process with at least 28 days to put things right.</li><li>Half the homes in a block could choose to convert to commonhold, where today it takes all of them.</li></ul>
        <h2>Where it has got to</h2><p>Second reading was on 15 December 2026. ${past('2027-03-05') ? 'A committee was due to report by 4 March 2027, so check the bill’s own page for the latest.' : 'A committee is due to go through it line by line and report by <b>4 March 2027</b>.'} The government aims to start the ground rent cap about six months after the bill becomes law.</p>
        <div class="act"><b>What you can do${past('2027-03-05') ? '' : ' before then'}</b>Find your lease and check the ground rent clause.${past('2027-03-05') ? '' : ' Committee stage is when wording changes, so it is a good time to tell your MP how the bill would affect you.'}</div>` :
      t === 'private' ? S.home.country !== 'England' ? `<p class="lead">The rules on damp, mould and repairs for private renters in ${esc(S.home.country)} are set by the Senedd, not Westminster. The consultation we would show a renter in England stops at the border.</p>` : `<p class="lead">${past('2027-01-01') ? 'A consultation on a change for private renters closed on <b>31 December 2026</b>.' : 'You have until <b>31 December 2026</b> to comment on a change for private renters.'} Awaab’s Law sets deadlines for landlords to fix dangerous damp and mould. It is being extended to private renting in England, and the government ${past('2027-01-01') ? 'asked' : 'is asking'} how that should work.</p>
        <p>${past('2027-01-01') ? 'Its response will say what happens next.' : 'Anyone can answer, though most of the questions are aimed at landlords and agents.'}</p>
        <div class="act"><b>What you can do</b><a href="https://www.gov.uk/government/consultations/extending-awaabs-law-to-private-rented-tenancies-and-to-licences" target="_blank" rel="noopener">Read the consultation on GOV.UK</a>${past('2027-01-01') ? '.' : ' and answer it if you have something to say.'}</div>` :
      t === 'social' ? (S.home.country === 'England' ? '<p class="lead">A bill that began in the House of Lords would, as first written, make council tenants wait <b>10 years before they can use Right to Buy</b>. Today it is 3.</p><ul class="facts"><li>With some exceptions, you could only use Right to Buy once.</li><li>Housing associations would have to tell the council before they sell a home.</li><li>There would be new tenancy protections for victims of domestic abuse.</li></ul><p>' + (past('2027-01-08') ? 'It was not law on 18 December 2026. Its report stage in the Commons was due on 7 January 2027, so check the bill’s own page for the latest.' : 'It is not law yet. Its report stage in the Commons is due on 7 January 2027, when MPs can still change it.') + '</p>' : `<p class="lead">The Social Housing Bill now in Parliament applies to England only, so it would not change things for you in ${esc(S.home.country)}.</p>`) :
      `<p class="lead">The big housing bill in the Commons mostly concerns leases, so it may not touch you, <b>unless you pay an estate charge</b>.</p><p>If you own a house on a managed estate, the bill would remove a power that lets estate companies take drastic action over small unpaid charges. The government says up to 1.75 million homes are in this position.</p>`;
    return ask + say + (mp?.name ? `<h2>Who speaks for you</h2><p><b>${esc(mp.name)}</b> (${esc(mp.party)}) is the MP for ${esc(S.home.constituency)}. <a href="https://members.parliament.uk/members/Commons" target="_blank" rel="noopener">Find their contact details</a>.</p>` : '') +
    sources('The bill is not law and may change. For leaseholders, what it “would” do comes from the government’s own guide, so it describes intentions. For social tenants, it comes from the bill’s official explanatory notes. We have not read any amendments, and on 18 December 2026 the committee had a deadline but no sitting dates. Nothing here is legal advice.', [['Commonhold and Leasehold Reform Bill', 'https://bills.parliament.uk/bills/4331'], ['Social Housing Bill [HL]', 'https://bills.parliament.uk/bills/4126'], ['Government guide to the leasehold bill', 'https://www.gov.uk/government/publications/guide-to-the-commonhold-and-leasehold-reform-bill/guide-to-the-commonhold-and-leasehold-reform-bill']]); } },

{ id: 'gas', dir: 'in', q: 'How does news from abroad reach my heating?', reach: 8000,
  tease: () => 'Wholesale gas rose 170% in the year to November 2026. Household gas rose 17%',
  nodes: () => [{ ll: [60.5, 8.5], label: 'Norway', sub: '98% of piped gas imports', w: 9, status: 'known' }, { ll: [29.9, -93.9], label: 'United States', sub: '77% of shipped gas (Gulf coast shown)', w: 5, status: 'inferred' }],
  html: () => `<p class="lead">European wholesale gas cost <b>nearly three times as much</b> in November 2026 as a year earlier. The gas price households pay rose 17%.</p>
    <svg class="ch" id="gaschart" role="img" aria-label="Line chart: wholesale gas up 170 percent in the year to November 2026, household gas prices up 17 percent"></svg>
    <p class="note">Both lines start at 100 in November 2025. Wholesale price converted to pounds. ${tag('national')}</p>
    <h2>Why the gap?</h2><p>In the past, household prices have followed wholesale prices <b>many months later</b>, anywhere from about half a year to a year depending on the period you look at. If that happens again, more of 2026’s rise is still on its way. That is a pattern in past data, not a forecast.</p>
    <h2>What makes it yours</h2>${coldLine()}
    ${sources('We compared yearly changes in the two prices. The delay that fits best changes with the years you choose, so we give a range. The energy price cap also shapes when bills move. We could not verify what set off 2026’s rise, so we do not say. Import shares are by value for 2025, and Britain also produces its own gas. The heating comparison adds up how far each day’s average temperature fell below 15.5°C from December 2025 to November 2026. It ignores how well homes are insulated.', [['World Bank commodity prices', 'https://www.worldbank.org/en/research/commodity-markets'], ['ONS: CPI gas index', 'https://www.ons.gov.uk/economy/inflationandpriceindices/timeseries/d7du/mm23'], ['HMRC UK Trade Info', 'https://www.uktradeinfo.com/']])}`,
  after: () => lines($('#gaschart'), [{ s: PV.series.gasWorld, n: 'Wholesale', hot: 1 }, { s: PV.series.gasRetail, n: 'Household' }], '202511') },

{ id: 'nearby', dir: 'in', q: 'What might be built near me?', reach: 2,
  tease: () => { const n = S.live.near; return n ? n.stale && !n.items.length ? `Nothing new from the council since ${new Date(n.stale).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}` : n.items.length ? `${n.items.length} larger scheme${n.items.length > 1 ? 's' : ''} in the last 18 months` : 'Nothing large in the last 18 months' : n === null ? 'The planning feed is not answering' : 'Open this to ask the planning register'; },
  nodes: () => (S.live.near?.items || []).slice(0, 6).map((n, i) => ({ ll: n.ll, label: n.h, sub: way(dist(...n.ll)), w: i ? 2 : 4, status: 'known' })),
  html: () => { const n = S.live.near; if (!n) return `<p class="lead">${n === null ? 'The planning feed is not answering right now. It asks for about one request a minute, so try again shortly.' : 'Asking the planning register…'}</p>`;
    const open = big(n.items.filter(i => i.open)), news = n.items.filter(isNews), top = open[0] || n.items[0], day = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    const item = i => `<li><b>${esc(i.h)}</b><br>${i.t ? esc(i.t) + '<br>' : ''}<small>${way(dist(...i.ll))} away. Received ${day(i.date)}. ${i.open ? 'No decision shown ' + unread(i) : esc(i.state)}. <a href="${link(i.link)}" target="_blank" rel="noopener">${i.record ? 'Read the record' : 'See the application'}</a></small></li>`;
    return `${n.stale ? `<p class="lead">We have had nothing new from ${esc(S.home.districtName)} since <b>${day(n.stale)}</b>, so recent applications will be missing.</p>` : ''}${top ? `<p class="lead">${news[0] ? `<b>${esc(news[0].h)}</b>, ${way(dist(...news[0].ll))} from you. ${open.length ? `Another ${open.length} larger scheme${open.length > 1 ? 's' : ''} near you had no decision when the register was last read.` : ''}` : open.length ? `<b>${open.length} larger scheme${open.length > 1 ? 's' : ''}</b> within 1.5 km had no decision when the register was last read${n.saved ? ', in ' + new Date(n.at).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : ''}.` : 'Every larger scheme near you from the last 18 months has been decided.'}</p><ul class="facts">${[...news, ...open, ...n.items.filter(i => !i.open && !i.news)].slice(0, 6).map(item).join('')}</ul>
      ${open.length ? '<div class="act"><b>What you can do</b>Anyone can comment on an application, for or against, but usually only for a few weeks. Follow the link to the council’s own page to see if comments are still open.</div>' : ''}` : n.stale ? '' : '<p class="lead">No larger schemes were proposed within 1.5 km in the last 18 months.</p>'}
    ${sources(`These are larger schemes only, within 1.5 km, from the last 18 months${n.at ? ', as of ' + day(n.at) : ''}. We try to leave out house extensions and other small applications, so some larger ones may be missing too. Being proposed does not mean it will be built. ${n.saved ? 'The summaries are ours, shortened from the council’s description.' : 'We do not repeat the council’s own words, because they can name a neighbour. “Plans that mention” is a guess from keywords, so follow the link for what is really proposed.'} PlanIt can lag behind councils by days or weeks, so check the council’s own page.`, [['PlanIt, which gathers council planning registers', 'https://www.planit.org.uk/'], ...n.items.filter(i => i.src).flatMap(i => i.src)])}`; } },

{ id: 'hour', dir: 'out', q: 'How far can I get in an hour?', reach: 60,
  tease: () => { const n = S.live.stops?.next?.[0]; return n ? `The ${n.line} to ${n.to} is ${n.min < 1 ? 'due now' : n.min + ' min away'}` : 'Departures and journey times'; },
  can: () => S.home.region === 'London' || 'Live journeys only cover London so far.',
  nodes: () => [...(S.live.stops?.first ? [{ ll: [S.live.stops.first.lat, S.live.stops.first.lon], label: S.live.stops.first.commonName, w: 2, out: 1, status: 'known' }] : []), ...(isDemo() ? PV.reach.filter(r => r.m <= 60).sort((a, b) => dist(...b.ll) - dist(...a.ll)).map(r => ({ ll: r.ll, label: r.n, sub: `${r.m} min`, w: 1.6, out: 1, status: 'known' })) : [])],
  html: () => {
    const s = S.live.stops; if (!s) return '<p class="lead">The departures feed is not answering right now.</p>';
    const top = PV.reach.filter(r => r.m <= 60).sort((a, b) => a.m - b.m), far = [...top].sort((a, b) => dist(...b.ll) - dist(...a.ll))[0];
    return `${s.first ? `<p class="lead">Your nearest bus stop is about <b>${way(s.first.km)}</b> from the middle of your postcode.</p><ul class="facts">${s.next.map(n => `<li><b>${esc(n.line)}</b> to ${esc(n.to)}, ${n.min < 1 ? 'due now' : `in ${n.min} min`}</li>`).join('') || '<li>No buses due at the moment.</li>'}</ul><p class="note">${esc(s.first.commonName)}${s.first.stopLetter ? `, stop ${esc(s.first.stopLetter)}` : ''}, live from TfL. ${tag('measured')}</p>` : '<p class="lead">No stops within 700 m.</p>'}
    ${isDemo() ? `<h2>On a Monday at 8.30</h2><p>Of ${PV.reach.length} places we tried, <b>${top.length}</b> are within an hour by public transport. The furthest is ${esc(far.n)}, ${way(dist(...far.ll))} away.</p>${bars([...top.slice(0, 8)].map(r => ({ l: r.n, v: r.m })), x => x + ' min')}<p class="note">Planned for 21 December 2026, so a Christmas-week timetable. ${tag('modelled')}</p>` : ''}
    ${sources('Journey times come from TfL’s planner for a hand-picked list of destinations, so this is a sample and not a full map of everywhere you could reach.', [['TfL Unified API', 'https://api.tfl.gov.uk/']])}`; } },

{ id: 'trip3', dir: 'out', q: 'How far could I get in 3 hours?', reach: 1100, can: () => canTrip(), tease: () => tripTease(180)(), nodes: () => reachIn(180).nodes, html: () => tripPage(180, 720) },
{ id: 'trip12', dir: 'out', q: 'How far could I get in 12 hours?', reach: 20000, can: () => canTrip(), tease: () => tripTease(720)(), nodes: () => reachIn(720).nodes, html: () => tripPage(720, 180) },

{ id: 'neighbours', dir: 'in', q: 'How has my neighbourhood changed around me?', reach: 2,
  tease: () => S.live.nb ? `The ${num(S.live.nb.pop[1])} people nearest to you, ten years apart` : 'Your few streets, ten years apart',
  can: () => /England|Wales/.test(S.home.country) ? S.live.nb === null ? 'The census service is not answering, or this area’s boundary changed too much to compare fairly.' : true : `The census is run separately in ${S.home.country}. This prototype covers England and Wales.`,
  nodes: () => [],
  html: () => {
    const n = S.live.nb; if (!n) return '<p class="lead">Reading two censuses…</p>';
    const en = k => PV.place.rows.find(x => x.label.startsWith(k)).england, mv = ([a, b]) => Math.abs(b - a) < 1 ? `stayed at about ${b.toFixed(0)}%` : `${b > a ? 'rose' : 'fell'} from ${a.toFixed(0)}% to ${b.toFixed(0)}%`;
    const all = [['Private renting', n.rent, en('Private')], ['Home ownership', n.own, en('Owned')], ['Homes with no car', n.nocar, en('No car')], ['Adults with a degree', n.deg, en('Level 4')]], big = [...all].sort((a, b) => Math.abs(b[1][1] - b[1][0]) - Math.abs(a[1][1] - a[1][0]))[0], g = 100 * (n.pop[1] / n.pop[0] - 1);
    return `<p class="lead">The biggest change we found on your doorstep: <b>${big[0].toLowerCase()} ${mv(big[1])}</b> between 2011 and 2021.</p>
    ${bars([{ l: big[0] + ' here, 2011', v: big[1][0] }, { l: big[0] + ' here, 2021', v: big[1][1], hot: 1 }, { l: 'England, 2021', v: big[2] }], x => x.toFixed(0) + '%')}
    <p class="note">Census, for the ${num(n.pop[1])} people in your immediate area. ${tag('measured')}</p>
    <ul class="facts">${all.filter(a => a !== big).map(a => `<li>${a[0]} ${mv(a[1])}. Across England it is ${a[2].toFixed(0)}%.</li>`).join('')}<li>The population ${Math.abs(g) < 3 ? 'barely moved' : g > 0 ? `grew by ${g.toFixed(0)}%` : `shrank by ${(-g).toFixed(0)}%`}: ${num(n.pop[0])} to ${num(n.pop[1])}.</li></ul>
    ${isDemo() && PV.prices ? `<h2>What homes sell for</h2><p>The middle sale price went from <b>${gbp(PV.prices.a.m)}</b> in ${PV.prices.a.y} to <b>${gbp(PV.prices.b.m)}</b> in ${PV.prices.b.y}. The mix of homes sold changes from year to year, so this is not the change in any one home’s value. ${tag('measured')}</p>` : ''}
    ${sources('We check that the boundary of your small area (' + esc(S.home.lsoa) + ') can be compared between the two censuses, and show nothing if it cannot. The 2021 census was taken during the pandemic, which may have affected where people were living. The next census is due in 2031.', [['Nomis: Census 2011 and 2021', 'https://www.nomisweb.co.uk/'], ...(isDemo() ? [['HM Land Registry price paid data', 'https://www.gov.uk/government/statistical-data-sets/price-paid-data-downloads']] : [])])}`; } },

{ id: 'signal', dir: 'in', q: 'How does a message cross the ocean to me?', reach: 7000,
  tease: () => 'Through a beach in Cornwall',
  nodes: () => [['Docklands', 'Where networks meet', 51.5, -.015, 4], ['Bude, Cornwall', 'Cables come ashore', 50.83, -4.55, 5], ['New York', 'Where several cables begin', 40.71, -74.01, 3], ['Broadstairs', 'Cable to the continent', 51.36, 1.44, 2], ['Pevensey Bay', 'Cable to the continent', 50.82, .35, 2]].map(([label, sub, lat, lon, w]) => ({ ll: [lat, lon], label, sub, w, status: 'inferred' })),
  html: () => `<p class="lead">A message from New York almost never comes by satellite. It runs along the Atlantic seabed, often <b>comes ashore at a beach in Cornwall</b>, and may pass through a handful of buildings in London’s Docklands before it reaches you.</p>
    <ul class="facts"><li><b>Docklands</b> is ${way(dist(51.498842, -.014327))} from you. Hundreds of networks connect to one another in a few buildings there.</li><li><b>Bude</b> is ${way(dist(50.82811, -4.5444))} away. Cables including Apollo, Amitié and Grace Hopper land there.</li>${isDemo() ? '<li><b>Every home in your postcode</b> can get gigabit broadband. </li>' : ''}</ul>
    ${sources('We know where the cables land and where networks meet. We do not know the route any one message takes, so every line here is dashed. Lines run straight from you to each place and do not follow the cable.' + (isDemo() ? ' Broadband figures are Ofcom’s for July 2025.' : ''), [['TeleGeography’s map of submarine cables', 'https://www.submarinecablemap.com/'], ['PeeringDB, which lists where networks meet', 'https://www.peeringdb.com/'], ...(isDemo() ? [['Ofcom Connected Nations 2025', 'https://www.ofcom.org.uk/phones-and-broadband/coverage-and-speeds']] : [])])}` },

{ id: 'state', dir: 'out', q: 'What do I put in, and where does it go?', reach: 30,
  tease: () => 'Where each £1 of public money goes',
  nodes: () => [{ ll: [51.5050, -0.1276], label: 'The Treasury', sub: 'Your tax joins everyone’s', w: 7, out: 1, status: 'known' }],
  html: () => { const s = S.ans.salary, src = extra => sources('Taxes are not earmarked, so this shows proportions and not a route your money took.' + extra, [['GOV.UK: income tax rates', 'https://www.gov.uk/income-tax-rates'], ['HM Treasury: public spending statistics (PESA) 2026', 'https://www.gov.uk/government/collections/public-expenditure-statistical-analyses-pesa']]);
    if (s == null) return `<p class="lead">Out of every £1 the state spends, about <b>${Math.round(100 * 407.3 / SPENT)}p goes on pensions, benefits and care</b>, and ${Math.round(100 * 130.3 / SPENT)}p pays interest on past borrowing.</p>${bars(Object.entries(SPEND).map(([l, v], i) => ({ l, v: 100 * v / SPENT, hot: !i })), x => x.toFixed(0) + 'p')}<p class="note">UK public spending in 2025-26. ${tag('national')}</p><div class="ask"><label>See it in pounds</label><div class="chips"><button type="button" data-salary="35000">Try a salary</button></div><small>It stays on this page.</small></div>${src('')}`;
    const t = tax(s), day = t.all / 365;
    return `<div class="ask"><label for="salary">Yearly salary before tax</label><output id="salout">${gbp(s)}</output><input type="range" id="salary" min="10000" max="150000" step="1000" value="${s}"><small>An example, not a guess about you. It stays on this page.</small></div>
    <p class="lead">You would pay <b>${gbp(t.all)}</b> in income tax and National Insurance under 2026-27 rules, or ${gbp(day, 2)} a day.</p>
    ${bars(Object.entries(SPEND).map(([l, v]) => ({ l, v: t.all * v / SPENT, hot: l === Object.keys(SPEND)[0] })), x => gbp(x))}
    <p class="note">Shared out in proportion to public spending in 2025-26. ${tag('estimate')}</p>
    <h2>Read it the other way</h2><p>${t.all < 1 ? 'No income tax or National Insurance is due on this salary' : t.all < 14284 ? `It takes the income tax and National Insurance of about <b>${num(14284 / t.all, 1)} people like this</b> to fund one average person’s public services` : `That covers the public services of about <b>${num(t.all / 14284, 1)} average people</b>`}, at ${gbp(14284)} a head. That figure leaves out defence and debt interest, which cannot be tied to a place. The rest of the money comes from VAT, employers, companies and borrowing.</p>
    ${src(' It leaves out VAT, council tax, student loans, pension contributions and the National Insurance your employer pays. National Insurance is worked out on weekly limits times 52.' + (S.home.country === 'Scotland' ? ' Scottish income tax rates are used.' : ''))}`; } },

{ id: 'matter', dir: 'out', q: 'What difference does one person make?', reach: 12,
  tease: () => 'Your vote, and your regular coffee',
  nodes: () => [{ ll: PARL, label: 'Your vote', w: 3, out: 1, status: 'known' }],
  html: () => { const m = S.live.mp, y = S.ans.visits * S.ans.spend * 52, lo = 100 * y / 386000, hi = 100 * y / 100000, non = m && m.electorate - m.turnout;
    return `${m ? `<p class="lead">In ${esc(S.home.constituency)}, <b>${num(non)} people who could have voted did not</b>. The winner’s margin was ${num(m.majority)}.</p>
    ${bars([{ l: 'Registered but did not vote', v: non, hot: 1 }, { l: 'Winning margin', v: m.majority }], x => num(x))}<p class="note">${esc(m.title)}. ${tag('measured')}</p>` : '<p class="lead">The election feed is not answering right now.</p>'}
    <h2>At your local café</h2>
    <div class="ask"><label for="visits">Visits a week: <span id="vout">${S.ans.visits}</span></label><input type="range" id="visits" min="0" max="14" value="${S.ans.visits}"><label for="spend">Spend each time: <span id="sout">${gbp(S.ans.spend, 2)}</span></label><input type="range" id="spend" min="1" max="15" step="0.5" value="${S.ans.spend}"></div>
    <p>You bring in about <b>${gbp(y)} a year</b>. For a typical independent café, that is ${lo.toFixed(1)}% to ${hi.toFixed(1)}% of everything it takes${y > 0 ? `. Around <b>${num(Math.round(100000 / y))} to ${num(Math.round(386000 / y))} people</b> spending the same would make up everything it takes` : ''}. ${tag('estimate')}</p>
    ${sources('The café range uses two published averages for UK independents that disagree: about £100,000 a year at the low end (a figure from Sage we could not check) and £386,000 (£5.1bn of sales across 13,211 shops, as reported from a paid World Coffee Portal study). It is not based on any real café near you.', [['UK Parliament: election results', 'https://members.parliament.uk/constituencies'], ['World Coffee Portal: independents report 2026', 'https://www.worldcoffeeportal.com/industry-report/the-independents-report-uk-2026/']])}`; } },
];
// Where the calendar matters: compare this month's main source with the one six months away
const season = s => { const m = new Date().getMonth() + 1, o = (m + 5) % 12 + 1, a = s.months?.[m]?.[0], b = s.months?.[o]?.[0], mon = x => new Date(2026, x - 1).toLocaleDateString('en-GB', { month: 'long' }); return a && b && a[0] !== b[0] && Math.max(a[1], b[1]) >= 40 && s.item === 'tomato' ? `<p>It depends on the season. In ${mon(m)}, the biggest source is <b>${esc(a[0])}</b> (${a[1]}%). By ${mon(o)} it is <b>${esc(b[0])}</b> (${b[1]}%).</p>` : ''; };
const threadById = id => THREADS.find(t => t.id === id);
const isDemo = () => false;
const idleNodes = () => ['origins', 'power', 'hour'].flatMap(id => { const t = threadById(id); return t.can && t.can() !== true ? [] : t.nodes().slice(0, 9); }).map(n => ({ ...n, p: null, label: '' }));

/* ---------- line chart, indexed to 100 at a base month ---------- */
const lines = (svg, set, base) => {
  if (!svg) return; const w = svg.clientWidth, h = 190, ks = Object.keys(set[0].s).filter(k => k >= base && set.every(x => x.s[k])), v = set.map(x => ks.map(k => 100 * x.s[k] / x.s[base]));
  const top = Math.max(...v.flat()) * 1.06, X = i => 4 + i * (w - 96) / (ks.length - 1), Y = y => h - 24 - (y - 60) / (top - 60) * (h - 34), mon = k => new Date(+k.slice(0, 4), +k.slice(4) - 1).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
  svg.innerHTML = `<line x1="0" x2="${w - 92}" y1="${Y(100)}" y2="${Y(100)}" stroke="#d5d9e8"/><text x="0" y="${h - 4}">${mon(ks[0])}</text><text x="${w - 92}" y="${h - 4}" text-anchor="end">${mon(ks.at(-1))}</text>` +
    v.map((a, j) => `<polyline fill="none" stroke="${set[j].hot ? COL.signal : COL.sea}" stroke-width="3.5" stroke-linejoin="round" points="${a.map((y, i) => `${X(i)},${Y(y)}`)}"/><text x="${w - 84}" y="${Y(a.at(-1)) - 2}" font-weight="700">${set[j].n}</text><text x="${w - 84}" y="${Y(a.at(-1)) + 14}">+${Math.round(a.at(-1) - 100)}%</text>`).join('');
};

/* ---------- journeys: worked out here from published fast train times, direct flights and distance. Nothing is sent anywhere. ---------- */
const span = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`, five = m => Math.max(5, Math.round(m / 5) * 5);
const apart = (a, b) => { const p = Math.sin((b[0] - a[0]) * RAD / 2) ** 2 + Math.cos(a[0] * RAD) * Math.cos(b[0] * RAD) * Math.sin((b[1] - a[1]) * RAD / 2) ** 2; return 2 * EARTH * Math.asin(Math.sqrt(p)); };
const local = (km, slow) => five(12 + 1.3 * Math.min(km, 40) + Math.max(0, km - 40) * (slow ? 1.5 : 1)); // car or local transport, from straight-line distance
const ISLAND = { HS: 'SYY', ZE: 'LSI', KW: 'KOI' }, FERRY = /^(HS[6-9]|KA2[78]|PA20|PA4[1-9]|PA6\d|PA7\d|PH4[234]|TR2[1-5])$/, WIGHT = /^PO(3\d|4[01])$/;
const isle = h => /^(HS[1-5]|ZE[1-3]|KW1[5-7])$/.test(h.outcode) ? ISLAND[h.outcode.slice(0, 2)] : null;
// Straight lines cross water that roads do not, so some pairs are ruled out.
const reachable = (h, id) => {
  const own = isle(h); if (own) return id === own;
  const ni = ['Belfast', 'BFS', 'BHD', 'DUB'].includes(id); if ((h.country === 'Northern Ireland') !== ni || ['SYY', 'LSI', 'KOI'].includes(id)) return false;
  if (WIGHT.test(h.outcode)) return id === 'Southampton' || id === 'SOU';
  if (h.region === 'South West' && ['Cardiff', 'Swansea', 'CWL'].includes(id)) return false;
  if (h.country === 'Wales' && ['Exeter', 'Plymouth', 'EXT', 'NQY'].includes(id)) return false;
  return !(h.region === 'East of England' && id === 'Canterbury');
};
const ABROAD = ['Dublin', 'Lille', 'Brussels', 'Rotterdam', 'Amsterdam', 'Paris', 'Lyon', 'Marseille'];
const trips = h => { // the quickest way from home to every place in the saved list
  const T = PV.trips, at = [h.lat, h.lon], slow = h.country === 'Scotland', best = {}, done = new Set();
  const closest = o => Object.entries(o).filter(([id]) => !ABROAD.includes(id) && reachable(h, id)).sort((a, b) => apart(at, a[1]) - apart(at, b[1])).slice(0, slow ? 2 : 1).map(([id]) => id);
  const gates = Object.fromEntries(Object.entries(T.airports).map(([c, v]) => [c, [v[1], v[2]]])), near = [...closest(T.stations), ...closest(gates)]; // stations within 45 km and airports within 100 km, or the nearest there is
  const go = (id, ll) => { const km = apart(at, ll); return (km <= (gates[id] ? 100 : 45) || near.includes(id)) && reachable(h, id) ? local(km, slow) + (WIGHT.test(h.outcode) ? 45 : 0) : null; };
  for (const [id, ll] of Object.entries(T.stations)) { const m = ABROAD.includes(id) ? null : go(id, ll); if (m !== null) best[id] = { m, legs: [{ k: 'go', m, to: id, ll }] }; }
  for (;;) {
    const id = Object.keys(best).filter(k => !done.has(k)).sort((a, b) => best[a].m - best[b].m)[0]; if (!id) break; done.add(id);
    for (const [a, b, min, term, euro] of T.rail) {
      const to = a === id ? b : b === id && !euro ? a : null; if (!to || done.has(to)) continue;
      const legs = best[id].legs.map(l => ({ ...l })), first = legs.length === 1, from = id === 'London' && term || id, wait = euro ? 60 : first ? 10 : 20;
      if (first) { legs[0].to = from; if (!euro) legs[0].m += wait; else legs.push({ k: 'wait', m: 60, t: 'Passport control and boarding' }); }
      else legs.push({ k: 'wait', m: wait + (id === 'London' ? 25 : 0), t: id === 'London' ? `Cross to ${from}${euro ? ', passport control and boarding' : ''}` : `Change at ${id}` });
      legs.push({ k: 'rail', m: five(min), to, ll: T.stations[to] });
      const m = legs.reduce((t, l) => t + l.m, 0); if (!best[to] || m < best[to].m) best[to] = { m, legs };
    }
  }
  const all = Object.entries(best).map(([n, v]) => ({ n, ll: T.stations[n], ...v, train: 1 })).filter(v => v.legs.some(l => l.k === 'rail')), gate = { m: Infinity }, own = isle(h), hop = {};
  if (own) { // from Shetland, Orkney or Lewis, fly to a Scottish city first and change planes there
    const [name, la, lo, cities] = T.airports[own], m = go(own, [la, lo]);
    for (const [c, code] of [['Edinburgh', 'EDI'], ['Glasgow', 'GLA'], ['Inverness', 'INV'], ['Aberdeen', 'ABZ']]) if (cities.includes(c)) { const ll = gates[code], fly = five(35 + apart([la, lo], ll) / 14); hop[code] = { m: m + 120 + fly, legs: [{ k: 'go', m, to: name, ll: [la, lo] }, { k: 'wait', m: 120, t: 'Check-in, security and boarding' }, { k: 'fly', m: fly, to: T.airports[code][0], ll }] }; }
  }
  for (const [code, [name, la, lo, cities]] of Object.entries(T.airports)) {
    const ll = [la, lo], ways = [go(code, ll)].filter(m => m !== null).map(m => ({ m, legs: [{ k: 'go', m, to: name, ll }] }));
    for (const [st, b] of Object.entries(best)) if (apart(T.stations[st], ll) < 60 && b.legs.length > 1 && !ABROAD.includes(st)) { const m = local(apart(T.stations[st], ll)); ways.push({ m: b.m + m, legs: [...b.legs, { k: 'go', m, to: name, ll }] }); }
    if (code === 'DUB' && best.Belfast) ways.push({ m: best.Belfast.m + 125, legs: [{ ...best.Belfast.legs[0], m: best.Belfast.m + 15 }, { k: 'coach', m: 110, to: name, ll }] });
    if (hop[code]) ways.push(hop[code]);
    const w = ways.sort((a, b) => a.m - b.m)[0]; if (!w) continue; if (w.m < gate.m) Object.assign(gate, { m: w.m, name });
    for (const c of cities) {
      const to = T.cities[c], km = apart(ll, to), fly = five(35 + km / 14 + (to[1] < -30 ? 45 : 0)); // calibrated on published times; headwinds slow the trip west
      const legs = [...w.legs, { k: 'wait', m: 120, t: w.legs.some(l => l.k === 'fly') ? 'Change planes' : 'Check-in, security and boarding' }, { k: 'fly', m: fly, to: c, ll: to }, { k: 'go', m: 45, to: 'the city', out: 1 }];
      all.push({ n: c, ll: to, m: w.m + 165 + fly, legs });
    }
  }
  const one = {}; for (const t of all) if (!one[t.n] || t.m < one[t.n].m) one[t.n] = t;
  return { gate, list: Object.values(one).map(t => ({ ...t, km: apart(at, t.ll) })).sort((a, b) => b.km - a.km), rail: all.filter(t => t.train).map(t => ({ ...t, km: apart(at, t.ll) })).sort((a, b) => b.km - a.km) };
};
const bearing = (h, ll) => { const dl = (ll[1] - h.lon) * RAD, a = h.lat * RAD, b = ll[0] * RAD; return Math.atan2(Math.sin(dl) * Math.cos(b), Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(dl)) / RAD; };
const within = (h, max) => { // the furthest place in each direction, so the examples spread around the map
  const t = trips(h), got = [], far = max > 200, ny = far && t.list.some(x => x.n === 'New York' && x.m <= max);
  for (const x of t.list) if (x.m <= max && x.km > (far ? 700 : 40) && !(ny && x.n === 'Toronto') && got.length < 6 && got.every(g => Math.abs((bearing(h, x.ll) - bearing(h, g.ll) + 540) % 360 - 180) > (far ? 36 : 24))) got.push(x);
  const rail = t.rail.find(x => x.m <= max); return { got, gate: t.gate, quick: [...t.list].filter(x => x.km > 40).sort((a, b) => a.m - b.m)[0], rail, extra: rail && !got.some(g => g.n === rail.n) ? rail : null };
};
const memo = new WeakMap(), reachIn = max => { let m = memo.get(S.home); if (!m) memo.set(S.home, m = {}); return m[max] ||= (w => {
  const picks = w.got.length || w.extra ? [...w.got, ...(w.extra ? [w.extra] : [])] : w.quick ? [w.quick] : [], stops = new Map();
  const arc = (a, b) => { // points along the shortest route between two places
    const v = ([la, lo]) => [Math.cos(la * RAD) * Math.cos(lo * RAD), Math.cos(la * RAD) * Math.sin(lo * RAD), Math.sin(la * RAD)], p = v(a), q = v(b), g = apart(a, b) / EARTH || 1e-9;
    return Array.from({ length: 121 }, (_, i) => { const f = (i / 120) ** 3, // most points near the start, where the map is stretched most
      x = p.map((c, j) => (Math.sin((1 - f) * g) * c + Math.sin(f * g) * q[j]) / Math.sin(g)); return [Math.atan2(x[2], Math.hypot(x[0], x[1])) / RAD, Math.atan2(x[1], x[0]) / RAD]; });
  };
  const nodes = picks.map(t => { let at = [S.home.lat, S.home.lon]; const path = []; for (const l of t.legs) if (l.ll) { path.push({ fly: l.k === 'fly', p: arc(at, l.ll).map(q => polar(...q)) }); at = l.ll; if (l.ll !== t.ll && l.ll !== t.legs.at(-1).ll) stops.set(l.ll === PV.trips.stations.London ? 'London stations' : l.to, l.ll); } return { ll: t.ll, label: t.n, sub: span(t.m), w: t.train ? 3 : 2, out: 1, status: 'known', path }; });
  return { ...w, picks, nodes: [...nodes, ...[...stops].filter(([, ll]) => !picks.some(t => apart(t.ll, ll) < 15)).map(([n, ll]) => ({ ll, label: n, sub: 'on the way', stop: 1 }))] };
})(within(S.home, max)); };
const LEG = { go: 'Local travel', coach: 'Coach', rail: 'Train', fly: 'Flight', wait: 'Waiting and changing' };
const tripCard = t => `<li><h3>${esc(t.n)}</h3><span class="total">${span(t.m)}</span><small>${num(Math.round(t.km / 5) * 5)} km away</small><div class="strip" aria-hidden="true">${t.legs.map(l => `<i class="leg-${l.k}" data-g="${l.m}"></i>`).join('')}</div><ol>${t.legs.map(l => `<li>${l.k === 'wait' ? esc(l.t) : l.out ? 'Out of the airport and into the city' : l.k === 'go' ? 'Get to ' + esc(l.to) : `${LEG[l.k]} to ${esc(l.to)}`} <b>${span(l.m)}</b></li>`).join('')}</ol></li>`;
const tripPage = (max, other) => {
  const r = reachIn(max), top = r.picks[0], h = max / 60, o = reachIn(other).picks[0], flew = r.got.some(t => !t.train), km = t => num(Math.round(t.km / 5) * 5);
  if (!top) return `<p class="lead">None of the places we checked are within ${h} hours of you.</p>`;
  const none = !r.got.length && !r.extra;
  const wait = top.legs.filter(l => l.k === 'wait').reduce((a, l) => a + l.m, 0);
  return `<p class="lead">${none ? `Nowhere on our list is within ${h} hours of you by train or plane. The quickest to reach is <b>${esc(top.n)}</b>, in about ${span(top.m)}.` : `You could be in <b>${esc(top.n)}</b>, ${km(top)} km away.`}</p>
    ${none ? '' : max < 240 ? flew ? '' : `<p>Every example here is by train. Reaching ${esc(r.gate.name)}, waiting for a flight and getting out at the other end takes about ${span(r.gate.m + 165)} before you count any time in the air.</p>` : o && top.km > o.km ? `<p>That is four times as long as three hours, but <b>${num(Math.round(top.km / o.km))} times</b> as far. ${wait >= 60 ? `About ${span(wait).replace(/ h\b/, wait < 120 ? ' hour' : ' hours')} of it is spent waiting.` : ''}</p>` : ''}
    <div class="key">${['go', 'wait', 'rail', 'fly'].filter(k => r.picks.some(t => t.legs.some(l => l.k === k))).map(k => `<span><i class="leg-${k}"></i>${LEG[k]}</span>`).join('')}</div>
    <ul class="trips">${(none ? [top] : r.got).map(tripCard).join('')}</ul>
    ${r.extra ? `<h2>The furthest by train alone</h2><ul class="trips">${tripCard(r.extra)}</ul>` : ''}
    <p class="note">Examples, not travel advice. These assume you catch a fast train and a flight leaves when you need it. ${tag('estimate')}</p>
    ${sources(`We picked the furthest place in each direction from a list of ${Object.keys({ ...PV.trips.stations, ...PV.trips.cities }).length} towns and cities. Train times are the fastest shown on each route in December 2026, so most trains are slower. Flights are ones that run all year without a stop, according to each airport’s Wikipedia article. We work out time in the air from distance, which lands within about 20 minutes of the published times we compared. Local travel is a guess from straight-line distance and does not know your roads, buses or ferries. We allow 2 hours at the airport, though Heathrow suggests 3 for long flights, and 1 hour for Eurostar, where the advice ranges from 60 to 90 minutes. On the map, solid lines are by land and dashed lines are flights. All are drawn straight.`, [['Trainline: fastest times by route', 'https://www.thetrainline.com/train-times'], ['Seat 61: Eurostar guide', 'https://www.seat61.com/eurostar.htm'], ['Heathrow: when to arrive', 'https://www.heathrow.com/heathrow-blog/top-tips-for-timing-your-airport-journey'], ['Wikipedia: Heathrow Airport, one of 26 airport articles used', 'https://en.wikipedia.org/wiki/Heathrow_Airport']])}`;
};
const canTrip = () => !FERRY.test(S.home.outcode) || 'Island ferries are not worked out yet.';
const tripTease = max => () => { const r = reachIn(max); if (!r.got.length && !r.extra) return r.quick ? `Not quite anywhere. ${r.quick.n} takes ${span(r.quick.m)}` : 'See what is in range'; const t = r.picks.slice(0, 3).map(t => t.n); return t.length ? t.join(', ').replace(/, ([^,]*)$/, ' or $1') : 'See what is in range'; };

/* ---------- what each topic leads to: a real link in the world, said in a sentence ---------- */
const NEXT = {
  power: () => { const g = gridNow(); return ['gas', g ? `Gas made ${Math.round(g.pct('gas'))}% of Britain’s electricity just now, and its price is set abroad.` : 'Gas makes part of Britain’s electricity, and its price is set abroad.']; },
  gas: () => ['origins', 'Most of the gas that comes by ship is American. Your breakfast has travelled too.'],
  origins: () => ['signal', 'Goods cross the ocean on ships. Messages cross it on the seabed.'],
  signal: () => ['power', 'The buildings that pass on your messages run on the same grid as your kitchen.'],
  council: () => ['nearby', 'The same council decides most of what gets built around you.'],
  nearby: () => ['neighbours', 'New homes change who lives nearby. This is how it has already changed.'],
  neighbours: () => { const n = S.live.nb; return ['law', n ? `About ${Math.round(n.rent[1])}% of homes around you are rented privately, and the rules for renting are changing.` : 'Rules for renting and leases are changing.']; },
  law: () => ['matter', 'Your MP gets a vote on these bills. This is how close the last election was here.'],
  matter: () => ['state', 'The MPs chosen that day also vote on the Budget.'],
  state: () => ['council', 'Some of that money comes back to your council as a grant.'],
  hour: () => ['trip3', 'An hour keeps you close to home. Three hours reaches other cities.'],
  trip3: () => ['trip12', 'Nine more hours and an airport open up much more of the map.'],
  trip12: () => ['origins', 'Plenty of what you eat and wear has come further than this.'],
};
const onward = id => { const n = NEXT[id]?.(); if (!n) return ''; let t = threadById(n[0]), s = n[1]; for (let i = 0; t.can && t.can() !== true && i < 4; i++) { const m = NEXT[t.id]?.(); t = threadById(m[0]); s = m[1]; } return t.id === id ? '' : `<div class="next"><h2>Where this leads</h2><p>${s}</p><button type="button" data-thread="${t.id}"><b>${t.q}</b><i aria-hidden="true">→</i></button></div>`; };

/* ---------- panel ---------- */
const home = () => {
  const h = S.home, g = gridNow(), c = council(), w = S.live.wx, mp = S.live.mp, bits = [];
  if (g && h.country !== 'Northern Ireland') bits.push(`${NAMES[g.top[0][0]]} is making <b>${Math.round(100 * g.top[0][1] / g.total)}%</b> of Great Britain’s electricity`);
  if (S.live.stops?.next?.[0]) { const n = S.live.stops.next[0]; bits.push(`the ${esc(n.line)} to ${esc(n.to)} is ${n.min < 1 ? 'pulling in' : `<b>${n.min} minute${n.min > 1 ? 's' : ''}</b> away`}`); }
  if (c?.ct_share_pct) bits.push(`council tax covers ${c.ct_share_pct < c.ct_share_england_median ? 'just ' : ''}<b>${Math.round(c.ct_share_pct)}%</b> of what ${esc(c.name)} spends`);
  else if (mp) bits.push(`<b>${num(mp.electorate - mp.turnout)}</b> of your neighbours in ${esc(h.constituency)} did not vote last time`);
  const row = t => `<li><button type="button" data-thread="${t.id}"><div><b>${t.q}</b><span>${esc(t.tease())}</span></div><i aria-hidden="true">${t.dir === 'in' ? '←' : t.dir === 'out' ? '→' : '↔'}</i></button></li>`;
  const can = t => !t.can || t.can() === true, yes = THREADS.filter(can), no = THREADS.filter(t => !can(t));
  const near = S.live.near?.items || [], news = near.filter(isNews), open = big(near.filter(i => i.open)), mx = S.live.mix, now = [];
  if (news[0]) now.push(['nearby', news[0].h, `${way(dist(...news[0].ll))} from you. ${news[0].when}`]);
  if (!news[0] && open[0]) now.push(['nearby', open[0].h ? `${open[0].h}, ${way(dist(...open[0].ll))} away` : `A larger scheme is proposed ${way(dist(...open[0].ll))} away`, `Proposed ${new Date(open[0].date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}. No decision shown ${unread(open[0])}`]);
  if (h.country === 'England' && new Date() < new Date('2027-01-01')) now.push(['law', 'A consultation on damp and mould for private renters', 'Open until 31 December']);
  if (mx) now.push(['power', mx.rank <= 4 ? `Electricity where you are is among the lowest-carbon in Britain right now` : mx.rank >= 11 ? `Electricity where you are is among the highest-carbon in Britain right now` : mx.far.v > mx.intensity.forecast ? `A unit of electricity in ${mx.far.n} causes ${num(mx.far.v / Math.max(1, mx.intensity.forecast), 1)} times as much CO₂ as one where you are` : `Electricity where you are is higher-carbon than in most of Britain right now`, `${mx.intensity.forecast} g of CO₂ a unit in ${mx.region}, ${mx.far.v} g in ${mx.far.n}`]);
  else if (bits[0]) now.push([c ? 'council' : 'matter', bits.at(-1).replace(/<\/?b>/g, '').replace(/^./, m => m.toUpperCase()), 'See why']);
  const st = PV.stories?.[h.postcode]?.find(s => !s.until || !past(s.until));
  return `<h1>See what reaches your front door, and what you send back.</h1>
    <p class="lead">Type a postcode to see which power stations, laws, shipping routes and council decisions touch it, and where your money and your vote go.</p>
    ${now.length ? `<ul class="now"><h2>${w ? `${esc(h.ward || h.districtName)}, ${Math.round(w.temperature_2m)}°C` : 'Around you now'}</h2>${now.map(([id, a, b]) => `<li><button type="button" data-thread="${id}"><b>${esc(a)}</b><small>${esc(b)}</small></button></li>`).join('')}</ul>` : '<p>Gathering what is happening around you…</p>'}
    ${['G2 1DU', 'HX7 7BY'].includes(h.postcode) && !past('2027-02-01') ? '<p class="note">We read four weeks of council and planning records for this area, up to 18 December 2026, and found no new decision.</p>' : ''}
    ${st ? `<section class="story"><h2>${esc(st.h)}</h2>${st.p.map(x => `<p>${esc(x)}</p>`).join('')}${sources(esc(st.how), st.src)}</section>` : ''}
    <p class="note">Every line on the map runs from ${esc(h.postcode)} in its true direction. Dashed lines are our best guess.</p>
    <ul class="threads"><h2>What the world brings to you</h2>${yes.filter(t => t.dir !== 'out').map(row).join('')}<h2>What you bring to the world</h2>${yes.filter(t => t.dir === 'out').map(row).join('')}</ul>${no.length ? `<p class="note missing"><b>Not ready for this postcode:</b> ${no.map(t => `${t.q} ${esc(t.can())}`).join(' ')}</p>` : ''}
    <h2>See it from somewhere else</h2><p>Type any UK postcode at the top, or try one of these.</p><div class="chips">${[...(isDemo() ? [] : []), ...EXAMPLES.filter(e => e[0] !== h.postcode)].map(([p, n]) => `<button type="button" data-pc="${p}">${n}</button>`).join('')}</div>`;
};
const render = keep => {
  const p = $('#panel'), sc = $('#side').scrollTop, open = keep && p.querySelector('details')?.open, act = document.activeElement?.id;
  if (!S.home) return;
  const t = S.thread && threadById(S.thread), ok = t && (t.can ? t.can() : true);
  p.innerHTML = t ? `<button type="button" class="back" data-back>← All connections</button><h1>${t.q}</h1>${ok === true ? t.html() + onward(t.id) : `<p class="lead">${esc(ok)}</p>`}` : home();
  p.querySelectorAll('[data-w]').forEach(u => u.style.setProperty('--w', u.dataset.w + '%')); p.querySelectorAll('[data-g]').forEach(u => u.style.flexGrow = u.dataset.g);
  if (open && p.querySelector('details')) p.querySelector('details').open = true;
  if (keep) { $('#side').scrollTop = sc; if (act && document.getElementById(act)) document.getElementById(act).focus({ preventScroll: true }); }
  if (t && ok === true) t.after?.();
  const to = [...new Set((S.thread && ok === true ? t.nodes?.() || [] : []).map(n => n.label).filter(Boolean))].slice(0, 8);
  cv.setAttribute('aria-label', `A map centred on ${S.home.postcode}, with distance squeezed so the street and the planet both fit.${to.length ? ' Lines run to ' + to.join(', ') + '.' : ''}`);
  wake();
};
const follow = (id, push = true) => {
  S.thread = threadById(id) ? id : null; caption(); if (S.thread === 'nearby' && !S.live.near) { S.live.near = undefined; planning(S.home); } render(); setReach(S.thread ? threadById(id).reach : 20000); if (S.tTo !== 1) setWarp(1);
  $('#side').scrollTop = 0; if (innerWidth <= 860 && scrollY > 10) scrollTo({ top: 0 }); if (push) { history.pushState(null, '', S.thread ? '#' + id : location.pathname + location.search); $('#panel').focus({ preventScroll: true }); }
};
addEventListener('popstate', () => follow(location.hash.slice(1), false));
$('#panel').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.pc) { $('#side').scrollTop = 0; if (innerWidth <= 860) scrollTo({ top: 0 }); return go(d.pc); }
  if (d.thread) return follow(d.thread); if ('back' in d) return follow(null);
  if (d.item) S.ans.items = S.ans.items.includes(d.item) ? S.ans.items.filter(x => x !== d.item) : [...S.ans.items, d.item];
  else if (d.band) S.ans.band = d.band; else if (d.salary) S.ans.salary = +d.salary; else if (d.tenure) S.ans.tenure = d.tenure; else return;
  render(true);
});
$('#panel').addEventListener('input', e => { const k = { salary: 'salary', visits: 'visits', spend: 'spend' }[e.target.id]; if (k) { S.ans[k] = +e.target.value; if (k === 'salary') $('#salout').textContent = gbp(S.ans.salary); if (k === 'visits') $('#vout').textContent = S.ans.visits; if (k === 'spend') $('#sout').textContent = gbp(S.ans.spend, 2); } });
$('#panel').addEventListener('change', e => { if (e.target.type === 'range') render(true); });
$('#forget').onclick = () => { S.ans = JSON.parse(fresh); render(true); $('#pcmsg').textContent = 'Your answers are gone.'; };

/* ---------- postcode ---------- */
const EXAMPLES = [['HX7 7BY', 'Hebden Bridge'], ['CF10 3ND', 'Cardiff'], ['G2 1DU', 'Glasgow'], ['TR19 7AA', 'Land’s End']];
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
  S.t = calm.matches ? 1 : 0; S.dmax = S.dTo = 20000; setWarp(1); render(); loadLive();
  S.streets = undefined; streetsLive(h).then(s => { if (S.home === h) { buildShapes(s.streets, s.edge); S.streets = true; wake(); } }).catch(() => { if (S.home === h) S.streets = false, $('#pcmsg').textContent = 'Street detail is not loading, so the centre of the map is blank.'; });
};
$('#pcform').onsubmit = e => { e.preventDefault(); const v = $('#pc').value.trim(); if (v) go(v); };
new ResizeObserver(() => { if (S.thread) threadById(S.thread).after?.(); }).observe($('#side'));
// The demonstration home needs no lookup, so the page opens even with no connection.
place({ postcode: DEMO, outcode: 'HX7', lat: 53.742445, lon: -2.013185, country: 'England', region: 'Yorkshire and The Humber', district: 'E08000033', districtName: 'Calderdale', ward: 'Hebden Bridge & Todmorden East', constituency: 'Calder Valley', lsoa: 'E01010888' });
$('#pcmsg').textContent = 'This is an example, Hebden Bridge. Type your own postcode above.';
if (past('2027-04-01')) $('#unofficial').textContent = 'Unofficial prototype. Saved facts here date from December 2026, so some will be out of date.';
if (location.hash) follow(location.hash.slice(1), false);
document.fonts?.ready.then(wake);
if (/^(localhost|127\.0\.0\.1|)$/.test(location.hostname)) window.__pv = { S, go, follow, THREADS, namesOff: () => PLACES.filter(p => p.p && Math.abs(p.p[0] - dist(...p.ll)) > 1).map(p => p.n) };
}
