// OKLCH ramps for the two palette candidates; prints CSS tokens and contrast checks.
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
function oklch2rgb(L, C, h) {
  const a = C * Math.cos((h * Math.PI) / 180), b = C * Math.sin((h * Math.PI) / 180);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b, m_ = L - 0.1055613458 * a - 0.0638541728 * b, s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
  const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, bb = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  const enc = (x) => { x = Math.max(0, Math.min(1, x)); return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)); };
  return [enc(r), enc(g), enc(bb)];
}
const hex = (rgb) => '#' + rgb.map((x) => x.toString(16).padStart(2, '0')).join('');
const lum = ([r, g, b]) => 0.2126 * toLin(r / 255) + 0.7152 * toLin(g / 255) + 0.0722 * toLin(b / 255);
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];
const Ls = [0.965, 0.93, 0.86, 0.76, 0.66, 0.56, 0.46, 0.36, 0.26, 0.17];
function ramp(name, h, cMax) {
  return STEPS.map((s, i) => { const L = Ls[i]; const t = 1 - Math.abs(L - 0.6) / 0.6; const C = cMax * (0.35 + 0.65 * Math.max(0, t)); return [`--${name}-${s}`, hex(oklch2rgb(L, C, h)), oklch2rgb(L, C, h)]; });
}
const P = {
  A: { name: 'Smoked lens', dom: ['smoke', 340, 0.03], sup: ['fog', 300, 0.018], acc: ['lamp', 72, 0.17] },
  B: { name: 'Workshop chalk', dom: ['rubber', 165, 0.022], sup: ['chalk', 110, 0.016], acc: ['lamp', 72, 0.17] },
};
const out = {};
for (const [k, p] of Object.entries(P)) {
  const r = { dom: ramp(...p.dom), sup: ramp(...p.sup), acc: ramp(...p.acc) };
  out[k] = r;
  console.log(`/* ${k}: ${p.name} */`);
  for (const g of Object.values(r)) console.log(g.map(([n, h]) => `${n}:${h}`).join('; '));
  const ink = r.dom[9][2], paper = r.sup[0][2], lampMid = oklch2rgb(0.8, 0.165, 72);
  console.log(`  lamp ${hex(lampMid)} on ink ${contrast(lampMid, ink).toFixed(1)}:1 · ink on paper ${contrast(ink, paper).toFixed(1)}:1 · sup-300 on ink ${contrast(r.sup[3][2], ink).toFixed(1)}:1 · dom-600 on paper ${contrast(r.dom[6][2], paper).toFixed(1)}:1`);
}
import fs from 'node:fs';
fs.writeFileSync('scripts/palettes.json', JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, r]) => [k, Object.fromEntries(Object.entries(r).map(([g, v]) => [g, v.map(([n, h]) => [n, h])]))]))));
