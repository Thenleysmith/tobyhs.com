// Star trails around the North Star, as a long exposure would record them. The named stars sit at their real positions
// (right ascension in hours, declination in degrees); the faint ones are random. Drawn once, then left still.
{
const PLOUGH = [[11.062, 61.75], [11.031, 56.38], [11.897, 53.69], [12.257, 57.03], [12.9, 55.96], [13.399, 54.93], [13.792, 49.31]];
const BRIGHT = [[2.53, 89.26], [14.845, 74.16], [15.345, 71.83], [17.537, 86.59], [16.766, 82.04], [15.734, 77.79], [16.292, 75.76], // Little Bear
  [.675, 56.54], [.153, 59.15], [.945, 60.72], [1.43, 60.24], [1.907, 63.67], // Cassiopeia
  [21.31, 62.59], [21.478, 70.56], [23.656, 77.63], [22.828, 66.2], [22.181, 58.2], // Cepheus
  [17.943, 51.49], [17.507, 52.3], [14.073, 64.38], [16.4, 61.51], [17.146, 65.71], [15.415, 58.97], [19.209, 67.66], [18.351, 72.73], // Draco
  [5.278, 46], [18.616, 38.78], [20.69, 45.28], [3.405, 49.86], [3.136, 40.96], [5.992, 44.95], [20.37, 40.26], [19.749, 45.13]];
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const faint = Array.from({ length: 520 }, () => [rnd() * 24, 90 - 88 * Math.sqrt(rnd()), .35 + rnd() * .75, .16 + rnd() * .4]);
const cv = document.querySelector('#sky'), c = cv.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)'), night = matchMedia('(prefers-color-scheme: dark)');
const SWEEP = 34 * Math.PI / 180, START = 3.05; // about two and a quarter hours of sky
let shown = still.matches ? 1 : 0;
const draw = () => {
  const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (!w || !h) return;
  if (cv.width !== Math.round(w * d)) cv.width = Math.round(w * d); if (cv.height !== Math.round(h * d)) cv.height = Math.round(h * d);
  c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); c.lineCap = 'round';
  const wide = w > 760, x = wide ? w * .69 : w * .5, y = wide ? h * .47 : h * .52, k = wide ? Math.min(Math.max(h, w * .5) / 84, w * .3 / 42) : Math.max(w, h) / 84; // keeps the Plough in the frame
  const ink = night.matches ? '238,240,236' : '21,24,29', hot = night.matches ? '255,106,61' : '214,56,18';
  const trail = ([ra, dec], width, rgb, alpha) => {
    const r = (90 - dec) * k, from = START - ra * Math.PI / 12, to = from + SWEEP * shown;
    c.strokeStyle = `rgba(${rgb},${alpha})`; c.lineWidth = width; c.beginPath(); c.arc(x, y, r, -from, -to - .0001, true); c.stroke();
    c.fillStyle = `rgba(${rgb},${Math.min(1, alpha + .25)})`; c.beginPath(); c.arc(x + r * Math.cos(to), y - r * Math.sin(to), width * .95, 0, 7); c.fill();
  };
  for (const s of faint) trail(s, s[2], ink, s[3]);
  for (const s of BRIGHT) trail(s, 1.9, ink, .85);
  for (const s of PLOUGH) trail(s, 3.4, hot, 1);
};
if (shown) draw(); else { let t0; const tick = t => { t0 ??= t; const p = Math.min(1, (t - t0) / 5200); shown = 1 - (1 - p) ** 2.4; draw(); if (p < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
new ResizeObserver(draw).observe(cv); night.addEventListener('change', draw);
}
