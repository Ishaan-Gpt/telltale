import '@fontsource-variable/archivo/wdth.css';
import '@fontsource/dm-mono/400.css';
import '@fontsource-variable/literata/index.css';
import '@fontsource-variable/literata/opsz-italic.css';
import './style.css';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import DATA from './data.json';
import { mountScreens } from './screens.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const html = document.documentElement;
const calm = html.classList.contains('calm');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthName = (ym) => { const [y, m] = ym.split('-'); return `${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][+m - 1]} ${y}`; };
const shortDate = (iso) => { const [y, m, d] = iso.split('-'); return `${+d} ${MONTHS[+m - 1]} ${y}`; };
const campaign = (c) => c.replace(/^(\d\d[A-Z])(\d{3})\d*$/, '$1$2');
const title = (s) => s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/\bEv\b/, 'EV');
const lineName = (key) => { const [mk, md, y] = key.split('|'); return `${y} ${title(mk)} ${title(md)}`; };
const fmt = (n) => n.toLocaleString('en-US');

/* ---------------- Smooth scroll ---------------- */
const lenis = new Lenis({ lerp: calm ? 1 : 0.085, smoothWheel: !calm, wheelMultiplier: 0.9 });
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const id = a.getAttribute('href'); if (id.length < 2) return;
  const t = $(id); if (!t) return;
  e.preventDefault(); sheet.hidden = true; menu.setAttribute('aria-expanded', 'false');
  lenis.scrollTo(t, { duration: calm ? 0 : 1.6 });
}));
const menu = $('.menu'), sheet = $('#sheet');
menu.addEventListener('click', () => { const open = sheet.hidden; sheet.hidden = !open; menu.setAttribute('aria-expanded', String(open)); });

/* ---------------- The lamp ---------------- */
// Loaded after the hero text: three.js is most of the bundle.
const L = { x: 0, y: 0, s: 1, tilt: 0, rx: 0, ry: 0, rz: 0, lit: 0, mat: 0, vis: 1, z: 0 };
let lamp = null;
const lampReady = import('./lamp.js').then(({ createLamp }) => { lamp = createLamp($('#gl'), L); return lamp.ready; })
  .catch((e) => { console.warn('WebGL unavailable; the page works without the lamp.', e); $('#gl')?.remove(); });

/* ---------------- Text prep ---------------- */
$$('.fill').forEach((el) => { el.innerHTML = el.textContent.trim().split(/\s+/).map((w) => `<span class="w">${w}</span>`).join(' '); });

/* ---------------- Data-driven pieces ---------------- */
const son = DATA.lines.HYUNDAI_SONATA_2013;
const cumEngine = (() => { let c = 0; return son.monthly.map(([m, , e]) => [m, (c += e)]); })();

// Hero thumbnail sparkline: cumulative engine reports, mid-2015 to mid-2017
(() => {
  const pts = cumEngine.filter(([m]) => m >= '2015-05' && m <= '2017-04');
  const max = pts[pts.length - 1][1];
  $('.spark path').setAttribute('d', pts.map(([, v], i) => `${i ? 'L' : 'M'}${(i / (pts.length - 1)) * 120} ${44 - (v / max) * 40 - 2}`).join(''));
})();

// "Lit" chart
const LC = (() => {
  const from = '2014-07', to = '2017-06';
  const pts = cumEngine.filter(([m]) => m >= from && m <= to);
  const n = pts.length, max = 20;
  const X = (i) => (i / (n - 1)) * 1000, Y = (v) => 300 - (v / max) * 280;
  const svg = $('.lit-chart svg');
  svg.insertAdjacentHTML('afterbegin', '<defs><linearGradient id="lcfade" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#f4f2fa" stop-opacity=".16"/><stop offset="1" stop-color="#f4f2fa" stop-opacity="0"/></linearGradient></defs>');
  $('.lc-grid').innerHTML = [0, 5, 10, 15, 20].map((v) => `<line x1="0" x2="1000" y1="${Y(v)}" y2="${Y(v)}"/>`).join('');
  const idx = (m) => pts.findIndex(([x]) => x === m);
  const marks = [
    { m: '2015-07', label: 'First report', cls: '' },
    { m: '2016-03', label: 'Telltale lights · 9 reports', cls: 'lamp' },
    { m: '2017-03', label: 'Recall 17V226', cls: '' },
  ].map((k) => ({ ...k, i: idx(k.m) }));
  $('.lc-marks').innerHTML = marks.map((k) => `<line x1="${X(k.i)}" x2="${X(k.i)}" y1="0" y2="300" stroke="${k.cls ? '#fea91e' : 'rgba(244,242,250,.45)'}" opacity="0"/>`).join('');
  const labels = $('.lc-labels');
  labels.innerHTML = pts.map(([m], i) => (m.endsWith('-01') ? `<span class="yr" style="left:${(i / (n - 1)) * 100}%">${m.slice(0, 4)}</span>` : '')).join('')
    + marks.map((k, j) => `<span class="mk mk${j} ${k.cls}" style="left:${(k.i / (n - 1)) * 100}%;opacity:0">${k.label}</span>`).join('');
  const markLines = $$('.lc-marks line'), markLabels = $$('.lc-labels .mk');
  const line = $('.lc-line'), area = $('.lc-area');
  const litDay = Date.parse('2016-03-31'), recallDay = Date.parse('2017-03-31');
  return {
    n, marks, pts,
    draw(q) { // q: 0..1 along the timeline
      const f = q * (n - 1), k = Math.floor(f), t = f - k;
      const P = pts.slice(0, k + 1).map(([, v], i) => [X(i), Y(v)]);
      if (k < n - 1) P.push([X(f), Y(lerp(pts[k][1], pts[k + 1][1], t))]);
      const d = P.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
      line.setAttribute('d', d);
      area.setAttribute('d', `${d}L${P[P.length - 1][0].toFixed(1)} 300L0 300Z`);
      marks.forEach((m, j) => { const on = f >= m.i ? 1 : 0; markLines[j].setAttribute('opacity', on); markLabels[j].style.opacity = on; });
      const [y, mo] = pts[Math.min(n - 1, Math.round(f))][0].split('-').map(Number);
      const now = Date.UTC(y, mo, 0); // month end
      return { lit: f >= marks[1].i, days: clamp(Math.round((now - litDay) / 864e5), 0, Math.round((recallDay - litDay) / 864e5)) };
    },
  };
})();

// Quote cards
(() => {
  const q = DATA.story.engine.quotes;
  $('.words-track').innerHTML = q.map((c) => `
    <article class="qc"><div class="qc-top"><span>NHTSA ${c.odi}</span><span>Filed ${shortDate(c.filed)}</span></div>
    <q>${c.quote.replace(/</g, '&lt;')}</q>
    <div class="qc-bot"><svg viewBox="0 0 64 40"><use href="#engine"/></svg><span>2013 Hyundai Sonata</span></div></article>`).join('');
})();

// Track record rows
(() => {
  const ex = DATA.examples, max = Math.max(...ex.map((x) => x.leadDays));
  $('.rt-body').innerHTML = ex.map((x) => `
    <div class="rt-row" role="row"><span class="v" role="cell">${lineName(x.line)}</span><span class="m" role="cell">${x.label}</span>
    <span class="d" role="cell">Lit ${MONTHS[+x.lit.slice(5, 7) - 1]} ${x.lit.slice(0, 4)}</span><span class="d" role="cell">${campaign(x.recall.campaign)} · ${MONTHS[+x.recall.date.slice(5, 7) - 1]} ${x.recall.date.slice(0, 4)}</span>
    <span class="rt-lead" role="cell"><i style="width:${(x.leadDays / max) * 7}vw"></i><b>${fmt(x.leadDays)} days</b></span></div>`).join('');
})();


(() => {
  const rows = ['Killed after the claim', 'Killed before the ledger', 'Jira answered 500', 'Ledger write failed', 'Second copy at once'];
  const g = $('.om-lines');
  g.innerHTML = rows.map((t, i) => {
    const y = 22 + i * 44, x = 210 + i * 26;
    return `<text x="0" y="${y + 4}">${t}</text><path pathLength="1" d="M180 ${y} H${x} C${x + 160} ${y}, ${470} 110, 586 110"/>`
      + (i < 4 ? `<path class="x" d="M${x - 6} ${y - 6} l12 12 M${x + 6} ${y - 6} l-12 12"/>` : '');
  }).join('');
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return;
    $('.once-map').classList.add('on');
    $$('.om-lines path:not(.x)').forEach((p, i) => setTimeout(() => p.classList.add('on'), i * 140));
    $$('.om-lines .x').forEach((p, i) => setTimeout(() => p.classList.add('on'), 500 + i * 140));
    io.disconnect(); }), { threshold: .4 });
  io.observe($('.once-map'));
})();

/* ---------------- Replay (interactive) ---------------- */
(() => {
  const ids = Object.keys(DATA.lines);
  const cars = $('.rp-cars'), range = $('.rp-range'), out = $('.rp-lit'), date = $('.rp-date'), axis = $('.rp-axis');
  let id = 'HYUNDAI_SONATA_2013';
  cars.innerHTML = ids.map((k) => `<button role="tab" data-id="${k}" aria-selected="${k === id}">${DATA.lines[k].name}</button>`).join('');
  const recallAfter = (line, mode, ym) => {
    const end = Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0);
    const r = line.recalls.filter((x) => x.modes.includes(mode) && Date.parse(x.date) > end).sort((a, b) => (a.date < b.date ? -1 : 1))[0];
    return r && { campaign: campaign(r.campaign), days: Math.round((Date.parse(r.date) - end) / 864e5) };
  };
  const recallBefore = (line, mode, ym) => {
    const end = Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0);
    const r = line.recalls.filter((x) => x.modes.includes(mode) && Date.parse(x.date) <= end).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    return r && campaign(r.campaign);
  };
  function render() {
    const line = DATA.lines[id], i = +range.value, row = line.months[i];
    date.textContent = monthName(row.m);
    range.style.setProperty('--fill', `${(i / (line.months.length - 1)) * 100}%`);
    range.setAttribute('aria-valuetext', monthName(row.m));
    const items = row.lit.map(([mode, st, n]) => {
      if (st === 's') {
        const r = recallAfter(line, mode, row.m);
        return `<li><span class="lt"><i></i></span><b>${DATA.modes[mode]}</b><span>${n} reports · new signal</span><em>${r ? `Recall ${r.campaign} came ${fmt(r.days)} days later` : 'No recall yet'}</em></li>`;
      }
      return `<li><span class="lt k"><i></i></span><b>${DATA.modes[mode]}</b><span>${n} reports · already recalled</span><em class="k">Covered by ${recallBefore(line, mode, row.m) || 'an earlier recall'}</em></li>`;
    });
    out.innerHTML = items.length ? items.join('') : `<li class="empty">Nothing lit yet. ${row.refused ? `${row.refused} cluster${row.refused > 1 ? 's' : ''} looked unusual but failed the strict check.` : 'Every failure on this line still looks ordinary.'}</li>`;
  }
  function pick(k, ym) {
    id = k;
    $$('button', cars).forEach((b) => b.setAttribute('aria-selected', String(b.dataset.id === k)));
    const line = DATA.lines[k];
    range.max = line.months.length - 1;
    const at = ym ? line.months.findIndex((r) => r.m === ym) : -1;
    const firstSignal = line.months.findIndex((r) => r.lit.some(([, s]) => s === 's'));
    range.value = at >= 0 ? at : Math.max(0, firstSignal);
    const ys = [...new Set(line.months.map((r) => r.m.slice(0, 4)))];
    axis.innerHTML = ys.filter((_, j) => j % Math.ceil(ys.length / 7) === 0).map((y) => `<span>${y}</span>`).join('');
    render();
  }
  cars.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) pick(b.dataset.id); });
  range.addEventListener('input', render);
  pick(id, '2016-03');
})();

mountScreens($('.screen'), $$('.inside-tabs button'), DATA);

/* ---------------- "How" visuals ---------------- */
const HOW = (() => {
  const cv = $('.how-viz canvas'), g = cv.getContext('2d');
  let w = 0, h = 0, dpr = 1;
  const size = () => { const r = cv.getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, 2); w = r.width; h = r.height; cv.width = w * dpr; cv.height = h * dpr; };
  addEventListener('resize', size);
  const e = DATA.story.engine, b = DATA.bench;
  const share = e.n / e.lineTotal, bg = e.bgRate;
  const font = (px, fam = 'Archivo Variable', wt = 560) => `${wt} ${px}px "${fam}", system-ui, sans-serif`;
  const mono = (px) => `400 ${px}px "DM Mono", ui-monospace, monospace`;
  // fixed pseudo-random dot positions
  const rnd = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  const dotsA = Array.from({ length: b.naive.falseN }, () => [rnd(), rnd()]);
  const dotsB = Array.from({ length: b.telltale.falseN }, () => [rnd(), rnd()]);
  function draw(i, q) {
    if (!w) size();
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const ink = (a) => `rgba(244,242,250,${a})`;
    g.textBaseline = 'alphabetic';
    if (i === 0) {
      // Two shares: this line vs every other line
      const bars = [{ v: share, label: '2013 Sonata', sub: `${e.n} of ${e.lineTotal} reports`, c: '#fea91e' }, { v: bg, label: '129 other lines', sub: 'same failure, their share', c: ink(.5) }];
      const bw = Math.min(110, w * .16), gap = Math.min(150, w * .2), base = h * .82, top = h * .12, scale = (base - top) / (share * 1.15);
      const x0 = w / 2 - bw - gap / 2;
      bars.forEach((bar, j) => {
        const x = x0 + j * (bw + gap), hh = bar.v * scale * smooth(seg(q, .05 + j * .12, .55 + j * .12));
        g.fillStyle = bar.c; g.fillRect(x, base - hh, bw, hh);
        g.fillStyle = ink(.9); g.font = font(Math.max(22, w * .045)); g.textAlign = 'center';
        g.fillText(`${(bar.v * 100 * (hh / Math.max(1, bar.v * scale))).toFixed(1)}%`, x + bw / 2, base - hh - 12);
        g.font = mono(12); g.fillStyle = ink(.7); g.fillText(bar.label.toUpperCase(), x + bw / 2, base + 24); g.fillStyle = ink(.45); g.fillText(bar.sub.toUpperCase(), x + bw / 2, base + 40);
      });
      g.strokeStyle = ink(.18); g.beginPath(); g.moveTo(x0 - 30, base + .5); g.lineTo(x0 + 2 * bw + gap + 30, base + .5); g.stroke();
      const r = seg(q, .6, .8);
      if (r > 0) { g.globalAlpha = r; g.font = font(Math.max(15, w * .026), 'Archivo Variable', 600); g.fillStyle = '#ffdc95'; g.textAlign = 'center'; g.fillText(`${(share / bg).toFixed(1)}× more often · lit`, w / 2, top - 4); g.globalAlpha = 1; }
    } else if (i === 1) {
      const rows = [
        { n: b.telltale.fired, label: 'raised as new signals', c: '#fea91e' },
        { n: b.telltale.knownAlready, label: 'matched a recall already issued', c: ink(.55) },
        { n: b.telltale.refusedClusters, label: 'refused for thin evidence', c: ink(.22) },
      ];
      const max = rows[0].n, left = w * .04, bwMax = w * .92, rh = Math.min(56, h * .12), gap = Math.max(rh * .9, 46), y0 = Math.max(48, h / 2 - (rows.length * (rh + gap)) / 2 + gap / 2);
      rows.forEach((r, j) => {
        const y = y0 + j * (rh + gap), t = smooth(seg(q, .05 + j * .15, .45 + j * .15));
        g.fillStyle = r.c; g.fillRect(left, y, (r.n / max) * bwMax * t, rh);
        g.textAlign = 'left'; g.fillStyle = ink(.95); g.font = font(Math.max(24, w * .05));
        g.fillText(fmt(Math.round(r.n * t)), left, y - 10);
        g.font = mono(12); g.fillStyle = ink(.6); g.fillText(r.label.toUpperCase(), left + Math.max(70, w * .12), y - 12);
      });
    } else {
      const half = w / 2 - 14, dot = Math.max(2, Math.min(3.2, w / 300));
      [[dotsA, 0, 'Counter', ink(.5)], [dotsB, half + 28, 'Telltale', '#fea91e']].forEach(([dots, x0, label, c], j) => {
        const shown = Math.floor(dots.length * smooth(seg(q, .05 + j * .2, .6 + j * .2)));
        g.fillStyle = c;
        for (let k = 0; k < shown; k++) { const [u, v] = dots[k]; g.beginPath(); g.arc(x0 + 6 + u * (half - 12), h * .16 + v * h * .66, dot, 0, 7); g.fill(); }
        g.textAlign = 'left'; g.fillStyle = ink(.95); g.font = font(Math.max(22, w * .045)); g.fillText(fmt(shown), x0 + 6, h * .12);
        g.font = mono(12); g.fillStyle = ink(.6); g.fillText(`${label} · false alarms`.toUpperCase(), x0 + 6, h * .9);
      });
    }
  }
  return { draw };
})();

/* ---------------- Director ---------------- */
const vh = () => innerHeight;
let geo = {};
function measure() {
  geo = {};
  $$('main > section, main > footer').forEach((s) => { const r = s.getBoundingClientRect(); geo[s.id] = { top: r.top + scrollY, h: s.offsetHeight }; });
}
const prog = (id, y) => { const g = geo[id]; return g ? clamp((y - g.top) / Math.max(1, g.h - vh())) : 0; };
const at = (id, f) => { const g = geo[id]; return g.top + f * Math.max(1, g.h - vh()); }; // scroll y where a sticky chapter is at progress f
const enter = (id, f) => { const g = geo[id]; return g.top - vh() + f * vh(); };          // f=1: section top reaches viewport top

const KEYS = () => { const ph = innerWidth < 760;
  if (calm) return [[0, { x: -.1, y: -.1, s: .92, tilt: -1.02, rx: 0, ry: 0, rz: -.14, lit: .9, mat: 1, vis: 1 }], [vh() * .9, { x: -.1, y: -.1, s: .92, tilt: -1.02, rx: 0, ry: 0, rz: -.14, lit: .9, mat: 1, vis: 0 }]];
  return [
  [0, { x: ph ? 0 : -.1, y: ph ? .12 : -.1, s: .92, tilt: -1.02, rx: 0, ry: 0, rz: -.14, lit: .9, mat: 1, vis: 1 }],
  [at('isnt', 0), { x: 0, y: 0, s: 1.05, tilt: 0, rx: .18, ry: -1.05, rz: .06, lit: 0, mat: 0, vis: 1 }],
  [at('isnt', .5), { x: 0, y: 0, s: 1.08, tilt: 0, rx: .1, ry: -.35, rz: 0, lit: 0, mat: 0, vis: 1 }],
  [at('isnt', 1), { x: 0, y: 0, s: 1, tilt: 0, rx: 0, ry: 0, rz: 0, lit: 0, mat: 0, vis: 1 }],
  [at('lit', .06), { x: 0, y: .1, s: .68, tilt: 0, rx: 0, ry: 0, rz: 0, lit: 0, mat: 0, vis: 1 }],
  [at('lit', 1), { x: 0, y: .1, s: .68, tilt: 0, rx: 0, ry: .25, rz: 0, lit: 0, mat: 0, vis: 1 }],
  [at('words', .02), { x: 0, y: 0, s: .74, tilt: 0, rx: 0, ry: -.3, rz: 0, lit: 1, mat: 0, vis: 1 }],
  [at('words', .3), { x: 0, y: 0, s: .74, tilt: 0, rx: 0, ry: .3, rz: 0, lit: 1, mat: 0, vis: 1 }],
  [at('words', .4), { x: -.2, y: 0, s: .3, tilt: 0, rx: 0, ry: .6, rz: 0, lit: 1, mat: 0, vis: 0 }],
  [at('how', 0), { x: .6, y: .02, s: .52, tilt: 0, rx: 0, ry: -.45, rz: 0, lit: 1, mat: 0, vis: 0 }],
  [at('how', .04), { x: .6, y: .02, s: .52, tilt: 0, rx: 0, ry: -.45, rz: 0, lit: 1, mat: 0, vis: ph ? 0 : 1 }],
  [at('how', .96), { x: .6, y: .02, s: .52, tilt: 0, rx: .1, ry: .45, rz: 0, lit: 1, mat: 0, vis: ph ? 0 : 1 }],
  [at('how', 1) + vh() * .6, { x: .6, y: .9, s: .5, tilt: 0, rx: .3, ry: .6, rz: 0, lit: 1, mat: 0, vis: 0 }],
  [enter('record', .55), { x: 0, y: -.1, s: .7, tilt: 0, rx: 0, ry: -.6, rz: 0, lit: .7, mat: 0, vis: 0 }],
  [enter('record', 1), { x: -.08, y: -.04, s: .86, tilt: 0, rx: .05, ry: -.2, rz: 0, lit: .7, mat: 0, vis: 1 }],
  [enter('record', 1.3), { x: -.08, y: .45, s: .7, tilt: 0, rx: .2, ry: .2, rz: 0, lit: .7, mat: 0, vis: 0 }],
]; };
let keys = [];
function sample(y) {
  if (y <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [y1, b] = keys[i];
    if (y <= y1) { const [y0, a] = keys[i - 1]; const t = smooth(seg(y, y0, y1)); const o = {}; for (const k in b) o[k] = lerp(a[k], b[k], t); return o; }
  }
  return keys[keys.length - 1][1];
}

const els = {
  hero: $('.hero'), wipes: $$('.wipe'), fillW: $$('.isnt-copy .w'), isntStage: $('#isnt .stage'),
  litTitle: $('.lit-title'), litLabel: $('.lit-label'), litChart: $('.lit-chart'), litCount: $('.lit-count'), litCountB: $('.lit-count b'), litSide: $('.lit-side'), edge: $('.edge'),
  wSmall: $('.words-small'), wHead: $('.words-head'), wGiant: $('.words-giant'), wFrame: $('.words-frame'), wTrack: $('.words-track'), wNote: $('.words-note'),
  howItems: $$('.how-item'), howDots: $$('.how-dots i'), howViz: $('.how-viz'),
  rail: $('.rail i'), cue: $('.cue'), foot: $('.foot'), nav: $$('.nav a'),
};
const show = (el, t, dy = 16) => { el.style.opacity = t; el.style.transform = `translateY(${(1 - t) * dy}px)`; if (!el.classList.contains('glass')) el.style.filter = t < .999 ? `blur(${(1 - t) * 6}px)` : 'none'; };
let lastLitPulse = 0;

function update() {
  const y = lenis.animatedScroll ?? scrollY, H = vh();
  const docH = document.documentElement.scrollHeight - H;

  // Lamp
  if (keys.length) Object.assign(L, sample(y));
  if (calm) { chrome(y, H, docH); return; }

  // Hero exit: drift up and soften
  const he = clamp(y / H);
  els.hero.style.setProperty('--he', he.toFixed(4));
  html.classList.toggle('at-hero', y < H * .45);

  // Isn't just
  const pi = prog('isnt', y);
  els.wipes[0].style.setProperty('--p', smooth(seg(pi, .04, .32)));
  els.wipes[1].style.setProperty('--p', smooth(seg(pi, .16, .46)));
  const nOn = Math.round(seg(pi, .3, .82) * els.fillW.length);
  els.fillW.forEach((w, i) => w.classList.toggle('on', i < nOn));
  els.isntStage.style.opacity = 1 - seg(pi, .92, 1);

  // Lit
  const pl = prog('lit', y);
  show(els.litTitle, smooth(seg(pl, 0, .08)) * (1 - seg(pl, .94, 1)), 30);
  show(els.litLabel, smooth(seg(pl, .04, .12)) * (1 - seg(pl, .94, 1)));
  els.litChart.style.opacity = smooth(seg(pl, .06, .14)) * (1 - seg(pl, .94, 1));
  const r = LC.draw(seg(pl, .12, .82));
  const litOn = r.lit && pl > .1 && pl < 1;
  if (geo.lit && y > geo.lit.top - H && y < geo.lit.top + geo.lit.h) L.lit = litOn ? 1 : 0;
  els.litCountB.textContent = fmt(r.days);
  show(els.litCount, (litOn ? 1 : 0) * (1 - seg(pl, .94, 1)));
  show(els.litSide, smooth(seg(pl, .5, .58)) * (1 - seg(pl, .94, 1)));
  if (litOn && !lastLitPulse && !calm) { lastLitPulse = 1; gsap.fromTo(els.edge, { opacity: 0 }, { opacity: .95, duration: .18, ease: 'power2.out', onComplete: () => gsap.to(els.edge, { opacity: .3, duration: 1.4, ease: 'power2.out' }) }); }
  if (!litOn && lastLitPulse) { lastLitPulse = 0; gsap.to(els.edge, { opacity: 0, duration: .4 }); }
  if (pl >= 1 || pl <= 0) { gsap.killTweensOf(els.edge); els.edge.style.opacity = 0; lastLitPulse = 0; }

  // Words
  const pw = prog('words', y), W = innerWidth;
  els.wSmall.style.opacity = 1 - seg(pw, .2, .3);
  els.wSmall.style.transform = `translateY(-50%) translateX(${-seg(pw, .2, .3) * 30}px)`;
  const gw = els.wGiant.offsetWidth;
  els.wGiant.style.transform = `translate(${lerp(W, -gw - W * .05, seg(pw, .02, .4))}px, -50%)`;
  const fr = seg(pw, .3, .4);
  els.wFrame.style.opacity = (1 - fr) * smooth(seg(pw, 0, .05));
  els.wFrame.style.transform = `translate(-50%, -50%) scale(${1 - fr * .15})`;
  show(els.wHead, smooth(seg(pw, .36, .44)));
  const tw = els.wTrack.scrollWidth;
  els.wTrack.style.transform = `translate(${lerp(W, -(tw - W) - W * .02, seg(pw, .36, .97))}px, -50%)`;
  show(els.wNote, smooth(seg(pw, .5, .58)) * (1 - seg(pw, .96, 1)), 10);
  els.wNote.style.transform += ' translateX(-50%)';

  // How
  const ph = prog('how', y);
  const hT = els.howItems.map((it, i) => {
    const a = i / 3, b = (i + 1) / 3;
    const t = (i === 0 ? smooth(seg(ph, 0, .04)) : smooth(seg(ph, a, a + .04))) * (i === 2 ? 1 - seg(ph, .97, 1) : 1 - smooth(seg(ph, b - .04, b)));
    [...it.children].forEach((c, j) => show(c, t, 14 + j * 6));
    els.howDots[i].classList.toggle('on', ph >= a && ph < b);
    return t;
  });
  const hi = Math.min(2, Math.floor(ph * 3)), hq = (ph * 3) - hi;
  els.howViz.style.opacity = hT[hi];
  if (ph > 0 && ph < 1) HOW.draw(hi, seg(hq, .02, .7));

  chrome(y, H, docH, pl);
}

function chrome(y, H, docH, pl = 0) {
  els.rail.style.transform = `translateY(${(y / Math.max(1, docH)) * (H - H * .16)}px)`;
  const inLight = geo.jira && y + 40 > geo.jira.top && y + 40 < geo.jira.top + geo.jira.h;
  html.classList.toggle('tone-light', !!inLight);
  els.cue.classList.toggle('gone', y > (geo.install?.top ?? 1e9) - H * .8 || !!inLight);
  els.foot.classList.toggle('on', pl > .14 && pl < .96);
  const navOf = (yy) => (yy < H * .6 ? 'hero' : yy < (geo.jira?.top ?? 1e9) - H * .4 ? 'lit' : yy < (geo.install?.top ?? 1e9) - H * .5 ? 'inside' : 'install');
  const cur = navOf(y);
  els.nav.forEach((a) => a.classList.toggle('on', a.dataset.nav === cur));
}

/* ---------------- Reveals for the flowing sections ---------------- */
function reveals() {
  ['.replay-in > *', '.once-in > *:not(.once-map)', '.jira-hero > *', '.jc', '.record-copy', '.inside > *:not(.screen)', '.inside-cols article', '.end > *:not(.end-meta)'].forEach((s) => $$(s).forEach((el, i) => { el.classList.add('rv'); el.style.transitionDelay = `${(i % 4) * 90}ms`; }));
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('on'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
  $$('.rv, .rt-row').forEach((el) => io.observe(el));
  $$('.rt-row').forEach((r, i) => { r.style.transitionDelay = `${i * 80}ms`; });
}

/* ---------------- Boot ---------------- */
function relayout() { measure(); if (!html.classList.contains('intro')) keys = KEYS(); update(); }
let lastT = performance.now();
gsap.ticker.add((time) => {
  lenis.raf(time * 1000);
  update();
  const now = performance.now(); const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
  lamp?.frame(dt);
});
addEventListener('resize', () => { clearTimeout(relayout.t); relayout.t = setTimeout(relayout, 120); });
reveals();
if (calm) { $$('.lc-marks line').forEach((l) => l.setAttribute('opacity', 1)); LC.draw(1); els.litCountB.textContent = '365'; els.wipes.forEach((w) => w.style.setProperty('--p', 1)); els.fillW.forEach((w) => w.classList.add('on')); }
document.fonts.ready.then(relayout);
relayout();

/* ---------------- Intro: the lamp drawn as a blueprint ---------------- */
if (html.classList.contains('intro')) {
  lenis.stop();
  const draw = $('.bp-draw'), count = $('.intro-count'), intro = $('#intro');
  const p = { v: 0 };
  Object.assign(L, { tilt: -.35, s: 1.25, mat: 1, lit: 0 });
  keys = [];
  const drawn = new Promise((done) => {
    gsap.timeline({ defaults: { ease: 'power2.inOut' }, onComplete: done })
      .from('.bp-guides > *', { opacity: 0, duration: .5, stagger: .04 })
      .from('.bp-ghost', { opacity: 0, duration: .4 }, '<.1')
      .from('.bp-handles g', { scale: 0, transformOrigin: 'center', opacity: 0, duration: .35, stagger: .05, ease: 'back.out(2)' }, '<.1')
      .to(p, { v: 1, duration: 1.8, ease: 'power1.inOut', onUpdate: () => { draw.style.strokeDashoffset = 1 - p.v; count.textContent = String(Math.round(p.v * 100)).padStart(3, '0'); } }, '<');
  });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  Promise.all([drawn, Promise.race([lampReady, wait(4000)]), Promise.race([document.fonts.ready, wait(2500)])]).then(() => {
    keys = KEYS();
    gsap.timeline({ defaults: { ease: 'power2.inOut' } })
      .to('.bp-draw', { filter: 'drop-shadow(0 0 3px #fea91e) drop-shadow(0 0 9px rgba(254,169,30,.6))', duration: .35, ease: 'power2.out' })
      .to('.bp-guides, .bp-ghost, .bp-handles, .intro-meta, .intro-grid', { opacity: 0, duration: .45 }, '+=.15')
      .to(intro, { opacity: 0, scale: 1.04, filter: 'blur(8px)', duration: .9, onComplete: () => { intro.remove(); html.classList.remove('intro'); html.classList.add('no-intro'); try { sessionStorage.setItem('tt-intro', '1'); } catch (e) {} lenis.start(); } }, '-=.1')
      .from('.hero > *:not(.glass)', { opacity: 0, y: 24, filter: 'blur(8px)', duration: 1, stagger: .07, ease: 'power3.out', clearProps: 'filter' }, '-=.55')
      .from('.hero > .glass', { opacity: 0, y: 24, duration: 1, stagger: .07, ease: 'power3.out' }, '<.2');
  });
} else { $('#intro')?.remove(); }
