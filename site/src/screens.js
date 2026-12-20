// The product's own screens (Forge UI Kit in Jira), rebuilt in HTML with the real numbers.
// Work item keys (TT-1...) and the site name are sample values; everything else comes from the detector.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmt = (n) => n.toLocaleString('en-US');
const cap = (s) => s.charAt(0) + s.slice(1).toLowerCase();

function page(D) {
  const rows = [];
  let key = 1;
  for (const [id, line] of Object.entries(D.lines)) {
    const now = line.months[line.months.length - 1];
    for (const [mode, st, n] of now.lit) rows.push({ id, line, mode, st, n });
  }
  rows.sort((a, b) => (a.st === b.st ? b.n - a.n : a.st === 's' ? -1 : 1));
  const open = rows.filter((r) => r.st === 's').length;
  const total = Object.values(D.lines).reduce((s, l) => s + l.complaints, 0);
  return `<div>
    <div class="ak-top"><span class="dots"><i></i><i></i><i></i></span><span class="crumb">Apps / <b>Telltale</b></span></div>
    <div class="ak-body">
      <div class="ak-h">Telltale</div>
      <div class="ak-sub">Safety signals from NHTSA complaints, checked twice before they reach you.</div>
      <div class="ak-stats">
        <div class="ak-stat"><b>${Object.keys(D.lines).length}</b><span>Lines watched</span></div>
        <div class="ak-stat"><b>${open}</b><span>New signals open</span></div>
        <div class="ak-stat"><b>${fmt(total)}</b><span>Complaints read on these lines</span></div>
        <div class="ak-stat"><b>${(+D.bench.falseAlarmRatio).toFixed(1)}×</b><span>Fewer false alarms (held out)</span></div>
      </div>
      <div class="ak-tabs"><span class="on">Signals</span><span>Watchlist</span><span>Replay</span><span>Proof</span></div>
      <table class="ak-table">
        <thead><tr><th>Vehicle</th><th>Failure</th><th>Reports</th><th>Status</th><th class="hide-s">Work item</th></tr></thead>
        <tbody>${rows.slice(0, 7).map((r) => `<tr><td>${r.line.name}</td><td>${D.modes[r.mode]}</td><td>${r.n}</td>
          <td>${r.st === 's' ? '<span class="ak-loz y">New signal</span>' : '<span class="ak-loz n">Already recalled</span>'}</td>
          <td class="hide-s">${r.st === 's' ? `<span class="ak-link">TT-${key++}</span>` : '<span style="color:#8590a2">None needed</span>'}</td></tr>`).join('')}</tbody>
      </table>
    </div></div>`;
}

function panel(D) {
  const e = D.story.engine, f = D.story.firstLit;
  const months = D.lines.HYUNDAI_SONATA_2013.monthly.filter(([m]) => m >= '2015-01' && m <= '2016-03');
  const max = Math.max(...months.map(([, , v]) => v), 1);
  const bw = 300 / months.length;
  const bars = months.map(([, , v], i) => `<rect x="${i * bw + 2}" y="${88 - (v / max) * 76}" width="${bw - 4}" height="${(v / max) * 76}" rx="1.5" fill="${v ? '#e2b203' : '#dfe1e6'}"/>`).join('');
  return `<div>
    <div class="ak-top"><span class="dots"><i></i><i></i><i></i></span><span class="crumb">Projects / Vehicle safety / <b>TT-1</b></span></div>
    <div class="ak-issue">
      <div class="l">
        <div class="ak-key">TT-1 · Bug</div>
        <div class="ak-title">2013 Hyundai Sonata: ${f.label.toLowerCase()}</div>
        <div class="ak-desc">Telltale opened this work item on its replay of 1 April 2016, because one failure kept coming back in drivers' complaints.
          <table><tr><td>Reports of this failure</td><td>${e.n} of ${e.lineTotal}</td></tr><tr><td>Rate vs 129 other lines</td><td>${e.prr}× (χ² ${e.chi2})</td></tr><tr><td>First lit</td><td>31 Mar 2016</td></tr><tr><td>Method</td><td>Evans wide net, then the strict check</td></tr></table>
          <span class="ak-loz b">telltale</span> <span class="ak-loz b">telltale-hyundai-sonata-2013-engine</span>
        </div>
      </div>
      <div class="r">
        <div class="ak-pt">Telltale evidence</div>
        <div class="ak-ev">${e.evidenceLine.replace(/"([^"]{0,60})[^"]*"/, '"$1..."')}</div>
        <div class="ak-chart"><svg viewBox="0 0 300 92" preserveAspectRatio="none">${bars}</svg></div>
        <div class="ak-pt">In the drivers' words</div>
        ${e.quotes.slice(0, 3).map((q) => `<div class="ak-q">${cap(q.quote)}</div>`).join('')}
        <div class="ak-clock"><span>Part 573 report: 5 business days from determination</span><span class="ak-btn">Defect determined</span></div>
      </div>
    </div></div>`;
}

function rovo(D) {
  const s = D.lines.HYUNDAI_SONATA_2013, now = s.months[s.months.length - 1];
  const open = now.lit.filter(([, st]) => st === 's');
  const flagged = D.story.flagged.map((x) => x.label.toLowerCase());
  return `<div>
    <div class="ak-top"><span class="dots"><i></i><i></i><i></i></span><span class="crumb">Rovo / <b>Telltale agent</b></span></div>
    <div class="ak-chat">
      <div class="side"><b>Telltale agent</b><span class="on">What's lit right now?</span><span>Replay a vehicle on any date</span><span>How do you decide?</span><span>Show the benchmark</span></div>
      <div class="main">
        <div class="ak-msg u">What's lit on the 2013 Sonata?</div>
        <div class="ak-msg a">${open.map(([m, , n]) => `${D.modes[m]}: ${n} reports, and no recall covers it yet.`).join(' ')} Engine failure, fire and fuel leaks are lit too, but recalls already cover them.<small>list-signals · ${s.complaints.toLocaleString('en-US')} complaints read</small></div>
        <div class="ak-msg u">Replay it on 1 April 2016.</div>
        <div class="ak-msg a">On that day I would have flagged ${flagged.slice(0, -1).join(', ')} and ${flagged.slice(-1)}. The engine signal came true: recall 17V226 followed 365 days later.<small>replay-as-of · only complaints filed by 1 Apr 2016</small></div>
        <div class="ak-in">Ask Telltale about any vehicle line...</div>
      </div>
    </div></div>`;
}

export function mountScreens(el, tabs, D) {
  const views = { page: () => page(D), panel: () => panel(D), rovo: () => rovo(D) };
  const show = (k) => { el.innerHTML = views[k](); tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === k))); };
  tabs.forEach((t) => t.addEventListener('click', () => show(t.dataset.tab)));
  show('page');
}
