// Schermen, cijfers en grafieken. Kleuren, fonts en onderdelen komen uit style.css.
const all = (q, el = document) => [...el.querySelectorAll(q)];
const nf = (d, sign) => new Intl.NumberFormat('nl-NL', {minimumFractionDigits: d, maximumFractionDigits: d, signDisplay: sign ? 'exceptZero' : 'auto'});
const F = {d0: nf(0), d1: nf(1), s0: nf(0, true), s1: nf(1, true), uur: {format: (v) => { const m = Math.round(v * 60); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); }}};
const DAY = 864e5, utc = (s) => new Date(s + 'T00:00:00Z');
const datums = new Map();
const when = (s, o = {day: 'numeric', month: 'short'}) => { const k = Object.entries(o).join(); let m = datums.get(k); if (!m) datums.set(k, m = {f: new Intl.DateTimeFormat('nl-NL', {...o, timeZone: 'UTC'}), w: new Map()}); let v = m.w.get(s); if (v == null) m.w.set(s, v = m.f.format(utc(s)).replace('.', '')); return v; };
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
const naar = (a, href, extra = {}) => { a.href = '#' + href; Object.assign(a.dataset, extra); return a; };
const number = (text, unit) => h('span', 'number', text, unit && unit !== '%' ? ' ' : '', unit ? h('small', '', unit) : '');

// Welke metingen er zijn, met naam, eenheid en opmaak
const M = {
  EFFICIENTIE: {naam: 'Efficiëntie', eenheid: '%', fmt: 'd0', icon: 'meter'},
  INSPANNING: {naam: 'Belasting', eenheid: '', fmt: 'd1', icon: 'staven'},
  VOLUME: {naam: 'Krachtvolume', eenheid: 'kg', fmt: 'd0', icon: 'staven'},
  INBED: {naam: 'Tijd in bed', eenheid: 'uur', fmt: 'uur', icon: 'klok'},
  TEKORT: {naam: 'Slaaptekort', eenheid: 'uur', fmt: 'uur', icon: 'maan'},
  HR_NACHT: {naam: 'Nachthartslag', eenheid: 'bpm', fmt: 'd0', icon: 'hart'},
  HR_EERSTE: {naam: 'Eerste uur slaap', eenheid: 'bpm', fmt: 'd0', icon: 'hart'},
  SLAAPSTRESS: {naam: 'Stress in je slaap', eenheid: 'van 3', fmt: 'd1', icon: 'stress'},
  DAILY_CALORIES: {naam: 'Calorieën', eenheid: 'kcal', fmt: 'd0', icon: 'staven'},
  HR_AVG_DAILY: {naam: 'Gemiddelde hartslag', eenheid: 'bpm', fmt: 'd0', icon: 'hart'},
  GEHAALD: {naam: 'Geslapen tegenover nodig', eenheid: '%', fmt: 'd0', icon: 'maan'},
  HRV_LAST_NIGHT_AVG: {naam: 'HRV', eenheid: 'ms', fmt: 'd0', icon: 'puls'},
  HR_REST: {naam: 'Rusthartslag', eenheid: 'bpm', fmt: 'd0', icon: 'hart'},
  herstel: {naam: 'Herstel', eenheid: '%', fmt: 'd0', icon: 'puls'},
  SLEEP_DURATION: {naam: 'Slaapduur', eenheid: 'uur', fmt: 'uur', icon: 'maan'},
  SLEEP_SCORE: {naam: 'Slaapscore', eenheid: '%', fmt: 'd0', icon: 'maan'},
  rem: {naam: 'REM-slaap', eenheid: 'uur', fmt: 'uur', icon: 'maan'},
  diep: {naam: 'Diepe slaap', eenheid: 'uur', fmt: 'uur', icon: 'maan'},
  fitness: {naam: 'Fitheid', eenheid: '', fmt: 'd1', icon: 'trend'},
  fatigue: {naam: 'Vermoeidheid', eenheid: '', fmt: 'd1', icon: 'staven'},
  form: {naam: 'Vorm', eenheid: '', fmt: 's1', icon: 'staven'},
  load: {naam: 'Belasting', eenheid: '', fmt: 'd0', icon: 'staven'},
  DAILY_STEPS: {naam: 'Stappen', eenheid: '', fmt: 'd0', icon: 'stappen'},
  VO2MAX: {naam: 'VO2max', eenheid: '', fmt: 'd1', icon: 'meter', span: 5},
  TRAINING: {naam: 'Training', eenheid: 'min', fmt: 'd0', icon: 'loop'},
  REGELMAAT: {naam: 'Slaapritme', eenheid: '', fmt: 'd0', icon: 'klok'},
  RESPIRATION_RATE_AVG: {naam: 'Ademhaling', eenheid: 'per min', fmt: 'd1', icon: 'adem'},
  leeftijd: {naam: 'Lichaamsleeftijd', eenheid: 'jaar', fmt: 'd1', icon: 'zand', naar: 'leeftijd'},
};
const SHARE = {rem: 'REM-aandeel', diep: 'Diep aandeel'}; // in het overzicht als deel van je slaap

/* ---------- ringen, tegels en doelen ---------- */
const first = (id, key, value) => rows(id).find((r) => r[key] === value);
const band = (v) => (v >= 67 ? 'var(--recovery-high)' : v >= 34 ? 'var(--recovery-mid)' : 'var(--recovery-low)');
const RING = {
  slaap: () => [first('ringen', 'ring', 'slaap')?.waarde, 'var(--sleep)'],
  belasting: () => { const v = first('ringen', 'ring', 'belasting')?.waarde; return [v == null ? null : (100 * v) / 21, 'var(--strain)']; },
  herstel: () => { const v = first('ringen', 'ring', 'herstel')?.waarde; return [v, band(v)]; },
  leeftijd: () => [rows('lichaamsleeftijd')[0]?.ring, 'var(--recovery)'],
};
dash.onData(() => {
  all('[data-ring]').forEach((el) => {
    const [v, color] = RING[el.dataset.ring](); el.classList.toggle('geen', v == null);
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
  const now = dagVan(0), ago = Math.round((utc(now) - utc(d)) / DAY);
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
  const vooraf = dash.maten?.get(el), W = Math.max(200, vooraf ? vooraf[0] : el.clientWidth), H = Math.max(110, vooraf ? vooraf[1] : el.clientHeight), left = 42; // vast, zodat elke grafiek op dezelfde lijn begint
  const svg = s('svg', {class: 'chart', role: 'img', 'aria-label': label, viewBox: `0 0 ${W} ${H}`, fill: 'none'});
  el.replaceChildren(svg);
  return {svg, W, H, left, top: 10, bottom: H - 26, right: W};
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
const bars = (el, {items, guides, text, label, flip = false, tip, breed = 26}) => {
  const f = frame(el, label, guides, text), lo = Math.min(...guides), hi = Math.max(...guides), y = (v) => { const q = (v - lo) / (hi - lo); return flip ? f.top + q * (f.bottom - f.top) : f.bottom - q * (f.bottom - f.top); };
  guides.forEach((g) => f.svg.append(s('path', {class: 'grid', d: `M${f.left} ${y(g)}H${f.right}`}), s('text', {class: 'axis', x: 0, y: y(g) + 3.5}, text(g))));
  const slot = (f.right - f.left) / items.length, w = Math.min(breed, slot * 0.52), xs = items.map((_, i) => f.left + slot * (i + 0.5));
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
    Charts.strain(el, {label: 'Trainingsminuten deze week: ' + F.d0.format(now.minuten) + `. Doel ${persoon.trainDoel()} tot ${persoon.trainMax()}.`, done: list.map((r) => [r.dag, r.minuten]), target: [persoon.trainDoel(), persoon.trainMax()], start: 0, end: 7, max: Math.max(1.1 * persoon.trainMax(), now.minuten * 1.1), labels: now.dag === 7 ? ['ma', '', 'Nu'] : ['ma', 'Nu', now.dag === 6 ? '' : 'zo']});
  });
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
  a.href = '#' + (m.naar || 'trend'); if (!m.naar) a.dataset.trend = r.id;
  a.append(h('span', 'values', number(r.id === 'leeftijd' && rows('lichaamsleeftijd')[0]?.onder ? '<18' : show(r.nu, fmt), r.nu == null ? '' : unit), h('span', 'base', show(r.basis, r.id === 'leeftijd' ? 'd0' : fmt))), arrow(r));
  return a;
};
const list = (el, source, items, make, empty) => {
  const st = dash.data(source).status; if (st === 'loading') return;
  el.replaceChildren(...(items.length ? items.map(make) : [h('p', 'muted', st === 'error' ? 'Dit kon niet laden.' : empty)]));
};
dash.draw('overzicht', (el) => list(el, 'overzicht', rows('overzicht'), metric, 'Nog te weinig data.'));
dash.draw('bijdrage', (el) => { const ids = el.dataset.ids.split(' '); list(el, 'overzicht', ids.map((id) => first('overzicht', 'id', id)).filter(Boolean), metric, 'Nog te weinig data.'); });
dash.draw('vitals', (el) => list(el, 'normaal', rows('normaal'), (r) => {
  const m = M[r.metric], box = naar(h('a', 'vital', icon(m.icon), h('span', 'label', m.naam), number(show(r.nu, m.fmt), r.nu == null ? '' : m.eenheid)), 'trend', {trend: r.metric});
  if (r.nu == null) { box.append(h('span', 'muted', 'Nog te weinig metingen voor je normaal')); return box; }
  const sd = r.hoog - r.midden || 1, at = (v) => Math.max(2, Math.min(98, 50 + ((v - r.midden) / (sd * 3)) * 50)), range = h('span', 'range'), i = h('i'), b = h('b', r.let_op ? 'warn' : '');
  i.style.left = at(r.laag) + '%'; i.style.right = 100 - at(r.hoog) + '%'; b.style.left = at(r.nu) + '%'; range.append(i, b);
  box.append(range, h('span', 'muted', h('span', '', r.status === 'normaal' ? 'Normaal' : r.status === 'lager' ? 'Lager dan normaal' : 'Hoger dan normaal'), h('span', '', F[m.fmt].format(r.laag) + ' tot ' + F[m.fmt].format(r.hoog))));
  return box;
}, 'Nog te weinig data.'));

const SPORT = {RUNNING: ['Hardlopen', 'loop'], TRAIL_RUNNING: ['Trailrun', 'loop'], VIRTUAL_RUN: ['Loopband', 'loop'], CYCLING: ['Fietsen', 'fiets'], VIRTUAL_RIDE: ['Virtueel fietsen', 'fiets'], GRAVEL_RIDE: ['Gravel', 'fiets'], MOUNTAIN_BIKE_RIDE: ['Mountainbike', 'fiets'], SWIMMING: ['Zwemmen', 'zwem'], STRENGTH: ['Kracht', 'kracht'], WEIGHT_TRAINING: ['Kracht', 'kracht'], WORKOUT: ['Workout', 'kracht'], WALK: ['Wandelen', 'stappen'], HIKING: ['Hiken', 'stappen'], SOCCER: ['Voetbal', 'sport'], TRIATHLON: ['Triatlon', 'loop'], OTHER: ['Overig', 'sport']};
const pill = (color, ic, value, naam, sub, times) => { const tag = h('span', 'tag', icon(ic), number(value)); tag.style.setProperty('--color', `var(${color})`); return h('a', 'pill', tag, h('span', 'label name', naam, sub ? h('span', 'muted', sub) : ''), h('span', 'times', ...times.map((t) => h('span', '', t)))); };
const training = (r, metDatum) => { const [naam, ic] = SPORT[r.sport] || [r.sport, 'sport']; return naar(pill('--strain', ic, r.load == null ? '—' : F.d1.format(inspanning(telLoad(r))), r.name || naam, [naam, r.distanceKm ? F.d1.format(r.distanceKm) + ' km' : '', r.avgHeartRate ? r.avgHeartRate + ' bpm' : ''].filter(Boolean).join(', '), [metDatum ? when(r.date) : (r.start || '').slice(11, 16), show(r.movingMinutes, 'd0') + ' min']), 'training', {training: r.eventId}); };
dash.draw('vandaag', (el) => {
  if (dash.data('activiteitenLijst').status === 'loading' || dash.data('laatsteNacht').status === 'loading') return;
  const d = days()[chosen()], n = rows('laatsteNacht')[0], items = rows('activiteitenLijst').filter((r) => r.date === d).map((r) => training(r));
  if (n && n.date === d) items.push(naar(pill('--sleep', 'maan', n.duur, 'Slaap', '', n.tijden ? n.tijden.split(' tot ') : []), 'slaap'));
  if (!rows('activiteitenLijst').some((r) => r.date === d)) items.push(h('p', 'muted', dash.data('activiteitenLijst').status === 'error' ? 'Je trainingen konden niet laden.' : 'Geen training op deze dag.'));
  el.replaceChildren(...items);
});
dash.draw('trainingen', (el) => list(el, 'activiteitenLijst', rows('activiteitenLijst').slice(0, 10), (r) => training(r, true), 'Geen trainingen in de laatste 12 weken.'));
const line2 = (title, muted, value, unit) => h('div', 'row', h('span', '', title, h('span', 'muted', muted)), number(value, unit));
dash.draw('versnellers', (el) => list(el, 'versnellers', rows('versnellers'), (r) => line2(r.actie, r.hoe, F.s1.format(r.winst), 'x'), 'Alle metingen zitten op hun best.'));
const NORM = {HR_REST: ['bpm', 'd0'], VO2MAX: ['', 'd1'], DAILY_STEPS: ['', 'd0'], SLEEP_DURATION: ['uur', 'd1'], ZONE13: ['min per week', 'd0'], ZONE45: ['min per week', 'd0'], KRACHT: ['min per week', 'd0'], VETVRIJ: ['%', 'd0'], REGELMAAT: ['', 'd0']};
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
dash.draw('trendsub', (el) => { const c = rows('trendcijfers')[0]; el.textContent = c?.van ? `Gemiddeld per ${trendKey() === 'TRAINING' ? 'week' : 'dag'}, ${when(c.van)} tot ${when(c.tot)}` : '—'; });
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
// Detailschermen liggen als een stapel op een tabblad: pad is wat eronder ligt, parent het scherm waar Terug heen gaat
const TABS = ['home', 'gezondheid', 'trends', 'uitleg'], SCREENS = [...TABS, 'slaap', 'herstel', 'belasting', 'leeftijd', 'stress', 'trend', 'training', 'dagboek', 'dagvragen', 'invloed', 'gewoonte', 'rapport', 'dag', 'verslag', 'doelen', 'records', 'lopen', 'loopgroei', 'kalender', 'jaaroverzicht', 'sport', 'vergelijk'];
const OUDER = {leeftijd: 'gezondheid', stress: 'gezondheid', rapport: 'gezondheid', trend: 'trends', training: 'belasting', dagvragen: 'dagboek', gewoonte: 'invloed', verslag: 'trends', doelen: 'home', records: 'belasting', lopen: 'belasting', loopgroei: 'lopen', kalender: 'trends', jaaroverzicht: 'trends', sport: 'trends', vergelijk: 'trends'};
let current = 'home', parent = 'home', pad = [];
const place = {}, scroller = () => document.scrollingElement;
// In een browser hoort de terugknop bij de schermen; als app op het beginscherm is er geen terugknop
const metHistorie = !(navigator.standalone || matchMedia('(display-mode: standalone)').matches);
history.scrollRestoration = 'manual';
const toonScherm = (id) => {
  window.toonBalk?.();
  current = id; parent = pad[pad.length - 1] || id;
  all('.app > .page').forEach((p) => { p.hidden = p.id !== id; });
  document.getElementById('app').classList.toggle('in-detail', !TABS.includes(id)); document.getElementById('app').classList.remove('menu-komt');
  all('.tabs a').forEach((a) => (a.hash === '#' + (pad[0] || id) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
};
const open = (id, go, back) => {
  if (id === 'training' && !dash.params().training) id = 'belasting';
  if (id === 'sport' && !dash.params().sport) id = 'trends';
  if (id === 'vergelijk' && !dash.params().verga) id = 'trends';
  if (id === 'gewoonte' && !dash.params().gewoonte) id = 'invloed';
  const vorige = current; if (go) place[current] = Math.max(0, scroller().scrollTop);
  if (TABS.includes(id)) pad = [];
  else if (pad.includes(id)) pad = pad.slice(0, pad.indexOf(id));
  else if (!go) pad = [OUDER[id] || 'home'];
  else if (id !== current) pad = [...pad, current];
  toonScherm(id);
  const stand = {id, pad, metric: dash.params().metric, training: dash.params().training, gewoonte: dash.params().gewoonte, diep: history.state?.diep || 0};
  if (!go || !metHistorie || id === vorige) history.replaceState(stand, '', '#' + id);
  else if (back && stand.diep) history.back();
  else history.pushState({...stand, diep: stand.diep + 1}, '', '#' + id);
  if (!go) return;
  scroller().scrollTop = back ? place[id] || 0 : 0; window.krimp?.();
  document.getElementById(id)?.focus({preventScroll: true});
};
const doel = (a) => ('back' in a.dataset ? parent : a.hash.slice(1));
document.getElementById('app').addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const id = doel(a); if (!SCREENS.includes(id)) return;
  e.preventDefault();
  if (a.dataset.trend) dash.setParams({metric: a.dataset.trend});
  if (a.dataset.training) dash.setParams({training: Number(a.dataset.training)});
  if (a.dataset.sport) dash.setParams({sport: a.dataset.sport});
  if (a.dataset.vergelijk) dash.setParams({verga: Number(a.dataset.vergelijk) || a.dataset.vergelijk, vergb: null});
  if (a.dataset.gewoonte) dash.setParams({gewoonte: a.dataset.gewoonte});
  if (a.dataset.boekdag) dash.setParams({boekdag: a.dataset.boekdag});
  open(id, true, 'back' in a.dataset);
  const note = a.dataset.open && document.getElementById(a.dataset.open); if (note) { note.open = true; note.scrollIntoView({block: 'start'}); }
});
// Escape gaat ook terug
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented && !TABS.includes(current)) open(parent, true, true); });
const fromLink = () => { const id = location.hash.slice(1); if (id === 'vandaag') open('home'); else if (SCREENS.includes(id) && id !== current) open(id); };
addEventListener('popstate', (e) => {
  const t = e.state; if (!t || !SCREENS.includes(t.id)) { fromLink(); return; }
  if (t.id === current) { pad = t.pad; parent = pad[pad.length - 1] || current; return; }
  place[current] = Math.max(0, scroller().scrollTop); pad = t.pad;
  dash.setParams({metric: t.metric ?? dash.params().metric, training: t.training ?? dash.params().training, gewoonte: t.gewoonte ?? dash.params().gewoonte});
  toonScherm(t.id); scroller().scrollTop = place[t.id] || 0; window.krimp?.();
});
addEventListener('hashchange', fromLink); if (location.hash.length > 1) fromLink(); else history.replaceState({id: 'home', pad: [], diep: 0}, '');
// Afdrukken: alle schermen onder elkaar
let before = null;
addEventListener('beforeprint', () => { before ??= current; all('.app > .page').forEach((p) => { p.hidden = false; }); });
addEventListener('afterprint', () => { if (before) toonScherm(before); before = null; });

// Toerentellers: alleen voor metingen met duidelijke zones. De gekleurde boog toont welke waarden goed zijn.
(() => {
  const BLAUW = 'var(--sleep)', GROEN = 'var(--action)', GEEL = 'var(--recovery-mid)', ORANJE = 'var(--oranje)', HALF = 110;
  const one = (id, key, value) => first(id, key, value);
  // Eigen normaal: gemiddelde plus of min één standaardafwijking, op een schaal van drie
  const eigen = (metric, onder, boven) => () => {
    const r = one('normaal', 'metric', metric); if (!r || r.nu == null) return null;
    const sd = r.hoog - r.midden || 1, f = M[metric].fmt;
    return {v: r.nu, min: r.midden - 3 * sd, max: r.midden + 3 * sd, tekst: show(r.nu, f), eenheid: M[metric].eenheid, sub: `Normaal ${show(r.laag, f)} tot ${show(r.hoog, f)}`,
      zones: [[r.laag, onder, 'Lager'], [r.hoog, GROEN, 'Normaal'], [Infinity, boven, 'Hoger']]};
  };
  const METERS = {
    // Grenzen van Garmin: rust tot 25, laag tot 50, gemiddeld tot 75
    stress: () => { const v = one('gezondheid', 'metric', 'STRESS_AVERAGE')?.latest; return v == null ? null : {v, min: 0, max: 100, tekst: show(v, 'd0'), einden: ['0', '100'], sub: 'Daggemiddelde', zones: [[25, BLAUW, 'Rust'], [50, GROEN, 'Laag'], [75, GEEL, 'Gemiddeld'], [Infinity, ORANJE, 'Hoog']]}; },
    // Grenzen van OpenAthlete: -20 tot +25 is in balans
    vorm: () => { const v = rows('vorm')[0]?.form; return v == null ? null : {v, min: -50, max: 50, tekst: show(v, 's1'), einden: ['-50', '+50'], sub: 'Goed is -20 tot +25', zones: [[-20, ORANJE, 'Zwaar belast'], [25, GROEN, 'In balans'], [Infinity, BLAUW, 'Licht belast']]}; },
    hrv: eigen('HRV_LAST_NIGHT_AVG', ORANJE, BLAUW), rust: eigen('HR_REST', BLAUW, ORANJE),
  };
  const zone = (m) => m.zones.find((z) => m.v <= z[0]);
  const punt = (a, r) => { const t = (a * Math.PI) / 180; return [(100 + r * Math.sin(t)).toFixed(2), (100 - r * Math.cos(t)).toFixed(2)]; };
  const boog = (a, b, r) => `M${punt(a, r)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${punt(b, r)}`;
  // Kleur op één punt van de boog: rond een grens lopen de twee zones vloeiend in elkaar over
  const kleur = (m, v) => {
    const mix = (m.max - m.min) * 0.09;
    for (let i = 0; i < m.zones.length - 1; i++) {
      const d = (v - m.zones[i][0]) / mix;
      if (Math.abs(d) < 1) { const q = (d + 1) / 2, e = q * q * (3 - 2 * q); return `color-mix(in srgb, ${m.zones[i + 1][1]} ${(100 * e).toFixed(1)}%, ${m.zones[i][1]})`; }
    }
    return m.zones.find((z) => v <= z[0])[1];
  };
  let nr = 0;
  const bouw = (el, m) => {
    const id = 'staart-' + ++nr, svg = s('svg', {viewBox: '0 0 200 154', role: 'img'}), N = 92, stap = (2 * HALF) / N;
    const laag = (cls, r) => {
      const g = s('g', {class: cls});
      for (let i = -3; i < N + 3; i++) { const a = -HALF + i * stap, c = kleur(m, m.min + (Math.max(0.5, Math.min(N - 0.5, i + 0.5)) / N) * (m.max - m.min)); g.append(s('path', {d: boog(a, a + stap + 0.5, r), style: `stroke: ${c}`})); }
      return g;
    };
    const vorm = s('clipPath', {id: id + '-v'}), boogdeel = s('g', {'clip-path': `url(#${id}-v)`}); vorm.append(s('path', {d: `M${punt(-HALF, 88)}A88 88 0 1 1 ${punt(HALF, 88)}A4.8 4.8 0 0 1 ${punt(HALF, 78.4)}A78.4 78.4 0 1 0 ${punt(-HALF, 78.4)}A4.8 4.8 0 0 1 ${punt(-HALF, 88)}Z`})); boogdeel.append(laag('gloed', 83.2), laag('rand', 86.75));
    const verloop = s('linearGradient', {id, gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0, y1: 9.1, y2: 47.5}), defs = s('defs', {});
    [[0, 1], [0.17, 1], [0.175, 0.6], [1, 0]].forEach(([o, a]) => verloop.append(s('stop', {offset: o, style: `stop-color: var(--text); stop-opacity: ${a}`}))); defs.append(verloop);
    const wijzer = s('g', {class: 'wijzer'}); wijzer.append(s('rect', {x: 96.65, y: 9.1, width: 6.7, height: 38.4, rx: 1.7, style: `fill: url(#${id})`}));
    defs.append(vorm); svg.append(defs, boogdeel, wijzer);
    if (m.einden) svg.append(s('text', {class: 'eind', x: 30, y: 148, 'text-anchor': 'middle'}, m.einden[0]), s('text', {class: 'eind', x: 170, y: 148, 'text-anchor': 'middle'}, m.einden[1]));
    const midden = h('div', 'midden'), onder = h('p', 'muted');
    el.replaceChildren(svg, midden, onder);
    return {svg, wijzer, midden, onder};
  };
  // De wijzer zwaait uit zodra de meter in beeld komt en begint opnieuw als je terugkomt
  const zet = (el) => { const d = el.meter; if (d) d.wijzer.style.transform = `rotate(${d.inBeeld ? d.hoek : -HALF}deg)`; };
  const kijker = new IntersectionObserver((l) => l.forEach(({target, isIntersecting}) => {
    const d = target.meter; if (!d || d.inBeeld === isIntersecting) return;
    d.inBeeld = isIntersecting; d.wijzer.classList.toggle('stil', !isIntersecting); d.wijzer.getBoundingClientRect(); zet(target);
  }), {threshold: 0.35});
  dash.draw('meter', (el) => {
    const naam = el.dataset.meter, st = dash.data(el.dataset.source).status;
    if (st === 'loading') return;
    const m = st === 'ok' ? METERS[naam]() : null;
    if (!m) { el.meter = null; el.replaceChildren(h('p', 'muted', st === 'error' ? 'Dit kon niet laden.' : 'Nog te weinig metingen.')); return; }
    // Alleen opnieuw opbouwen als de schaal verandert; anders schuift de bestaande wijzer door
    const sleutel = JSON.stringify([m.min, m.max, m.zones]), z = zone(m);
    if (el.meter?.sleutel !== sleutel) { const was = el.meter; el.meter = {...bouw(el, m), sleutel, inBeeld: was?.inBeeld || false}; if (!was) { kijker.unobserve(el); kijker.observe(el); } }
    const d = el.meter, stand = h('span', 'label', z[2]); stand.style.color = z[1];
    d.hoek = -HALF + (2 * HALF * (Math.max(m.min, Math.min(m.max, m.v)) - m.min)) / (m.max - m.min);
    d.svg.setAttribute('aria-label', `${el.dataset.naam}: ${m.tekst} ${m.eenheid || ''}, ${z[2]}. ${m.sub}`);
    d.midden.replaceChildren(h('span', 'number', m.tekst, m.eenheid ? h('small', '', ' ' + m.eenheid) : ''), stand, m.einden ? h('span', 'muted', m.sub) : '');
    d.onder.textContent = m.einden ? '' : m.sub;
    zet(el);
  });
  // Tegel op Home: het cijfer in het vakje en de zone ernaast
  dash.draw('stresstand', (el) => { const m = dash.data('gezondheid').status === 'ok' && METERS.stress(); el.textContent = m ? zone(m)[2] : '—'; el.style.color = m ? zone(m)[1] : ''; });
})();

// Slaapkwaliteit: vijf onderdelen van de laatste nacht, elk in een van drie zones
dash.calc('slaapkwaliteit', {
  title: 'Slaapkwaliteit van de laatste nacht',
  description: 'Uren: vanaf 7 goed en onder 6 laag, tot 18 jaar 8 en 7. Efficiëntie (slaap als deel van slaap plus wakker liggen): vanaf 90% goed, onder 80% laag, zoals WHOOP. REM vanaf 21% en diep vanaf 16% goed: vuistregel. Slaapritme: vanaf 80 goed, onder 70 laag, zoals WHOOP.',
  inputs: ['halfjaarTot', 'metingenTot', 'laatsteNacht', 'regelmaat'],
  fn: (halfjaarTot, metingenTot, laatsteNacht, regelmaat) => {
    const d = laatsteNacht[0]?.date, r = halfjaarTot.find((q) => q.date === d); if (!r) return [];
    const wakker = metingenTot.find((q) => q.date === d)?.SLEEP_AWAKE_DURATION ?? null, uur = r.SLEEP_DURATION;
    const fasen = [r.SLEEP_REM_DURATION, r.SLEEP_DEEP_DURATION, r.SLEEP_LIGHT_DURATION], som = fasen.every((v) => v != null) ? fasen.reduce((a, b) => a + b, 0) : 0;
    const rij = (id, waarde, laag, goed) => ({id, waarde, zone: waarde == null ? null : waarde >= goed ? 2 : waarde >= laag ? 1 : 0});
    return [rij('uren', uur, persoon.slaapMin() - 1, persoon.slaapMin()), rij('efficientie', wakker == null || !uur ? null : Math.round((100 * uur) / (uur + wakker)), 80, 90), rij('rem', som ? Math.round((100 * fasen[0]) / som) : null, 14, 21), rij('diep', som ? Math.round((100 * fasen[1]) / som) : null, 10, 16),
      rij('ritme', regelmaat[0]?.maand ?? null, 70, 80), {id: 'wakker', waarde: wakker == null ? null : Math.round(wakker * 60), zone: null}, {id: 'hartslag', waarde: r.hrMin ?? null, tijd: r.hrMinTime ?? null, zone: null}];
  },
});
(() => {
  const RIJ = {uren: ['Slaapduur', 'maan'], efficientie: ['Efficiëntie', 'meter'], rem: ['REM-slaap', 'maan'], diep: ['Diepe slaap', 'maan'], ritme: ['Slaapritme', 'klok']}, ZONE = ['Laag', 'Voldoende', 'Goed'], KLEUR = ['var(--oranje)', 'var(--muted)', 'var(--action)'];
  const duur = (m) => Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0');
  dash.draw('kwaliteit', (el) => list(el, 'slaapkwaliteit', rows('slaapkwaliteit').filter((r) => RIJ[r.id] && r.waarde != null), (r) => {
    const [naam, ic] = RIJ[r.id], vak = h('span', 'zones', ...[0, 1, 2].map(() => h('i')));
    vak.children[r.zone].style.background = KLEUR[r.zone]; vak.setAttribute('role', 'img'); vak.setAttribute('aria-label', ZONE[r.zone]);
    return naar(h('a', 'kwal', icon(ic), h('span', 'label', naam), vak, h('span', 'number', r.id === 'uren' ? duur(Math.round(r.waarde * 60)) : r.id === 'ritme' ? show(r.waarde, 'd0') : r.waarde + '%')), 'trend', {trend: {uren: 'SLEEP_DURATION', efficientie: 'EFFICIENTIE', rem: 'rem', diep: 'diep', ritme: 'REGELMAAT'}[r.id]});
  }, 'Nog te weinig data.'));
  dash.draw('wakker', (el) => { const v = first('slaapkwaliteit', 'id', 'wakker')?.waarde; el.textContent = v == null ? '—' : duur(v); });
  // Pc: de fases van de laatste nacht als staven, in uren
  dash.draw('fasestaven', (el) => {
    const r = rows('laatsteNacht')[0], min = (t) => { const [a, b] = t.split(':').map(Number); return a * 60 + b; }, w = first('slaapkwaliteit', 'id', 'wakker')?.waarde;
    const items = r?.rem ? [['Wakker', w, '--awake'], ['REM', min(r.rem), '--rem'], ['Licht', min(r.licht), '--light'], ['Diep', min(r.diep), '--deep']].filter((q) => q[1] != null).map(([label, m, c]) => ({label, from: 0, to: m / 60, color: `var(${c})`, value: duur(m)})) : [];
    chart(el, ['slaapkwaliteit'], () => items.length > 0, () => { const top = Math.max(2, Math.ceil(Math.max(...items.map((q) => q.to)) / 2) * 2); bars(el, {items, breed: 64, guides: [top, top / 2, 0], text: (g) => g + 'u', label: 'Slaapfases: ' + items.map((q) => q.label + ' ' + q.value).join(', '), tip: (q) => [q.label, q.value]}); });
  });
  dash.draw('laagste', (el) => { const r = first('slaapkwaliteit', 'id', 'hartslag'); el.textContent = r?.waarde ? `Laagste hartslag ${show(r.waarde, 'd0')}${r.tijd ? ' om ' + r.tijd : ''}` : ''; });
  dash.draw('fasebalk', (el) => {
    const r = rows('laatsteNacht')[0], min = (t) => { const [a, b] = t.split(':').map(Number); return a * 60 + b; }, w = first('slaapkwaliteit', 'id', 'wakker')?.waarde;
    el.replaceChildren(...(r?.rem ? [['--awake', w || 0], ['--rem', min(r.rem)], ['--light', min(r.licht)], ['--deep', min(r.diep)]].filter((q) => q[1]).map(([c, v]) => { const q = h('span'); q.style.cssText = `--color: var(${c}); flex: ${v}`; return q; }) : []));
  });
})();

/* ---------- normen die bij jou horen ---------- */
const waaromLeeg = () => (persoon.leeftijd() < 18 ? 'De lichaamsleeftijd is er vanaf 18 jaar. Het onderzoek erachter gaat over volwassenen.' : !persoon.geslacht() ? 'Kies eerst bij Instellingen welke normen voor jou gelden.' : 'Nog te weinig gegevens.');
const leeftijdVerschil = (l) => (l.richting === 'gelijk' ? 'Even oud' : l.onder ? (l.echt > 18 ? `Ruim ${F.d0.format(l.echt - 18)} jaar jonger` : 'Jonger dan 18') : `${F.d1.format(l.verschil)} jaar ${l.richting}`);
(() => {
  const L = () => rows('lichaamsleeftijd')[0], verschil = leeftijdVerschil;
  const vast = () => dash.data('lichaamsleeftijd').status === 'error' ? 'Dit kon niet laden.' : null;
  dash.draw('leeftijdgetal', (el) => { const l = L(); el.textContent = l?.leeftijd == null ? '—' : l.onder ? '<18' : F.d1.format(l.leeftijd); });
  dash.draw('leeftijdkop', (el) => { const l = L(); el.textContent = l?.leeftijd != null ? verschil(l) : vast() || (l?.reden === 'kies' ? 'Kies je normen' : l?.reden === 'jong' ? 'Vanaf 18 jaar' : 'Nog te weinig gegevens'); });
  dash.draw('leeftijdsub', (el) => { const l = L(); el.textContent = l?.leeftijd != null ? `${l.richting === 'gelijk' ? 'Als' : 'Dan'} je echte leeftijd van ${l.echt}` : l?.reden === 'weinig' ? 'Er zijn minstens vijf metingen nodig' : l?.reden ? 'Tik voor uitleg' : ''; });
  dash.draw('leeftijdzin', (el) => { const l = L(); el.textContent = l?.leeftijd != null ? (l.onder && l.echt <= 18 ? 'Je komt lager uit dan 18. Lager toont de app niet.' : `${verschil(l)} ${l.richting === 'gelijk' ? 'als' : 'dan'} je echte leeftijd van ${l.echt}.`) : vast() || (l?.reden === 'weinig' || !l ? 'Nog te weinig gegevens. Minstens vijf metingen moeten lang genoeg meelopen, meestal 90 dagen.' : waaromLeeg()); });
  dash.onData(() => { const b = document.querySelector('.kiesnorm'); if (b) b.hidden = L()?.reden !== 'kies'; });
  const uur = (v) => F[Number.isInteger(v) ? 'd0' : 'd1'].format(v), TEKST = {
    slaap: () => persoon.slaapMin() + ' uur slaap', stappen: () => F.d0.format(persoon.stapDoel()) + ' stappen', stappenkop: () => 'Stappen, doel ' + F.d0.format(persoon.stapDoel()), nacht: () => `Voor ${uur(persoon.slaapBasis())} uur slaap`, basis: () => uur(persoon.slaapBasis()),
  };
  dash.draw('doeltekst', (el) => { el.textContent = TEKST[el.dataset.wat](); });
  const WHOOP = 'WHOOP, Healthspan-document 2025';
  dash.draw('rustuitleg', (el) => { const r = persoon.rustverschil(), s = r.v + (r.v === 1 ? ' slag' : ' slagen'); el.textContent = r.eigen ? `Bij jou scheelt dat ${s}, gemeten over je eigen nachten. De norm is daarop aangepast.` : `De norm is daarom ${s} lager gezet. Dat getal komt van nachten van één persoon. Met 14 nachten van jezelf rekent de app met je eigen verschil.`; });
  dash.draw('mijnnormen', (el) => {
    const j = persoon.leeftijd(), g = persoon.geslacht(), jong = j < 18, eigen = !!dash.profiel().geslacht, m = persoon.maxHart(), rij = (n, bron, v, e) => h('div', 'row', h('span', '', n, h('span', 'muted', bron)), number(v, e));
    if (j == null) { el.replaceChildren(h('p', 'muted', 'Vul eerst je geboortemaand in.')); return; }
    el.replaceChildren(
      h('p', 'muted', !g ? 'In OpenAthlete staat niet of je man of vrouw bent. Kies bij Instellingen welke normen gelden.' : `Je bent ${j}. De app gebruikt de normen voor ${g === 'man' ? 'mannen' : 'vrouwen'}, ${eigen ? 'zoals je zelf koos' : 'volgens OpenAthlete'}.`),
      ...(g && !jong ? [rij('VO2max', j < 20 ? WHOOP + ', de norm van 20 jaar' : WHOOP, F.d1.format(persoon.vo2norm(j, g))), rij('Rusthartslag', `${WHOOP}: ${persoon.rustnorm(g)} in je slaap, omgerekend naar je laagste halfuur`, String(persoon.rustgrens(g)), 'bpm'), rij('Slaapritme', WHOOP, '70'), rij('Hartslagzone 1 tot 3', WHOOP + '. Tussen 40 en 70 jaar loopt het geleidelijk omlaag', F.d0.format(persoon.jarennorm('ZONE13', j)), 'min per week'), rij('Hartslagzone 4 en 5', WHOOP, F.d0.format(persoon.jarennorm('ZONE45', j)), 'min per week'), rij('Krachttraining', WHOOP, '40', 'min per week')] : []),
      rij('Stappen per dag', jong ? 'Norm voor volwassenen; voor jongeren geeft WHOOP geen getal' : j >= 60 ? WHOOP + '; grens van 60 jaar uit Paluch e.a. 2022' : WHOOP, F.d0.format(persoon.stapDoel())),
      rij('Slaap, minstens', jong ? 'National Sleep Foundation, 14 tot 17 jaar' : WHOOP, String(persoon.slaapMin()), 'uur'),
      rij('Training per week', jong ? 'WHO 2020, 60 minuten per dag' : 'WHO 2020, voor alle volwassenen', String(persoon.trainDoel()), 'min'),
      rij('Maximale hartslag', m ? (m.schatting ? `${m.bron[0].toUpperCase() + m.bron.slice(1)}. Gellish e.a. 2007, zoals bij WHOOP` : 'Uit ' + m.bron) : 'Nog niet bekend', m ? String(m.v) : '—', m ? 'bpm' : ''));
  });
})();
