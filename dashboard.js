// Schermen, cijfers en grafieken. Kleuren, fonts en onderdelen komen uit style.css.
const all = (q, el = document) => [...el.querySelectorAll(q)];
const nf = (d, sign) => new Intl.NumberFormat('nl-NL', {minimumFractionDigits: d, maximumFractionDigits: d, signDisplay: sign ? 'exceptZero' : 'auto'});
const F = {d0: nf(0), d1: nf(1), s0: nf(0, true), s1: nf(1, true)};
const DAY = 864e5, utc = (s) => new Date(s + 'T00:00:00Z');
const when = (s, o = {day: 'numeric', month: 'short'}) => new Intl.DateTimeFormat('nl-NL', {...o, timeZone: 'UTC'}).format(utc(s)).replace('.', '');
const weekday = (s) => when(s, {weekday: 'short'});
const show = (v, f) => (v == null ? '—' : f === 'date' ? when(v) : F[f] ? F[f].format(v) : String(v));
const rows = (id) => { const g = dash.data(id); return g.status === 'ok' && Array.isArray(g.data) ? g.data : []; };
const cell = (el) => {
  const {source, field, where, row} = el.dataset, list = rows(source);
  const hit = where ? list.find((r) => String(r[where.split('=')[0]]) === where.split('=')[1]) : list[Number(row || 0)];
  return hit ? hit[field] : null;
};
const DOWN = {kop: 'Je gegevens laden niet', feiten: 'Ververs, of probeer het straks opnieuw.'};
dash.draw('val', (el) => {
  const {source, field, fmt} = el.dataset;
  el.textContent = source === 'oordeelVandaag' && DOWN[field] && dash.data(source).status === 'error' ? DOWN[field] : show(cell(el), fmt);
});

// Kleine bouwstenen
const SVG = 'http://www.w3.org/2000/svg';
const h = (tag, cls, ...kids) => { const el = document.createElement(tag); if (cls) el.className = cls; el.append(...kids.filter((k) => k != null && k !== '')); return el; };
const s = (tag, attrs, text) => { const el = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attrs)) k === 'style' ? el.setAttribute('style', v) : el.setAttribute(k, v); if (text != null) el.textContent = text; return el; };
const icon = (name) => { const el = s('svg', {class: 'icon', viewBox: '0 0 24 24', 'aria-hidden': 'true'}); el.append(s('use', {href: '#i-' + name})); return el; };
const number = (text, unit) => h('span', 'number', text, unit && unit !== '%' ? ' ' : '', unit ? h('small', '', unit) : '');

// Welke metingen er zijn, met naam, eenheid en opmaak
const M = {
  HRV_LAST_NIGHT_AVG: {naam: 'HRV', eenheid: 'ms', fmt: 'd0', icon: 'puls'},
  HR_REST: {naam: 'Rusthartslag', eenheid: 'bpm', fmt: 'd0', icon: 'hart'},
  herstel: {naam: 'Herstel', eenheid: '%', fmt: 'd0', icon: 'puls'},
  SLEEP_DURATION: {naam: 'Slaapduur', eenheid: 'uur', fmt: 'd1', icon: 'maan'},
  SLEEP_SCORE: {naam: 'Slaapscore', eenheid: '%', fmt: 'd0', icon: 'maan'},
  rem: {naam: 'REM-slaap', eenheid: 'uur', fmt: 'd1', icon: 'maan'},
  diep: {naam: 'Diepe slaap', eenheid: 'uur', fmt: 'd1', icon: 'maan'},
  fitness: {naam: 'Fitheid', eenheid: '', fmt: 'd1', icon: 'trend'},
  fatigue: {naam: 'Vermoeidheid', eenheid: '', fmt: 'd1', icon: 'staven'},
  form: {naam: 'Vorm', eenheid: '', fmt: 's1', icon: 'staven'},
  load: {naam: 'Belasting', eenheid: '', fmt: 'd0', icon: 'staven'},
  DAILY_STEPS: {naam: 'Stappen', eenheid: '', fmt: 'd0', icon: 'stappen'},
  VO2MAX: {naam: 'VO2max', eenheid: '', fmt: 'd1', icon: 'meter', span: 5},
  TRAINING: {naam: 'Training', eenheid: 'min', fmt: 'd0', icon: 'loop', naar: 'belasting'},
  REGELMAAT: {naam: 'Slaapritme', eenheid: '', fmt: 'd0', icon: 'klok', naar: 'slaap'},
  RESPIRATION_RATE_AVG: {naam: 'Ademhaling', eenheid: 'per min', fmt: 'd1', icon: 'adem'},
  leeftijd: {naam: 'Lichaamsleeftijd', eenheid: 'jaar', fmt: 'd1', icon: 'zand', naar: 'leeftijd'},
};
const SHARE = {rem: 'REM-aandeel', diep: 'Diep aandeel'}; // in het overzicht als deel van je slaap

/* ---------- ringen, tegels en doelen ---------- */
const first = (id, key, value) => rows(id).find((r) => r[key] === value);
const band = (v) => (v >= 95 ? 'var(--recovery-high)' : v >= 85 ? 'var(--recovery-mid)' : 'var(--recovery-low)');
const RING = {
  slaap: () => [first('ringen', 'ring', 'slaap')?.waarde, 'var(--sleep)'],
  belasting: () => [first('ringen', 'ring', 'belasting')?.waarde, 'var(--strain)'],
  herstel: () => { const v = first('ringen', 'ring', 'herstel')?.waarde; return [v, band(v)]; },
  leeftijd: () => [rows('lichaamsleeftijd')[0]?.ring, 'var(--recovery)'],
};
dash.onData(() => {
  all('[data-ring]').forEach((el) => {
    const [v, color] = RING[el.dataset.ring]();
    el.style.setProperty('--value', v == null ? 0 : Math.max(0, Math.min(100, v)));
    el.style.setProperty('--color', v ? color : 'transparent');
  });
  const m = rows('monitor')[0], tone = !m || !m.totaal ? '' : m.buiten ? 'warn' : 'good';
  all('[data-badge], [data-state]').forEach((el) => { el.classList.toggle('warn', tone === 'warn'); el.classList.toggle('good', tone === 'good'); });
  all('[data-goal]').forEach((el) => { const g = first('plan', 'id', el.dataset.goal); el.style.setProperty('--value', g && g.doel ? Math.min(100, (100 * g.nu) / g.doel) + '%' : '0%'); });
});

/* ---------- dag kiezen en verversen ---------- */
const LIVE = ['halfjaar', 'metingen', 'belasting', 'trainingen', 'activiteiten'], BACK = 13;
const days = () => rows('halfjaar').map((r) => r.date);
const chosen = () => { const l = days(), d = dash.params().dag; return d && l.includes(d) ? l.indexOf(d) : l.length - 1; };
dash.draw('dag', (el) => {
  const d = days()[chosen()]; if (!d) { el.textContent = '—'; return; }
  const now = new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Amsterdam', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date()), ago = Math.round((utc(now) - utc(d)) / DAY);
  el.textContent = ago === 0 ? 'Vandaag' : ago === 1 ? 'Gisteren' : when(d, {weekday: 'short', day: 'numeric', month: 'short'});
});
dash.onData(() => {
  const n = days().length, i = chosen();
  all('[data-step]').forEach((b) => { b.disabled = b.dataset.step === '1' ? i >= n - 1 : i <= Math.max(0, n - 1 - BACK); });
  const busy = LIVE.some((id) => dash.data(id).refreshing);
  all('.refresh').forEach((b) => b.classList.toggle('busy', busy));
});
all('[data-step]').forEach((b) => b.addEventListener('click', () => { const l = days(), i = chosen() + Number(b.dataset.step); if (l[i]) dash.setParams({dag: i === l.length - 1 ? null : l[i]}); }));
all('.refresh').forEach((b) => b.addEventListener('click', () => LIVE.forEach((id) => dash.refresh(id))));

/* ---------- grafieken op ware grootte ---------- */
const chart = (el, sources, enough, paint) => {
  const states = sources.map((q) => dash.data(q).status);
  if (states.includes('loading')) return;
  el.classList.remove('dash-skeleton');
  if (states.every((q) => q === 'ok') && enough()) return paint();
  el.replaceChildren(h('p', 'muted', states.includes('error') ? 'Deze grafiek kon niet laden.' : 'Nog te weinig data.'));
};
// Drie tot vijf ronde hulplijnen; span is het kleinste bereik, zodat een klein verschil ook klein oogt
const scale = (values, span = 0) => {
  const mid = (Math.min(...values) + Math.max(...values)) / 2, lo = Math.min(...values, mid - span / 2), hi = Math.max(...values, mid + span / 2);
  const raw = Math.max((hi - lo) / 3, 0.34), p = 10 ** Math.floor(Math.log10(raw)), step = Math.max(1, [1, 2, 5, 10].map((k) => k * p).find((q) => q >= raw));
  const min = Math.floor(lo / step) * step, max = Math.max(Math.ceil(hi / step) * step, min + step);
  return {min, max, guides: Array.from({length: Math.round((max - min) / step) + 1}, (_, i) => max - i * step)};
};
const smooth = (p) => { // zelfde vloeiende lijn als charts.js: nooit voorbij de meetpunten
  if (p.length < 2) return '';
  const d = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0]));
  const m = p.map((_, i) => (i === 0 ? d[0] : i === d.length ? d[i - 1] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return p.slice(1).reduce((o, q, i) => { const w = (q[0] - p[i][0]) / 3; return o + `C${(p[i][0] + w).toFixed(1)} ${(p[i][1] + m[i] * w).toFixed(1)} ${(q[0] - w).toFixed(1)} ${(q[1] - m[i + 1] * w).toFixed(1)} ${q[0].toFixed(1)} ${q[1].toFixed(1)}`; }, `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`);
};
let count = 0;
const frame = (el, label, guides, text) => {
  const W = Math.max(200, el.clientWidth), H = Math.max(110, el.clientHeight), left = Math.max(...guides.map((g) => text(g).length)) * 6.4 + 10;
  const svg = s('svg', {class: 'chart', role: 'img', 'aria-label': label, viewBox: `0 0 ${W} ${H}`, fill: 'none'});
  el.replaceChildren(svg);
  return {svg, W, H, left, top: 10, bottom: H - 26, right: W - 8};
};
// Aanwijzen met muis of vinger: toont datum en waarde van het dichtstbijzijnde punt
const probe = (el, f, xs, text) => {
  const mark = s('path', {class: 'marker', d: '', visibility: 'hidden'}), tip = h('div', 'tip'); tip.hidden = true;
  f.svg.append(mark); el.append(tip);
  const move = (e) => {
    const px = ((e.clientX - f.svg.getBoundingClientRect().left) * f.W) / f.svg.getBoundingClientRect().width;
    const i = xs.reduce((b, x, k) => (Math.abs(x - px) < Math.abs(xs[b] - px) ? k : b), 0), [a, b] = text(i);
    tip.replaceChildren(a + '  ', h('span', 'number', b)); tip.hidden = false;
    mark.setAttribute('d', `M${xs[i]} ${f.top}V${f.bottom}`); mark.setAttribute('visibility', 'visible');
    tip.style.left = Math.max(0, Math.min(f.W - tip.offsetWidth, xs[i] - tip.offsetWidth / 2)) + 'px';
  };
  const off = () => { tip.hidden = true; mark.setAttribute('visibility', 'hidden'); };
  f.svg.addEventListener('pointermove', move); f.svg.addEventListener('pointerdown', move); f.svg.addEventListener('pointerleave', off); f.svg.addEventListener('pointercancel', off);
};
const line = (el, {dates, values, naam, eenheid = '', fmt = 'd0', span = 0, weekly = false}) => {
  const sc = scale(values, span), f = frame(el, `${naam} van ${when(dates[0])} tot ${when(dates[dates.length - 1])}: van ${F.d1.format(values[0])} naar ${F.d1.format(values[values.length - 1])} ${eenheid}`.trim(), sc.guides, (g) => F.d0.format(g));
  const n = values.length, x = (i) => (n < 2 ? f.right - 8 : f.left + 8 + (i * (f.right - f.left - 16)) / (n - 1)), y = (v) => f.bottom - ((v - sc.min) / (sc.max - sc.min)) * (f.bottom - f.top);
  const id = 'lijn-' + ++count, grad = s('linearGradient', {id, gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0, y1: f.top, y2: f.bottom});
  [0.22, 0.33, 0.45, 0.57, 0.69].forEach((o, i) => grad.append(s('stop', {offset: o, style: `stop-color: var(--trend-${i + 1})`})));
  const defs = s('defs', {}); defs.append(grad); f.svg.append(defs);
  sc.guides.forEach((g) => f.svg.append(s('path', {class: 'grid', d: `M${f.left} ${y(g)}H${f.right}`}), s('text', {class: 'axis', x: 0, y: y(g) + 3.5}, F.d0.format(g))));
  const pts = values.map((v, i) => [x(i), y(v)]);
  f.svg.append(s('path', {d: smooth(pts), stroke: `url(#${id})`, 'stroke-width': 1.5, 'stroke-linecap': 'round'}));
  const few = n <= 8;
  if (few) pts.forEach(([a, b], i) => f.svg.append(s('circle', {class: 'dot', cx: a, cy: b, r: 3}), s('text', {class: 'value', x: a, y: b < f.top + 22 ? b + 20 : b - 10, 'text-anchor': 'middle'}, F[fmt].format(values[i]))));
  else f.svg.append(s('circle', {class: 'dot', cx: pts[n - 1][0], cy: pts[n - 1][1], r: 3.5}));
  const slots = few ? n : Math.max(2, Math.min(6, Math.floor((f.right - f.left) / 78))), every = few ? 1 : (n - 1) / slots;
  for (let k = 0; k < (few ? n : slots); k++) { const i = Math.round(k * every); if (few || i < n - 1) f.svg.append(s('text', {class: few && i === n - 1 ? 'now' : '', x: x(i), y: f.H - 6, 'text-anchor': k === 0 && !few ? 'start' : 'middle'}, few ? weekday(dates[i]) : when(dates[i]))); }
  if (!few) f.svg.append(s('text', {class: 'now', x: f.right, y: f.H - 6, 'text-anchor': 'end'}, weekly ? 'Nu' : when(dates[n - 1])));
  probe(el, f, pts.map((q) => q[0]), (i) => [(weekly ? 'Week van ' : '') + when(dates[i]), F[fmt].format(values[i]) + (eenheid ? ' ' + eenheid : '')]);
};
// Staven van onder naar boven, of zwevend tussen twee waarden
const bars = (el, {items, guides, text, label, flip = false, tip}) => {
  const f = frame(el, label, guides, text), lo = Math.min(...guides), hi = Math.max(...guides), y = (v) => { const q = (v - lo) / (hi - lo); return flip ? f.top + q * (f.bottom - f.top) : f.bottom - q * (f.bottom - f.top); };
  guides.forEach((g) => f.svg.append(s('path', {class: 'grid', d: `M${f.left} ${y(g)}H${f.right}`}), s('text', {class: 'axis', x: 0, y: y(g) + 3.5}, text(g))));
  const slot = (f.right - f.left) / items.length, w = Math.min(26, slot * 0.52), xs = items.map((_, i) => f.left + slot * (i + 0.5));
  items.forEach((it, i) => {
    if (it.to != null) { const a = y(it.from), b = y(it.to), top = Math.min(a, b), H = Math.max(2, Math.abs(a - b)); f.svg.append(s('rect', {x: xs[i] - w / 2, y: top, width: w, height: H, rx: Math.min(4, H / 2), style: `fill: ${it.color}`})); if (it.value) f.svg.append(s('text', {class: 'value', x: xs[i], y: top - 6, 'text-anchor': 'middle'}, it.value)); }
    f.svg.append(s('text', {class: i === items.length - 1 ? 'now' : '', x: xs[i], y: f.H - 6, 'text-anchor': 'middle'}, it.label));
  });
  probe(el, f, xs, (i) => tip(items[i]));
};

dash.draw('mini', (el) => {
  const key = el.dataset.metric, m = M[key], week = Number(el.dataset.days) > 60 && key !== 'fitness';
  const list = rows(week ? 'weekreeks' : 'dagreeks').filter((r) => r[key] != null).slice(week || key === 'fitness' ? 0 : -Number(el.dataset.days));
  chart(el, ['dagreeks', 'weekreeks'], () => list.length > 2, () => line(el, {dates: list.map((r) => r.date), values: list.map((r) => r[key]), ...m, weekly: week}));
});
dash.draw('herstelweek', (el) => {
  const list = rows('herstelPerDag').slice(-7);
  chart(el, ['herstelPerDag'], () => list.some((r) => r.herstel != null), () => bars(el, {
    items: list.map((r) => ({date: r.date, label: weekday(r.date), from: 0, to: r.herstel, color: band(r.herstel), value: r.herstel == null ? '' : r.herstel + '%'})), guides: [Math.max(100, Math.ceil(Math.max(...list.map((r) => r.herstel || 0)) / 50) * 50), 50, 0],
    text: (g) => String(g), label: 'Herstel per dag: ' + list.map((r) => weekday(r.date) + ' ' + show(r.herstel, 'd0') + ' procent').join(', '), tip: (it) => [when(it.date), it.value || '—'],
  }));
});
dash.draw('belastingweek', (el) => {
  const list = rows('belastingTot').slice(-7), sc = scale([0, ...list.map((r) => r.load), 60]);
  chart(el, ['belastingTot'], () => list.length > 2, () => bars(el, {
    items: list.map((r) => ({date: r.date, label: weekday(r.date), from: 0, to: r.load || null, color: 'var(--strain)', value: r.load ? F.d0.format(r.load) : ''})), guides: sc.guides, text: (g) => F.d0.format(g),
    label: 'Belasting per dag: ' + list.map((r) => weekday(r.date) + ' ' + F.d0.format(r.load)).join(', '), tip: (it) => [when(it.date), it.value || 'Geen training'],
  }));
});
dash.draw('ritme', (el) => {
  const min = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)), clock = (v) => String((((v / 60) % 24) + 24) % 24).padStart(2, '0') + ':00';
  const list = rows('slaaptijden').slice(-7).map((r) => { const to = min(r.wakeTime); let from = min(r.bedtime); if (from > to) from -= 1440; return {...r, from, to}; });
  chart(el, ['slaaptijden'], () => list.length > 2, () => {
    const lo = Math.floor(Math.min(...list.map((r) => r.from)) / 180) * 180, hi = Math.ceil(Math.max(...list.map((r) => r.to)) / 180) * 180;
    bars(el, {items: list.map((r) => ({...r, label: weekday(r.date), color: 'var(--sleep)'})), guides: Array.from({length: (hi - lo) / 180 + 1}, (_, i) => lo + i * 180), text: clock, flip: true, label: 'Bed- en opstaantijd: ' + list.map((r) => `${weekday(r.date)} ${r.bedtime} tot ${r.wakeTime}`).join(', '), tip: (it) => [weekday(it.date), it.bedtime + ' tot ' + it.wakeTime]});
  });
});
dash.draw('week', (el) => {
  const list = rows('weekopbouw');
  chart(el, ['weekopbouw'], () => list.length > 1, () => {
    const now = list[list.length - 1];
    Charts.strain(el, {label: 'Trainingsminuten deze week: ' + F.d0.format(now.minuten) + '. Doel 150 tot 300.', done: list.map((r) => [r.dag, r.minuten]), target: [150, 300], start: 0, end: 7, max: Math.max(330, now.minuten * 1.1), labels: now.dag === 7 ? ['ma', '', 'Nu'] : ['ma', 'Nu', now.dag === 6 ? '' : 'zo']});
  });
});
dash.draw('fasebalk', (el) => {
  const r = rows('laatsteNacht')[0], min = (t) => { const [a, b] = t.split(':').map(Number); return a * 60 + b; };
  el.replaceChildren(...(r && r.rem ? [['rem', '--rem'], ['licht', '--light'], ['diep', '--deep']].map(([k, c]) => { const q = h('span'); q.style.cssText = `--color: var(${c}); flex: ${min(r[k])}`; return q; }) : []));
});
dash.draw('tempo', (el) => {
  const v = rows('tempo')[0]?.tempo; el.replaceChildren(); if (v == null) return;
  const W = Math.max(200, el.clientWidth), x = (t) => 4 + ((t + 1) / 4) * (W - 8), svg = s('svg', {class: 'chart', width: W, height: 74, role: 'img', 'aria-label': `Tempo ${F.d1.format(v)}x op een schaal van -1 tot 3. Bij 1 loop je gelijk met de kalender.`});
  for (let i = 0; i <= 80; i++) { const t = -1 + i / 20, hot = (t >= 1 && t <= v) || (t <= 1 && t >= v); svg.append(s('path', {d: `M${x(t)} ${i % 20 ? 32 : 28}V${i % 20 ? 48 : 52}`, style: `stroke: var(${hot ? (v > 1 ? '--recovery-mid' : '--action') : '--track'})`, 'stroke-width': 1.5})); }
  svg.append(s('path', {d: `M${x(v)} 24V56`, style: 'stroke: var(--text)', 'stroke-width': 2.5, 'stroke-linecap': 'round'}), s('text', {class: 'value', x: Math.max(16, Math.min(W - 16, x(v))), y: 14, 'text-anchor': 'middle', style: 'font-size: 16px'}, F.d1.format(v) + 'x'));
  [[-1, '-1x', 'start'], [1, '1x', 'middle'], [3, '3x', 'end']].forEach(([t, k, a]) => svg.append(s('text', {class: 'axis', x: x(t), y: 72, 'text-anchor': a}, k)));
  svg.append(s('text', {x: 0, y: 14}, 'Langzaam'), s('text', {x: W, y: 14, 'text-anchor': 'end'}, 'Snel')); el.append(svg);
});

/* ---------- lijsten ---------- */
const arrow = (r) => { const el = s('svg', {class: 'arrow ' + r.stand, viewBox: '0 0 10 8', role: 'img', 'aria-label': {goed: 'gunstig', letop: 'ongunstig', gelijk: 'normaal'}[r.stand]}); el.append(s('path', {d: r.pijl === 'op' ? 'M5 0 10 8H0Z' : r.pijl === 'neer' ? 'M0 0H10L5 8Z' : 'M0 3H10V5H0Z'})); return el; };
const metric = (r) => {
  const m = M[r.id], deel = r.id in SHARE, a = h('a', 'metric', icon(m.icon), h('span', 'label', deel ? SHARE[r.id] : m.naam)), fmt = deel ? 'd0' : m.fmt, unit = deel ? '%' : m.eenheid;
  a.href = '#' + (m.naar || 'trends'); if (!m.naar) a.dataset.trend = r.id;
  a.append(h('span', 'values', number(show(r.nu, fmt), r.nu == null ? '' : unit), h('span', 'base', show(r.basis, r.id === 'leeftijd' ? 'd0' : fmt))), arrow(r));
  return a;
};
const list = (el, source, items, make, empty) => {
  const st = dash.data(source).status; if (st === 'loading') return;
  el.replaceChildren(...(items.length ? items.map(make) : [h('p', 'muted', st === 'error' ? 'Dit kon niet laden.' : empty)]));
};
dash.draw('overzicht', (el) => list(el, 'overzicht', rows('overzicht'), metric, 'Nog te weinig data.'));
dash.draw('bijdrage', (el) => { const ids = el.dataset.ids.split(' '); list(el, 'overzicht', ids.map((id) => first('overzicht', 'id', id)).filter(Boolean), metric, 'Nog te weinig data.'); });
dash.draw('vitals', (el) => list(el, 'normaal', rows('normaal'), (r) => {
  const m = M[r.metric], box = h('div', 'vital', icon(m.icon), h('span', 'label', m.naam), number(show(r.nu, m.fmt), r.nu == null ? '' : m.eenheid));
  if (r.nu == null) { box.append(h('span', 'muted', 'Nog te weinig metingen voor je normaal')); return box; }
  const sd = r.hoog - r.midden || 1, at = (v) => Math.max(2, Math.min(98, 50 + ((v - r.midden) / (sd * 3)) * 50)), range = h('span', 'range'), i = h('i'), b = h('b', r.let_op ? 'warn' : '');
  i.style.left = at(r.laag) + '%'; i.style.right = 100 - at(r.hoog) + '%'; b.style.left = at(r.nu) + '%'; range.append(i, b);
  box.append(range, h('span', 'muted', h('span', '', r.status === 'normaal' ? 'Normaal' : r.status === 'lager' ? 'Lager dan normaal' : 'Hoger dan normaal'), h('span', '', F[m.fmt].format(r.laag) + ' tot ' + F[m.fmt].format(r.hoog))));
  return box;
}, 'Nog te weinig data.'));

const SPORT = {RUNNING: ['Hardlopen', 'loop'], TRAIL_RUNNING: ['Trailrun', 'loop'], VIRTUAL_RUN: ['Loopband', 'loop'], CYCLING: ['Fietsen', 'fiets'], VIRTUAL_RIDE: ['Virtueel fietsen', 'fiets'], GRAVEL_RIDE: ['Gravel', 'fiets'], MOUNTAIN_BIKE_RIDE: ['Mountainbike', 'fiets'], SWIMMING: ['Zwemmen', 'zwem'], STRENGTH: ['Kracht', 'kracht'], WEIGHT_TRAINING: ['Kracht', 'kracht'], WORKOUT: ['Workout', 'kracht'], WALK: ['Wandelen', 'stappen'], HIKING: ['Hiken', 'stappen'], SOCCER: ['Voetbal', 'sport'], TRIATHLON: ['Triatlon', 'loop'], OTHER: ['Overig', 'sport']};
const pill = (color, ic, value, naam, sub, times) => { const tag = h('span', 'tag', icon(ic), number(value)); tag.style.setProperty('--color', `var(${color})`); return h('div', 'pill', tag, h('span', 'label name', naam, sub ? h('span', 'muted', sub) : ''), h('span', 'times', ...times.map((t) => h('span', '', t)))); };
const training = (r, metDatum) => { const [naam, ic] = SPORT[r.sport] || [r.sport, 'sport']; return pill('--strain', ic, show(r.load, 'd0'), r.name || naam, [naam, r.distanceKm ? F.d1.format(r.distanceKm) + ' km' : '', r.avgHeartRate ? r.avgHeartRate + ' bpm' : ''].filter(Boolean).join(', '), [metDatum ? when(r.date) : (r.start || '').slice(11, 16), show(r.movingMinutes, 'd0') + ' min']); };
dash.draw('vandaag', (el) => {
  if (dash.data('activiteitenLijst').status === 'loading' || dash.data('laatsteNacht').status === 'loading') return;
  const d = days()[chosen()], n = rows('laatsteNacht')[0], items = rows('activiteitenLijst').filter((r) => r.date === d).map((r) => training(r));
  if (n && n.date === d) items.push(pill('--sleep', 'maan', n.duur, 'Slaap', '', n.tijden ? n.tijden.split(' tot ') : []));
  if (!rows('activiteitenLijst').some((r) => r.date === d)) items.push(h('p', 'muted', dash.data('activiteitenLijst').status === 'error' ? 'Je trainingen konden niet laden.' : 'Geen training op deze dag.'));
  el.replaceChildren(...items);
});
dash.draw('trainingen', (el) => list(el, 'activiteitenLijst', rows('activiteitenLijst').slice(0, 10), (r) => training(r, true), 'Geen trainingen in de laatste 12 weken.'));
const line2 = (title, muted, value, unit) => h('div', 'row', h('span', '', title, h('span', 'muted', muted)), number(value, unit));
dash.draw('versnellers', (el) => list(el, 'versnellers', rows('versnellers'), (r) => line2(r.actie, r.hoe, F.s1.format(r.winst), 'x'), 'Alle metingen zitten op hun best.'));
const NORM = {HR_REST: ['bpm', 'd0'], VO2MAX: ['', 'd1'], DAILY_STEPS: ['', 'd0'], SLEEP_DURATION: ['uur', 'd1'], TRAINING: ['min per week', 'd0'], REGELMAAT: ['', 'd0']};
dash.draw('normen', (el) => list(el, 'leeftijdseffect', rows('leeftijdseffect'), (r) => line2(r.naam, [show(r.halfjaar, NORM[r.metric][1]), NORM[r.metric][0]].filter(Boolean).join(' ') + ', norm ' + F[Number.isInteger(r.norm) ? 'd0' : 'd1'].format(r.norm), show(r.jaren, 's1'), 'jaar'), 'Nog te weinig data.'));

/* ---------- trends ---------- */
const trendKey = () => (M[dash.params().metric] ? dash.params().metric : 'HRV_LAST_NIGHT_AVG'), period = () => Number(dash.params().periode) || 30;
dash.onData(() => {
  all('[data-metric][aria-pressed]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.metric === trendKey())));
  all('[data-period]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.period) === period())));
});
all('button[data-metric]').forEach((b) => b.addEventListener('click', () => dash.setParams({metric: b.dataset.metric})));
all('[data-period]').forEach((b) => b.addEventListener('click', () => dash.setParams({periode: Number(b.dataset.period)})));
dash.draw('trendnaam', (el) => { el.textContent = M[trendKey()].naam; });
dash.draw('trendwaarde', (el) => { const c = rows('trendcijfers')[0], m = M[trendKey()]; el.replaceChildren(show(c?.gemiddeld, m.fmt), ...(c?.gemiddeld != null && m.eenheid ? [m.eenheid === '%' ? '' : ' ', h('small', '', m.eenheid)] : [])); });
dash.draw('trendsub', (el) => { const c = rows('trendcijfers')[0]; el.textContent = c?.van ? `Gemiddeld per dag, ${when(c.van)} tot ${when(c.tot)}` : '—'; });
dash.draw('trendcijfers', (el) => {
  const c = rows('trendcijfers')[0], m = M[trendKey()]; if (!c) return;
  el.replaceChildren(...[['Hoogste dag', c.hoogst], ['Laagste dag', c.laagst], ['Periode ervoor', c.vorige]].map(([t, v]) => h('div', '', h('span', 'muted', t), number(show(v, m.fmt), v == null ? '' : m.eenheid))));
});
dash.draw('trendlijn', (el) => {
  const key = trendKey(), p = period(), week = p > 60, src = rows(week ? 'weekreeks' : 'dagreeks'), end = src.length ? utc(src[src.length - 1].date) : 0;
  const l = src.filter((r) => r[key] != null && (week || (end - utc(r.date)) / DAY < p));
  chart(el, ['dagreeks', 'weekreeks'], () => l.length > 1, () => line(el, {dates: l.map((r) => r.date), values: l.map((r) => r[key]), ...M[key], weekly: week}));
});

/* ---------- schermen ---------- */
const TABS = ['home', 'gezondheid', 'trends', 'uitleg'], SCREENS = [...TABS, 'slaap', 'herstel', 'belasting', 'leeftijd'];
let current = 'home', parent = 'home';
const place = {};
const scroller = () => { let el = document.getElementById('app'); while (el && el !== document.body) { const o = getComputedStyle(el).overflowY; if ((o === 'auto' || o === 'scroll') && el.scrollHeight > el.clientHeight) return el; el = el.parentElement; } return document.scrollingElement; };
const open = (id, go, back) => {
  if (go) place[current] = scroller()?.scrollTop || 0;
  if (TABS.includes(id)) parent = id; else if (TABS.includes(current) && go) parent = current;
  current = id;
  all('.app > .page').forEach((p) => { p.hidden = p.id !== id; });
  all('.app').forEach((a) => a.classList.toggle('in-detail', !TABS.includes(id)));
  all('.tabs a').forEach((a) => (a.hash === '#' + (TABS.includes(id) ? id : parent) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  if (!go) return;
  if (dash.setLink) dash.setLink(id);
  const sc = scroller(); if (sc) sc.scrollTop = back ? place[id] || 0 : 0;
  document.getElementById(id)?.focus({preventScroll: true});
};
document.getElementById('app')?.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const id = a.hash.slice(1); if (!SCREENS.includes(id)) return;
  e.preventDefault();
  if (a.dataset.trend) dash.setParams({metric: a.dataset.trend});
  const back = 'back' in a.dataset; open(back ? parent : id, true, back);
  const note = a.dataset.open && document.getElementById(a.dataset.open); if (note) { note.open = true; note.scrollIntoView({block: 'start'}); }
});
const fromLink = () => { const id = location.hash.slice(1); if (id === 'vandaag') open('home'); else if (SCREENS.includes(id) && id !== current) open(id); };
addEventListener('hashchange', fromLink); fromLink();
// Afdrukken: alle schermen onder elkaar
let before = null;
addEventListener('beforeprint', () => { before ??= current; all('.app > .page').forEach((p) => { p.hidden = false; }); });
addEventListener('afterprint', () => { if (before) open(before); before = null; });
