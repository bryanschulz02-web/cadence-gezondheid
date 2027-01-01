// Per meting de grafiek die bij de vraag past: een lijn met normaal bereik, staven vanaf 0, gestapelde staven, twee lijnen of een trap.
const blik = {n: 0}; // hoeveel periodes je terugkijkt op het trendscherm
(() => {
  const SLAAP = 'var(--sleep)', LIJN = 'var(--recovery)', STAAF = 'var(--strain)';
  const SOORT = {
    HRV_LAST_NIGHT_AVG: {soort: 'lijn', goed: 1, band: true}, HR_REST: {soort: 'lijn', goed: -1, band: true}, RESPIRATION_RATE_AVG: {soort: 'lijn', goed: 0, band: true},
    herstel: {soort: 'staaf', goed: 1, kleur: (v) => band(v), top: 100}, SLEEP_DURATION: {soort: 'staaf', goed: 1, kleur: () => SLAAP, get doel() { return persoon.slaapMin(); }, get doeltekst() { return persoon.slaapMin() + ' uur'; }}, SLEEP_SCORE: {soort: 'staaf', goed: 1, kleur: () => SLAAP, top: 100}, REGELMAAT: {soort: 'staaf', goed: 1, kleur: () => SLAAP, top: 100},
    rem: {soort: 'stapel', goed: 1}, diep: {soort: 'stapel', goed: 1}, EFFICIENTIE: {soort: 'lijn', goed: 1, grens: [90, 'Goed vanaf 90%']},
    GEHAALD: {soort: 'behoefte', goed: 1}, DAILY_STEPS: {soort: 'staaf', goed: 1, kleur: () => STAAF, get doel() { return persoon.stapDoel(); }, get doeltekst() { return F.d0.format(persoon.stapDoel()); }}, INSPANNING: {soort: 'staaf', goed: 0, kleur: () => STAAF, top: 21}, TRAINING: {soort: 'week', goed: 1, get doel() { return persoon.trainDoel(); }, get doeltekst() { return persoon.trainDoel() + ' min'; }},
    VOLUME: {soort: 'staaf', goed: 0, kleur: () => STAAF}, INBED: {soort: 'staaf', goed: 0, kleur: () => SLAAP}, TEKORT: {soort: 'staaf', goed: -1, kleur: () => 'var(--awake)'}, HR_NACHT: {soort: 'lijn', goed: -1}, HR_EERSTE: {soort: 'lijn', goed: -1}, SLAAPSTRESS: {soort: 'lijn', goed: -1}, DAILY_CALORIES: {soort: 'staaf', goed: 0, kleur: () => STAAF}, HR_AVG_DAILY: {soort: 'lijn', goed: 0},
    fitness: {soort: 'twee', goed: 1}, fatigue: {soort: 'twee', goed: 0}, form: {soort: 'lijn', goed: 0, vast: [-20, 25], bandnaam: 'In balans'}, VO2MAX: {soort: 'trap', goed: 1},
  };
  const gem = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null), DAG = 864e5;
  const opmaak = (key, v) => (F[M[key].fmt] || F.d0).format(v), metEenheid = (key, v) => opmaak(key, v) + (M[key].eenheid ? (M[key].eenheid === '%' ? '%' : ' ' + M[key].eenheid) : '');
  const kort = (d) => when(d, {weekday: 'short'}) + ' ' + Number(d.slice(8)), maand = (d) => when(d, {month: 'short'});
  /* ---------- welke dagen, en de cijfers erbij ---------- */
  const reeks = () => rows('dagreeks');
  const venster = (p, n = 0) => { const alle = reeks(); if (!alle.length) return []; const eind = Date.parse(alle[alle.length - 1].date) - n * p * DAG; return alle.filter((r) => { const g = (eind - Date.parse(r.date)) / DAG; return g >= 0 && g < p; }); };
  const weken = (l) => { const uit = []; for (let i = l.length - 1; i >= 6; i -= 7) if (l[i].TRAINING != null) uit.unshift({date: l[i - 6].date, tot: l[i].date, v: Math.min(persoon.trainMax(), l[i].TRAINING), echt: l[i].TRAINING}); return uit; }; // een week telt voor hoogstens 300 minuten, zoals overal in de app
  const cijfers = (key, p, n) => {
    const w = (l) => (key === 'TRAINING' ? (p === 7 ? l.slice(-1).filter((r) => r.TRAINING != null).map((r) => r.TRAINING) : weken(l).map((r) => r.v)) : l.map((r) => r[key]).filter((v) => v != null));
    const nu = venster(p, n), voor = venster(p, n + 1), a = w(nu.filter((r) => !persoon.loopt(r.date, key))), b = w(voor), genoeg = voor.length >= p && b.length >= (key === 'TRAINING' ? 1 : p * 0.6);
    const eerste = nu.find((r) => r[key] != null)?.date; return {van: p > 60 ? eerste : nu[0]?.date, tot: nu[nu.length - 1]?.date, gem: gem(a), hoog: a.length ? Math.max(...a) : null, laag: a.length ? Math.min(...a) : null, voor: genoeg ? gem(b) : null, dagen: w(nu), meer: venster(p, n + 1).some((r) => r[key] != null)};
  };
  const maanden = (key, l) => { const m = new Map(); l.forEach((r) => { if (r[key] == null) return; const k = r.date.slice(0, 7); if (!m.has(k)) m.set(k, []); m.get(k).push(r); }); let vorig = null; return [...m.values()].filter((q) => q.length >= 10).map((q) => { const g = gem(q.map((r) => r[key])), d = vorig ? Math.round((100 * (g - vorig)) / Math.abs(vorig)) : 0; vorig = g; return {van: q[0].date, tot: q[q.length - 1].date, g, d}; }); };
  const oordeel = (key, verschil) => { const g = SOORT[key].goed; return !g || !verschil ? '' : verschil * g > 0 ? 'goed' : 'slecht'; };
  /* ---------- tekenen ---------- */
  const inkt = {goed: 'var(--action)', slecht: 'var(--oranje)', '': 'var(--text)'};
  const recht = (p) => p.map(([x, y], i) => (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1)).join('');
  const vak = (x, y, w, H, r = 0) => (r ? `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}V${y + H - r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}V${y + r}a${r} ${r} 0 0 1 ${r} ${-r}Z` : `M${x} ${y}h${w}v${H}h${-w}Z`);
  const doos = (el, naam, sc, asTekst = (g) => F.d0.format(g)) => {
    const f = frame(el, naam, sc.guides, asTekst), y = (v) => f.bottom - ((v - sc.min) / (sc.max - sc.min)) * (f.bottom - f.top);
    sc.guides.forEach((g) => f.svg.append(s('path', {class: 'grid', d: `M${f.left} ${y(g)}H${f.right}`}), s('text', {class: 'axis', x: 0, y: y(g) + 3.5}, asTekst(g)))); return {...f, y};
  };
  const plek = (f, i, n) => f.left + ((f.right - f.left) / n) * (i + 0.5); // elke dag of week krijgt een even breed vak, in alle grafieken
  const vlak = (f, a, b) => { const t = Math.max(f.top, f.y(b)), o = Math.min(f.bottom, f.y(a)); f.svg.append(s('path', {class: 'bereik', d: vak(f.left, t, f.right - f.left, Math.max(2, o - t))})); };
  const streep = (f, v, tekst, cls) => { const y = f.y(v); if (y < f.top - 1 || y > f.bottom + 1) return; f.svg.append(s('path', {class: 'streep ' + cls, d: `M${f.left} ${y}H${f.right}`}), s('text', {class: 'streeptekst ' + cls, x: f.right, y: y - 5, 'text-anchor': 'end'}, tekst)); };
  const onder = (f, xs, namen, laatste = true) => { const n = xs.length, ruim = (f.right - f.left) / n, min = n <= 8 ? 30 : 46, stap = Math.max(1, Math.ceil(min / ruim)); xs.forEach((x, i) => { const eind = i === n - 1; if (!eind && ((n - 1 - i) % stap || (n - 1 - i) * ruim < (n <= 8 ? min : 60))) return; const kant = n > 8 && eind; f.svg.append(s('text', {class: eind && laatste ? 'now' : '', x: kant ? f.right : x, y: f.H - 6, 'text-anchor': kant ? 'end' : 'middle'}, namen[i])); }); };
  // Aanraken: het gekozen deel licht op, de rest dimt
  const wijs = (el, f, xs, delen, tekst) => {
    probe(el, f, xs, tekst); if (!delen) return;
    const kies = (e) => { const r = f.svg.getBoundingClientRect(), px = ((e.clientX - r.left) * f.W) / r.width, i = xs.reduce((b, x, k) => (Math.abs(x - px) < Math.abs(xs[b] - px) ? k : b), 0); f.svg.classList.add('kies'); delen.forEach((d, k) => d.forEach((q) => q.classList.toggle('aan', k === i))); }, los = () => f.svg.classList.remove('kies');
    f.svg.addEventListener('pointermove', kies); f.svg.addEventListener('pointerdown', kies); f.svg.addEventListener('pointerleave', los); f.svg.addEventListener('pointercancel', los);
  };
  // As met ronde stappen die dicht om de waarden sluit, zodat verschillen te zien zijn
  const as = (key, v) => {
    const span = M[key]?.span || 0, mid = (Math.min(...v) + Math.max(...v)) / 2, lo = Math.min(...v, mid - span / 2), hi = Math.max(...v, mid + span / 2), ruw = Math.max((hi - lo) / 4, 0.4), p = 10 ** Math.floor(Math.log10(ruw)), stap = Math.max(1, [1, 2, 5, 10].map((k) => k * p).find((q) => q >= ruw * 0.8));
    const min = Math.floor(lo / stap) * stap, max = Math.max(Math.ceil(hi / stap) * stap, min + stap); return {min, max, guides: Array.from({length: Math.round((max - min) / stap) + 1}, (_, i) => max - i * stap)};
  };
  const nul = (v, top) => { if (top && Math.max(...v) <= top) return {min: 0, max: top, guides: top === 21 ? [21, 14, 7, 0] : [top, top / 2, 0]}; const sc = scale([0, ...v]); return {...sc, min: 0, guides: sc.guides.filter((g) => g >= 0)}; };

  const markeer = (f, n) => { const w = (f.right - f.left) / n; f.svg.prepend(s('path', {class: 'bereik', d: vak(plek(f, n - 1, n) - w * 0.46, f.top - 6, w * 0.92, f.bottom - f.top + 30, 6)})); };
  const lijn = (el, key, l, p) => {
    const o = SOORT[key], q = l.filter((r) => r[key] != null), v = q.map((r) => r[key]), n = o.band ? first('normaal', 'metric', key) : null, b = o.vast || (n?.laag != null ? [n.laag, n.hoog] : null);
    if (p > 60) return perMaand(el, key, q);
    const f = doos(el, `${M[key].naam}, ${when(q[0].date)} tot ${when(q[q.length - 1].date)}`, as(key, [...v, ...(b || []), ...(o.grens ? [o.grens[0]] : [])]));
    if (b) vlak(f, b[0], b[1]); if (o.grens) streep(f, o.grens[0], o.grens[1], 'doel');
    const pts = q.map((r) => [plek(f, l.indexOf(r), l.length), f.y(r[key])]);
    if (p <= 8) markeer(f, l.length);
    f.svg.append(s('path', {class: 'onderlijn', d: recht(pts) + `V${f.bottom}H${pts[0][0]}Z`, style: `fill: ${LIJN}`}), s('path', {class: 'lijn', d: recht(pts), style: `stroke: ${LIJN}`}));
    pts.forEach(([x, y], i) => { if (p > 8 && i < pts.length - 1) return; f.svg.append(s('circle', {class: 'punt', cx: x, cy: y, r: 3.2, style: `stroke: ${LIJN}`})); if (p <= 8) f.svg.append(s('text', {class: 'value', x, y: y < f.top + 20 ? y + 18 : y - 9, 'text-anchor': 'middle'}, opmaak(key, v[i]))); });
    onder(f, l.map((_, i) => plek(f, i, l.length)), l.map((r) => (p <= 8 ? kort(r.date) : when(r.date)))); wijs(el, f, pts.map((a) => a[0]), null, (i) => [when(q[i].date), metEenheid(key, v[i])]);
  };
  // Half jaar: elke dag vaag op de achtergrond, met per maand een streep en het verschil met de maand ervoor
  const perMaand = (el, key, q) => {
    const m = maanden(key, q); if (m.length < 2) return staven(el, key, q, 180);
    const v = q.map((r) => r[key]).sort((a, b) => a - b), f = doos(el, `${M[key].naam} per maand: ` + m.map((r) => maand(r.van) + ' ' + opmaak(key, r.g)).join(', '), as(key, v)), t0 = Date.parse(q[0].date), breed = Date.parse(q[q.length - 1].date) - t0, x = (d) => f.left + ((Date.parse(d) - t0) / breed) * (f.right - f.left);
    f.svg.append(s('path', {class: 'lijn vaag', d: recht(q.map((r) => [x(r.date), f.y(r[key])])), style: `stroke: ${LIJN}`}));
    const mid = m.map((r) => (x(r.van) + x(r.tot)) / 2);
    m.forEach((r, i) => { const y = f.y(r.g), k = inkt[oordeel(key, r.d)]; f.svg.append(s('path', {class: 'maandstreep', d: `M${x(r.van) + 2} ${y}H${x(r.tot) - 2}`, style: `stroke: ${k}`}), s('text', {class: 'value omlijnd', x: mid[i], y: y - 8, 'text-anchor': 'middle'}, opmaak(key, r.g))); if (r.d) f.svg.append(s('text', {class: 'value omlijnd klein', x: mid[i], y: y + 17, 'text-anchor': 'middle', style: `fill: ${k}`}, (r.d > 0 ? '+' : '') + r.d + '%')); f.svg.append(s('text', {class: i === m.length - 1 ? 'now' : '', x: mid[i], y: f.H - 6, 'text-anchor': 'middle'}, maand(r.van))); });
    wijs(el, f, mid, null, (i) => [maand(m[i].van), 'gemiddeld ' + metEenheid(key, m[i].g)]);
  };
  const staafrij = (el, {items, sc, naam, tip, doel, gemiddeld, tekst, markeer: week}) => {
    const f = doos(el, naam, sc), n = items.length, vakje = (f.right - f.left) / n, w = Math.min(26, vakje * (n > 12 ? 0.66 : 0.5)), xs = items.map((_, i) => plek(f, i, n));
    if (week) markeer(f, n);
    const delen = items.map((it, i) => { let y0 = f.bottom; const uit = []; (it.delen || [[it.v, it.kleur]]).forEach(([v, kleur], k, alle) => { if (v == null || v <= 0) return; const H = Math.max(2, f.bottom - f.y(v)); y0 -= H; const e = s('path', {class: 'staaf', d: k === alle.length - 1 ? vak(xs[i] - w / 2, y0, w, H, Math.min(3, w / 2, H / 2)) : vak(xs[i] - w / 2, y0 + 1, w, Math.max(1, H - 1)), style: `fill: ${kleur}`}); f.svg.append(e); uit.push(e); }); if (n <= 8 && it.tekst) { const t = s('text', {class: 'value', x: xs[i], y: Math.max(f.top + 4, y0 - 6), 'text-anchor': 'middle'}, it.tekst); f.svg.append(t); uit.push(t); } return uit; });
    if (doel) streep(f, doel[0], n > 8 || !week ? doel[1] : '', 'doel'); if (gemiddeld != null && n > 8) streep(f, gemiddeld, 'gem. ' + tekst(gemiddeld), 'gem');
    onder(f, xs, items.map((it) => it.onder)); wijs(el, f, xs, delen, (i) => tip(items[i]));
  };
  const staven = (el, key, l, p) => {
    const o = SOORT[key], kleur = o.kleur || (() => LIJN); let q = l;
    if (p > 60) { q = []; for (let i = l.length; i > 0; i -= 7) { const d = l.slice(Math.max(0, i - 7), i), v = d.map((r) => r[key]).filter((x) => x != null); if (v.length > 2) q.unshift({date: d[0].date, [key]: gem(v), week: true}); } }
    const v = q.map((r) => r[key]).filter((x) => x != null), doel = o.doel && [o.doel, 'doel ' + o.doeltekst];
    staafrij(el, {items: q.map((r) => ({v: r[key], kleur: r[key] == null ? '' : kleur(r[key]), r, tekst: r[key] == null || (o.nul && !r[key]) ? '' : opmaak(key, r[key]) + (M[key].eenheid === '%' ? '%' : ''), onder: p <= 8 ? kort(r.date) : when(r.date)})), sc: nul([...v, ...(o.doel ? [o.doel] : [])], o.top), naam: `${M[key].naam} ${p > 60 ? 'gemiddeld per week' : 'per dag'}`, doel, gemiddeld: doel ? null : gem(q.filter((r) => r[key] != null && !persoon.loopt(r.date, key)).map((r) => r[key])), tekst: (x) => opmaak(key, x), markeer: p <= 8, tip: (it) => [(it.r.week ? 'Week van ' : '') + when(it.r.date), it.v == null ? '—' : metEenheid(key, it.v)]});
  };
  const stapel = (el, l, p) => {
    let q = l.filter((r) => p <= 60 || r.rem != null); if (p > 60) { const w = []; for (let i = l.length; i > 0; i -= 7) { const d = l.slice(Math.max(0, i - 7), i).filter((r) => r.rem != null); if (d.length > 2) w.unshift({date: d[0].date, rem: gem(d.map((r) => r.rem)), diep: gem(d.map((r) => r.diep)), week: true}); } q = w; }
    staafrij(el, {items: q.map((r) => ({r, delen: [[r.rem, 'var(--rem)'], [r.diep, 'var(--deep)']], tekst: r.rem == null ? '' : F.uur.format(r.rem + r.diep), onder: p <= 8 ? kort(r.date) : when(r.date)})), sc: nul(q.map((r) => (r.rem || 0) + (r.diep || 0))), naam: 'REM-slaap en diepe slaap ' + (p > 60 ? 'per week' : 'per nacht'), markeer: p <= 8, tip: ({r}) => [(r.week ? 'Week van ' : '') + when(r.date), r.rem == null ? '—' : `REM ${F.uur.format(r.rem)}, diep ${F.uur.format(r.diep)}`]});
  };
  const training = (el, l, p) => {
    const q = p <= 8 ? l.map((r) => ({date: r.date, v: r.TRAINMIN ?? 0})) : weken(l).map((r) => ({...r, week: true}));
    staafrij(el, {items: q.map((r) => ({r, v: r.v, kleur: STAAF, tekst: r.v ? F.d0.format(r.v) : '', onder: p <= 8 ? kort(r.date) : when(r.date)})), sc: nul([...q.map((r) => r.v), p <= 8 ? 30 : persoon.trainDoel()]), naam: 'Trainingsminuten ' + (p <= 8 ? 'per dag' : 'per week'), doel: p <= 8 ? null : [persoon.trainDoel(), `doel ${persoon.trainDoel()} min`], markeer: p <= 8, tip: ({r}) => [(r.week ? 'Week van ' : '') + when(r.date), F.d0.format(r.echt ?? r.v) + ' min' + (r.echt > persoon.trainMax() ? ', telt als ' + persoon.trainMax() : '')]});
  };
  const twee = (el, l, p) => {
    const q = l.filter((r) => r.fitness != null), f = doos(el, 'Fitheid en vermoeidheid', as('fitness', q.flatMap((r) => [r.fitness, r.fatigue]))), n = q.length, xs = q.map((_, i) => plek(f, i, n));
    [['fatigue', 'var(--oranje)'], ['fitness', LIJN]].forEach(([k, kleur]) => { f.svg.append(s('path', {class: 'lijn', d: recht(q.map((r, i) => [xs[i], f.y(r[k])])), style: `stroke: ${kleur}`}), s('circle', {class: 'punt', cx: xs[n - 1], cy: f.y(q[n - 1][k]), r: 3.2, style: `stroke: ${kleur}`})); });
    onder(f, xs, q.map((r) => (p <= 8 ? kort(r.date) : when(r.date)))); wijs(el, f, xs, null, (i) => [when(q[i].date), `fitheid ${F.d1.format(q[i].fitness)}, vermoeid ${F.d1.format(q[i].fatigue)}`]);
  };
  // Slaap tegenover behoefte: twee lijnen, zodat je ziet wanneer je tekortkwam
  const nodig = (el, l, p) => {
    let q = l.filter((r) => r.BEHOEFTE != null && r.SLEEP_DURATION != null); if (p > 60) { const w = []; for (let i = q.length; i > 0; i -= 7) { const d = q.slice(Math.max(0, i - 7), i); if (d.length > 2) w.unshift({date: d[0].date, BEHOEFTE: gem(d.map((r) => r.BEHOEFTE)), SLEEP_DURATION: gem(d.map((r) => r.SLEEP_DURATION)), week: true}); } q = w; }
    const f = doos(el, 'Geslapen tegenover nodig, in uren', as('GEHAALD', [...q.flatMap((r) => [r.BEHOEFTE, r.SLEEP_DURATION]), ...(p <= 8 ? [Math.max(...q.flatMap((r) => [r.BEHOEFTE, r.SLEEP_DURATION])) + 0.5] : [])])), n = q.length, xs = q.map((_, i) => plek(f, i, n));
    if (p <= 8) markeer(f, n);
    [['BEHOEFTE', 'var(--action)'], ['SLEEP_DURATION', SLAAP]].forEach(([k, kleur]) => {
      const pts = q.map((r, i) => [xs[i], f.y(r[k])]); f.svg.append(s('path', {class: 'lijn', d: recht(pts), style: `stroke: ${kleur}`}));
      pts.forEach(([x, y], i) => { if (p > 8 && i < n - 1) return; f.svg.append(s('circle', {class: 'punt', cx: x, cy: y, r: 3.2, style: `stroke: ${kleur}`})); if (p > 8) return; const boven = q[i][k] === Math.max(q[i].BEHOEFTE, q[i].SLEEP_DURATION); f.svg.append(s('text', {class: 'value omlijnd klein', x, y: boven ? y - 9 : y + 17, 'text-anchor': 'middle', style: `fill: ${kleur}`}, F.uur.format(q[i][k]))); });
    });
    onder(f, xs, q.map((r) => (p <= 8 ? kort(r.date) : when(r.date)))); wijs(el, f, xs, null, (i) => [(q[i].week ? 'Week van ' : '') + when(q[i].date), `${F.uur.format(q[i].SLEEP_DURATION)} geslapen, ${F.uur.format(q[i].BEHOEFTE)} nodig`]);
  };
  const trap = (el, key, l, p) => {
    const q = l.filter((r) => r[key] != null), v = q.map((r) => r[key]), f = doos(el, M[key].naam, as(key, v)), n = q.length, xs = q.map((_, i) => plek(f, i, n)); let d = '';
    q.forEach((r, i) => { const y = f.y(r[key]).toFixed(1); d += i ? `H${xs[i].toFixed(1)}V${y}` : `M${xs[0]} ${y}`; if (!i || r[key] !== q[i - 1][key]) f.svg.append(s('text', {class: 'value', x: Math.min(xs[i] + 2, f.right - 24), y: f.y(r[key]) - 8}, F.d0.format(r[key]))); });
    f.svg.append(s('path', {class: 'lijn', d, style: `stroke: ${LIJN}`}), s('circle', {class: 'punt', cx: xs[n - 1], cy: f.y(v[n - 1]), r: 3.2, style: `stroke: ${LIJN}`}));
    onder(f, xs, q.map((r) => (p <= 8 ? kort(r.date) : when(r.date)))); wijs(el, f, xs, null, (i) => [when(q[i].date), metEenheid(key, v[i])]);
  };
  const teken = (el, key, p, n = 0) => {
    const soort = SOORT[key].soort, l = venster(p, n), heeft = l.filter((r) => r[soort === 'week' ? 'TRAINING' : key] != null).length;
    chart(el, ['dagreeks'], () => heeft >= 2, () => ({lijn: () => lijn(el, key, l, p), staaf: () => staven(el, key, l, p), stapel: () => stapel(el, l, p), week: () => training(el, l, p), twee: () => twee(el, l, p), behoefte: () => nodig(el, l, p), trap: () => trap(el, key, l, p)})[soort]());
  };
  /* ---------- trendscherm ---------- */
  dash.draw('trendlijn', (el) => teken(el, trendKey(), period(), blik.n));
  dash.draw('trendnaam', (el) => { el.textContent = M[trendKey()].naam; });
  dash.draw('trendsoort', (el) => { const k = trendKey(); el.textContent = k === 'TRAINING' ? (period() === 7 ? 'Totaal van de week' : 'Gemiddeld per week') : k === 'VOLUME' ? 'Gemiddeld per training' : 'Gemiddeld per dag'; });
  dash.draw('trendwaarde', (el) => { const k = trendKey(), c = cijfers(k, period(), blik.n), m = M[k]; el.replaceChildren(c.gem == null ? '—' : opmaak(k, c.gem), ...(c.gem != null && m.eenheid ? [m.eenheid === '%' ? '' : ' ', h('small', '', m.eenheid)] : [])); });
  dash.draw('trendverschil', (el) => {
    const k = trendKey(), p = period(), c = cijfers(k, p, blik.n), d = c.voor ? Math.round((100 * (c.gem - c.voor)) / Math.abs(c.voor)) : null; el.className = 'verschil'; if (d == null || k === 'form') { el.textContent = ''; return; }
    el.classList.add(oordeel(k, d) || 'gelijk'); el.textContent = d ? `${d > 0 ? '▲' : '▼'} ${Math.abs(d)}% dan de ${p === 7 ? 'week' : 'maand'} ervoor` : `Gelijk aan de ${p === 7 ? 'week' : 'maand'} ervoor`;
  });
  dash.draw('trendperiode', (el) => { const c = cijfers(trendKey(), period(), blik.n); el.textContent = c.van ? `${when(c.van)} tot ${when(c.tot)}` : '—'; });
  dash.draw('trendzin', (el) => {
    const k = trendKey(), p = period(), c = cijfers(k, p, blik.n), o = SOORT[k], w = (v) => metEenheid(k, v), tijd = p === 7 ? 'deze 7 dagen' : p === 30 ? 'deze 30 dagen' : c.van && (Date.parse(c.tot) - Date.parse(c.van)) / DAG < 150 ? 'sinds ' + when(c.van, {day: 'numeric', month: 'long'}) : 'dit half jaar', n = o.band ? first('normaal', 'metric', k) : null, uit = [];
    if (c.gem == null) { el.textContent = 'In deze periode is niets gemeten.'; return; }
    if (k === 'TRAINING') uit.push(p === 7 ? `Je trainde samen ${F.d0.format(c.gem)} minuten. Het doel is ${persoon.trainDoel()}.` : `In ${c.dagen.filter((v) => v >= persoon.trainDoel()).length} van de ${c.dagen.length} weken haalde je ${persoon.trainDoel()} minuten.`);
    else if (o.doel) uit.push(`Op ${c.dagen.filter((v) => v >= o.doel).length} van de ${c.dagen.length} ${k === 'SLEEP_DURATION' ? `nachten sliep je minstens ${o.doel} uur` : `dagen haalde je ${o.doeltekst} stappen`}.`);
    else if (k === 'GEHAALD') { const q = venster(p, blik.n).filter((r) => r.GEHAALD != null), g = gem(q.map((r) => r.BEHOEFTE - r.SLEEP_DURATION)); uit.push(Math.abs(g) <= 0.25 ? 'Je sliep gemiddeld ongeveer genoeg. Je behoefte is een schatting.' : `Je sliep gemiddeld ${F.uur.format(Math.abs(g))} uur ${g > 0 ? 'korter dan je nodig had' : 'langer dan nodig'}. Je behoefte is een schatting.`); }
    else if (k === 'form') uit.push(`Je vorm was gemiddeld ${opmaak(k, c.gem)}. ${c.gem < -20 ? 'Dat is zwaar belast.' : c.gem > 25 ? 'Dat is licht belast.' : 'Dat is in balans.'}`);
    else if (n?.laag != null && p < 60 && !blik.n) uit.push(`Je gemiddelde lag ${tijd} ${c.gem < n.laag ? 'onder' : c.gem > n.hoog ? 'boven' : 'binnen'} je normale bereik (${opmaak(k, n.laag)} tot ${opmaak(k, n.hoog)}).`);
    else if (p > 60 && o.soort === 'lijn') { const m = maanden(k, venster(p, blik.n)), a = m[m.length - 1]; if (a) uit.push(a.d ? `In ${when(a.van, {month: 'long'})} was je gemiddelde ${w(a.g)}, ${Math.abs(a.d)}% ${a.d > 0 ? 'hoger' : 'lager'} dan de maand ervoor.` : `In ${when(a.van, {month: 'long'})} was je gemiddelde ${w(a.g)}.`); }
    if (!uit.length) uit.push(c.voor == null ? `Je gemiddelde was ${tijd} ${w(c.gem)}.` : opmaak(k, c.gem) === opmaak(k, c.voor) ? `Je gemiddelde bleef gelijk op ${w(c.gem)}.` : `Je gemiddelde was ${w(c.gem)}, ${c.gem > c.voor ? 'hoger' : 'lager'} dan de ${w(c.voor)} in de ${p} dagen ervoor.`);
    el.textContent = uit.join(' ');
  });
  const LEGENDA = {behoefte: [['Geslapen', SLAAP], ['Nodig', 'var(--action)']], stapel: [['REM', 'var(--rem)'], ['Diep', 'var(--deep)']], twee: [['Fitheid', LIJN], ['Vermoeidheid', 'var(--oranje)']]};
  const legenda = (el, key, p) => { const o = SOORT[key], n = first('normaal', 'metric', key), l = LEGENDA[o.soort] || (o.soort === 'lijn' && p < 60 && (o.vast || (o.band && n?.laag != null)) ? [[o.bandnaam || 'Normaal bereik', 'var(--track)']] : []); el.replaceChildren(...l.map(([t, k]) => { const q = h('span', 'muted', h('i'), t); q.firstChild.style.background = k; return q; })); };
  dash.draw('trendlegenda', (el) => { legenda(el, trendKey(), period()); if (trendKey() === 'SLEEP_SCORE' && rows('halfjaarTot').some((r) => r.SCORE_EIGEN)) el.append(h('span', 'muted', 'Nachten zonder score van je horloge zijn een eigen schatting.')); });
  dash.draw('trendcijfers', (el) => { const k = trendKey(), c = cijfers(k, period(), blik.n), wk = k === 'TRAINING' && period() !== 7; if (c.gem == null || (k === 'TRAINING' && !wk)) { el.replaceChildren(); return; } el.replaceChildren(...[[wk ? 'Hoogste week' : 'Hoogste dag', c.hoog], [wk ? 'Laagste week' : 'Laagste dag', c.laag], ['Periode ervoor', c.voor]].map(([t, v]) => h('div', '', h('span', 'muted', t), number(v == null ? '—' : opmaak(k, v), v == null ? '' : M[k].eenheid)))); });
  dash.onData(() => { const c = reeks().length && cijfers(trendKey(), period(), blik.n); all('[data-blik]').forEach((b) => { b.disabled = b.dataset.blik === '-1' ? blik.n === 0 : !c || period() > 60 || !c.meer; }); });
  all('[data-blik]').forEach((b) => b.addEventListener('click', () => { blik.n = Math.max(0, blik.n + Number(b.dataset.blik)); dash.setParams({blik: blik.n}); }));
  document.addEventListener('click', (e) => { if (e.target.closest?.('button[data-metric], [data-period], [data-trend], [data-step]')) blik.n = 0; }, true);
  // Op het trendscherm kies je de meting uit een lijst
  all('.meetkeuze').forEach((k) => { k.append(...Object.keys(SOORT).map((id) => new Option(M[id].naam, id))); k.addEventListener('change', () => { blik.n = 0; dash.setParams({metric: k.value}); }); });
  dash.onData(() => all('.meetkeuze').forEach((k) => { k.value = trendKey(); }));
  dash.draw('herstelweek', (el) => teken(el, 'herstel', 7));
  dash.draw('belastingweek', (el) => teken(el, 'INSPANNING', 7));
  /* ---------- tegels op het tabblad Trends: dezelfde grafiek in het klein, zonder assen ---------- */
  const VB = 100, VH = 44, KORT = {GEHAALD: 'Slaapbehoefte', TRAINING: 'Training'};
  const perWeek = (l, ks) => { const uit = []; for (let i = l.length; i > 0; i -= 7) { const d = l.slice(Math.max(0, i - 7), i), r = {}; ks.forEach((k) => { const v = d.map((q) => q[k]).filter((x) => x != null); r[k] = v.length > 2 ? gem(v) : null; }); if (ks.some((k) => r[k] != null)) uit.unshift(r); } return uit; };
  const klein = (key, p) => {
    const o = SOORT[key], l = venster(p), svg = s('svg', {class: 'mini', viewBox: `0 0 ${VB} ${VH}`, preserveAspectRatio: 'none', 'aria-hidden': 'true'}), pad = (cls, d, stijl) => svg.append(s('path', {class: cls, d, style: stijl}));
    const hoogte = (sc) => (v) => VH - 3 - ((v - sc.min) / (sc.max - sc.min)) * (VH - 6), x = (i, n) => 2 + ((VB - 4) * (i + 0.5)) / n;
    const lijnen = (q, reeksen, sc, fill) => { const y = hoogte(sc); reeksen.forEach(([k, kleur, vaag]) => { const pts = q.map((r, i) => [x(i, q.length), r[k]]).filter((a) => a[1] != null).map(([a, v]) => [a, y(v)]), eind = pts[pts.length - 1]; if (fill) pad('mvlak', recht(pts) + `V${VH}H${pts[0][0]}Z`, `fill: ${kleur}`); pad('mlijn' + (vaag ? ' vaag' : ''), recht(pts), `stroke: ${kleur}`); if (!vaag) pad('mpunt', `M${eind[0]} ${eind[1]}h0`, `stroke: ${kleur}`); }); };
    const staven = (q, delen, sc, doel) => { const y = hoogte(sc), w = ((VB - 4) / q.length) * (q.length > 12 ? 0.66 : 0.5); q.forEach((r, i) => { let y0 = VH; delen.forEach(([k, kleur, vaag]) => { if (!(r[k] > 0)) return; const H = Math.max(1.5, VH - 3 - y(r[k])); y0 -= H; pad('mstaaf' + (vaag ? ' vaag' : ''), vak(x(i, q.length) - w / 2, y0, w, H), `fill: ${typeof kleur === 'function' ? kleur(r[k]) : kleur}`); }); }); if (doel) pad('mdoel', `M0 ${y(doel) + 3}H${VB}`, ''); };
    if (o.soort === 'staaf') { const q = p > 60 ? perWeek(l, [key]) : l, v = q.map((r) => r[key]).filter((a) => a != null); staven(q, [[key, o.kleur]], nul([...v, ...(o.doel ? [o.doel] : [])], o.top), o.doel); }
    else if (o.soort === 'stapel') { const q = p > 60 ? perWeek(l, ['rem', 'diep']) : l; staven(q, [['rem', 'var(--rem)', key !== 'rem'], ['diep', 'var(--deep)', key !== 'diep']], nul(q.map((r) => (r.rem || 0) + (r.diep || 0)))); }
    else if (o.soort === 'week') { const q = p <= 8 ? l.map((r) => ({v: r.TRAINMIN ?? 0})) : weken(l), doel = p <= 8 ? 0 : persoon.trainDoel(); staven(q, [['v', STAAF]], nul([...q.map((r) => r.v), doel || 30]), doel); }
    else if (o.soort === 'twee') { const q = l.filter((r) => r.fitness != null), ks = [['fitness', LIJN], ['fatigue', 'var(--oranje)']].map(([k, kleur]) => [k, kleur, k !== key]).sort((a, b) => b[2] - a[2]); lijnen(q, ks, as('fitness', q.flatMap((r) => [r.fitness, r.fatigue]))); }
    else if (o.soort === 'behoefte') { const q = (p > 60 ? perWeek(l, ['BEHOEFTE', 'SLEEP_DURATION']) : l).filter((r) => r.BEHOEFTE != null && r.SLEEP_DURATION != null); lijnen(q, [['BEHOEFTE', 'var(--action)'], ['SLEEP_DURATION', SLAAP]], as(key, q.flatMap((r) => [r.BEHOEFTE, r.SLEEP_DURATION]))); }
    else {
      const q = p > 60 ? perWeek(l, [key]) : l, v = q.map((r) => r[key]).filter((a) => a != null), n = o.band ? first('normaal', 'metric', key) : null, b = p > 60 ? null : o.vast || (n?.laag != null ? [n.laag, n.hoog] : null), sc = as(key, [...v, ...(b || []), ...(o.grens ? [o.grens[0]] : [])]), y = hoogte(sc);
      if (b) { const t = Math.max(0, y(b[1])), e = Math.min(VH, y(b[0])); pad('bereik', `M0 ${t}H${VB}V${e}H0Z`, ''); } if (o.grens) pad('mdoel', `M0 ${y(o.grens[0])}H${VB}`, '');
      if (o.soort === 'trap') { const pts = q.map((r, i) => [x(i, q.length), r[key]]).filter((a) => a[1] != null); pad('mlijn', pts.map(([a, w], i) => (i ? `H${a.toFixed(1)}V` : `M${a.toFixed(1)} `) + y(w).toFixed(1)).join(''), `stroke: ${LIJN}`); const e = pts[pts.length - 1]; pad('mpunt', `M${e[0]} ${y(e[1])}h0`, `stroke: ${LIJN}`); } else lijnen(q, [[key, LIJN]], sc, true);
    }
    return svg;
  };
  // Ook tekenen als het tabblad dicht is: bij teruggaan schuift het meteen goed in beeld
  let tegelStand = [];
  dash.onData(() => {
    const p = period(), stand = [rows('dagreeks'), rows('normaal'), p, dash.data('dagreeks').status]; if (stand[3] === 'loading' || stand.every((v, i) => v === tegelStand[i])) return;
    const gewisseld = tegelStand.length && tegelStand[2] !== p && !matchMedia('(prefers-reduced-motion: reduce)').matches; tegelStand = stand;
    const l = venster(p); document.getElementById('tegelperiode').textContent = l.length ? `Gemiddeld van ${when(l[0].date)} tot ${when(l[l.length - 1].date)}` : '';
    all('[data-tegel]').forEach((el) => {
      const key = el.dataset.tegel, m = M[key], c = cijfers(key, p, 0), heeft = l.filter((r) => r[key] != null).length >= 2, d = c.voor && key !== 'form' ? Math.round((100 * (c.gem - c.voor)) / Math.abs(c.voor)) : 0;
      const eenheid = key === 'TRAINING' ? (p === 7 ? 'min' : 'min/week') : key === 'RESPIRATION_RATE_AVG' ? '/min' : m.eenheid, verschil = d ? h('span', 'tverschil ' + oordeel(key, d), `${d > 0 ? '▲' : '▼'} ${Math.abs(d)}%`) : '';
      if (verschil) verschil.setAttribute('aria-label', `${Math.abs(d)}% ${d > 0 ? 'hoger' : 'lager'} dan de periode ervoor`);
      let beeld; try { beeld = heeft ? klein(key, p) : h('span', 'muted leeg', stand[3] === 'error' ? 'Kon niet laden' : 'Te weinig metingen'); } catch (e) { console.error('tegel ' + key, e); beeld = h('span', 'muted leeg', 'Te weinig metingen'); }
      el.replaceChildren(h('span', 'label', KORT[key] || m.naam), h('span', 'tcijfer', number(c.gem == null ? '—' : opmaak(key, c.gem), c.gem == null ? '' : eenheid), verschil), beeld);
      if (gewisseld) beeld.animate([{opacity: 0}, {opacity: 1}], {duration: 260});
    });
  });
  /* ---------- kleine grafieken op de andere schermen ---------- */
  dash.draw('mini', (el) => teken(el, el.dataset.metric, Number(el.dataset.days)));
  dash.draw('minilegenda', (el) => legenda(el, el.dataset.metric, Number(el.dataset.days)));
  // Bed- en opstaantijd: zwevende staven met de tijden erbij
  // Stippellijn: je gemiddelde van de 30 nachten ervoor. WHOOP noemt dit je beste tijd, maar zegt niet hoe die wordt berekend
  const nachten = () => {
    const min = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)), l = rows('slaaptijden').map((r) => { const op = min(r.wakeTime); let bed = min(r.bedtime); if (bed > op) bed -= 1440; return {...r, bed, op}; });
    return l.map((r, i) => { const t = Date.parse(r.date), v = l.slice(Math.max(0, i - 30), i).filter((q) => t - Date.parse(q.date) <= 30 * DAG); return {...r, gewoon: v.length >= 14 ? [gem(v.map((q) => q.bed)), gem(v.map((q) => q.op)), v.length] : null}; }).slice(-7);
  };
  const klok = (m) => { const v = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(v / 60)).padStart(2, '0') + ':' + String(v % 60).padStart(2, '0'); };
  dash.draw('ritmelegenda', (el) => {
    const l = nachten(), g = l.length > 2 && l[l.length - 1].gewoon; el.replaceChildren(...(g ? [h('span', 'muted', h('i', 'stippel'), `Gemiddeld ${klok(g[0])} tot ${klok(g[1])}, ${g[2]} nachten`)] : []));
  });
  dash.draw('ritme', (el) => {
    const l = nachten(), tijden = l.flatMap((r) => (r.gewoon || []).slice(0, 2));
    chart(el, ['slaaptijden'], () => l.length > 2, () => {
      const lo = Math.floor((Math.min(...l.map((r) => r.bed), ...tijden) - 40) / 180) * 180, hi = Math.ceil((Math.max(...l.map((r) => r.op), ...tijden) + 40) / 180) * 180, guides = Array.from({length: (hi - lo) / 180 + 1}, (_, i) => lo + i * 180), uur = (v) => String((((v / 60) % 24) + 24) % 24).padStart(2, '0') + ':00';
      const f = frame(el, 'Bed- en opstaantijd: ' + l.map((r) => `${weekday(r.date)} ${r.bedtime} tot ${r.wakeTime}`).join(', '), guides, uur), y = (v) => f.top + ((v - lo) / (hi - lo)) * (f.bottom - f.top), vakje = (f.right - f.left) / l.length, w = Math.min(26, vakje * 0.5), xs = l.map((_, i) => plek(f, i, l.length));
      markeer(f, l.length);
      guides.forEach((g) => f.svg.append(s('path', {class: 'grid', d: `M${f.left} ${y(g)}H${f.right}`}), s('text', {class: 'axis', x: 0, y: y(g) + 3.5}, uur(g))));
      // Zoals bij WHOOP: alleen de laatste nacht heeft kleur en tijden, zodat de stippellijnen leesbaar blijven. De andere tijden zie je als je de nacht aanraakt
      const delen = l.map((r, i) => { const nu = i === l.length - 1, tijd = (v, dy, t) => s('text', {class: 'value omlijnd', x: Math.min(xs[i], f.right - 15), y: y(v) + dy, 'text-anchor': 'middle', style: `fill: ${SLAAP}`}, t); return [s('path', {class: 'staaf' + (nu ? '' : ' eerder'), d: vak(xs[i] - w / 2, y(r.bed), w, y(r.op) - y(r.bed), 3), style: `fill: ${SLAAP}`}), ...(nu ? [tijd(r.bed, -6, r.bedtime), tijd(r.op, 15, r.wakeTime)] : [])]; });
      f.svg.append(...delen.map((e) => e[0]));
      [0, 1].forEach((k) => { const p = l.flatMap((r, i) => (r.gewoon ? [[xs[i] - vakje * 0.5, y(r.gewoon[k])], [xs[i] + vakje * 0.5, y(r.gewoon[k])]] : [])); if (p.length) f.svg.append(s('path', {class: 'streep', d: recht(p)})); });
      f.svg.append(...delen.flatMap((e) => e.slice(1)));
      onder(f, xs, l.map((r) => kort(r.date))); wijs(el, f, xs, delen, (i) => [weekday(l[i].date), l[i].bedtime + ' tot ' + l[i].wakeTime]);
    });
  });
  // Geslapen tegenover nodig, voor één nacht: waaruit je behoefte bestaat
  dash.draw('slaapnodig', (el) => {
    const d = rows('laatsteNacht')[0]?.date, r = reeks().find((q) => q.date === d); if (dash.data('dagreeks').status === 'loading') return;
    if (!r || r.BEHOEFTE == null) { el.replaceChildren(h('p', 'muted', 'Nog te weinig nachten voor een schatting.')); return; }
    const top = Math.max(r.BEHOEFTE, r.SLEEP_DURATION), w = (v) => (100 * v) / top + '%', baan = (cls, ...delen) => { const b = h('span', 'nodigbaan ' + cls, ...delen.map(([v, k]) => { const i = h('i'); i.style.cssText = `width: ${w(v)}; background: ${k}`; return i; })); b.setAttribute('aria-hidden', 'true'); return b; };
    const regel = (kleur, naam, v, plus) => { const i = h('i'); i.style.background = kleur; return h('div', '', h('span', 'muted', i, naam), h('span', 'number', (plus ? '+' : '') + F.uur.format(v))); };
    el.replaceChildren(h('div', 'nodigkop', number(F.d0.format(r.GEHAALD), '%'), h('span', 'muted', r.BEHOEFTE - r.SLEEP_DURATION > 0.25 ? F.uur.format(r.BEHOEFTE - r.SLEEP_DURATION) + ' uur te kort' : r.BEHOEFTE - r.SLEEP_DURATION > 1 / 60 ? 'Bijna genoeg geslapen' : 'Genoeg geslapen')),
      h('div', 'nodigrij', h('span', 'label', 'Geslapen'), h('span', 'number', F.uur.format(r.SLEEP_DURATION))), baan('', [r.SLEEP_DURATION, SLAAP]),
      baan('', [persoon.slaapBasis(), 'var(--basis)'], [r.NODIG_BELASTING, STAAF], [r.NODIG_SCHULD, 'var(--awake)']), h('div', 'nodigrij', h('span', 'label', 'Nodig'), h('span', 'number', F.uur.format(r.BEHOEFTE))),
      h('div', 'nodigdelen', regel('var(--basis)', 'Basis', persoon.slaapBasis()), regel(STAAF, 'Training van de dag ervoor', r.NODIG_BELASTING, true), regel('var(--awake)', 'Slaaptekort van 7 nachten', r.NODIG_SCHULD, true)), h('p', 'muted', 'Eigen schatting, geen meting van je horloge.' + (window.garminnacht?.(d)?.n ? ` Garmin kwam voor deze nacht op ${F.uur.format(garminnacht(d).n / 60)}.` : '')));
  });
  /* ---------- herstel van één nacht ---------- */
  const nachtvergelijk = () => { const l = rows('halfjaarTot'), r = l[l.length - 1]; if (!r) return null; const t = Date.parse(r.date), voor = l.filter((q) => { const g = (t - Date.parse(q.date)) / DAG; return g >= 1 && g <= 30; }), g30 = (k) => gem(voor.map((q) => q[k]).filter((v) => v != null)); return {r, g30}; };
  dash.draw('herstelzin', (el) => {
    const v = first('ringen', 'ring', 'herstel')?.waarde, n = nachtvergelijk(); if (!n) return; if (v == null) { el.textContent = !rows('halfjaar').some((r) => r.HRV_LAST_NIGHT_AVG != null) ? 'Nog te weinig gegevens: je horloge stuurt geen HRV, en zonder HRV is er geen herstelscore.' : n.r.HRV_LAST_NIGHT_AVG == null ? 'De nacht van deze dag is nog niet binnen.' : 'Nog te weinig nachten voor een score.'; return; }
    const h = Math.round(n.r.HRV_LAST_NIGHT_AVG), hg = Math.round(n.g30('HRV_LAST_NIGHT_AVG')), p = Math.round(n.r.HR_REST - n.g30('HR_REST')), hz = h === hg ? 'Je HRV was gelijk aan je laatste 30 dagen' : `Je HRV was ${h > hg ? 'hoger' : 'lager'} dan in je laatste 30 dagen`;
    el.textContent = `${v >= 67 ? 'Goed hersteld.' : v >= 34 ? 'Redelijk hersteld.' : 'Weinig hersteld.'} ${hz}${p ? `, je rusthartslag ${Math.abs(p)} ${Math.abs(p) === 1 ? 'slag' : 'slagen'} ${p > 0 ? 'hoger' : 'lager'}` : ''}.`;
  });
  dash.draw('herstellang', (el) => { const o = rows('oordeelVandaag')[0]; el.textContent = o ? 'Over de laatste 7 dagen, tegenover je half jaar: ' + o.zin : ''; });
  dash.draw('herstelnacht', (el) => {
    const n = nachtvergelijk(); if (!n || dash.data('halfjaarTot').status !== 'ok') return;
    list(el, 'halfjaarTot', [['HRV_LAST_NIGHT_AVG', 1, 0.05], ['HR_REST', -1, 0.03], ['SLEEP_DURATION', 1, 0.05], ['RESPIRATION_RATE_AVG', -1, 0.05]].map(([id, goed, grens]) => { const nu = n.r[id], basis = n.g30(id); if (nu == null || basis == null) return {id, nu: nu ?? null, basis: null, pijl: 'gelijk', stand: 'gelijk'}; const d = nu - basis; return {id, nu, basis, pijl: d > 0 ? 'op' : d < 0 ? 'neer' : 'gelijk', stand: Math.abs(d) <= basis * grens ? 'gelijk' : d * goed > 0 ? 'goed' : 'letop'}; }), metric, 'Nog te weinig data.');
  });
  // Eén dag tegenover het gemiddelde van de 30 dagen ervoor. goed 0: geen oordeel, want meer is niet altijd beter
  const dagrij = (id, goed, grens) => {
    const l = reeks(), r = l[l.length - 1], t = Date.parse(r.date), v = l.filter((q) => { const g = (t - Date.parse(q.date)) / DAG; return g >= 1 && g <= 30 && q[id] != null; }).map((q) => q[id]), nu = r[id], basis = v.length >= 5 ? gem(v) : null; if (nu == null && basis == null) return null;
    const d = nu == null || basis == null ? 0 : nu - basis; return {id, nu, basis, pijl: d > 0 ? 'op' : d < 0 ? 'neer' : 'gelijk', stand: !goed || Math.abs(d) <= grens ? 'gelijk' : d * goed > 0 ? 'goed' : 'letop'};
  };
  dash.draw('slaapnacht', (el) => { if (reeks().length) list(el, 'dagreeks', [dagrij('INBED', 0), dagrij('TEKORT', -1, 0.1), dagrij('HR_NACHT', -1, 2), dagrij('HR_EERSTE', -1, 2), ...(window.garminadem?.() ? [dagrij('RESPIRATION_RATE_AVG', -1, 1), dagrij('SLAAPSTRESS', -1, 0.2)] : [])].filter(Boolean), metric, 'Nog te weinig data.'); });
  dash.draw('ademzin', (el) => { const l = reeks(), g = window.garminnacht?.(l[l.length - 1]?.date); el.textContent = g?.l != null && g.h != null ? `Je ademhaling lag in je slaap tussen ${F.d0.format(g.l)} en ${F.d0.format(g.h)} per minuut.` : ''; });
  dash.draw('eersteuur', (el) => { const l = reeks(), r = l[l.length - 1]; el.textContent = r?.HR_EERSTE != null && r.HR_NACHT != null && r.HR_EERSTE - r.HR_NACHT >= 3 ? 'In het eerste uur was je hartslag hoger dan de rest van de nacht. Dat komt vaker voor na laat trainen, stress, alcohol of zwaar eten.' : ''; });
  dash.draw('belastingdag', (el) => { const l = reeks(); if (!l.length) return; const nu = l[l.length - 1].date === dash.params().end; el.dataset.titel = (nu ? 'Vandaag tot nu toe' : 'Deze dag') + ', je gemiddelde van 30 dagen eronder'; list(el, 'dagreeks', [dagrij('DAILY_STEPS', nu ? 0 : 1, 1000), dagrij('DAILY_CALORIES', 0), dagrij('HR_AVG_DAILY', 0)].filter(Boolean), metric, 'Nog te weinig data.'); });
  // Geeft je horloge iets niet door, dan is er ook geen lege grafiek
  dash.onData(() => { const l = reeks(), st = dash.data('dagreeks').status; if (st === 'loading') return; ['slaapnacht', 'belastingdag'].forEach((id) => { const el = document.getElementById(id); if (el.hidden !== !l.length) el.hidden = !l.length; }); [['w-calorie', 'DAILY_CALORIES'], ['w-daghart', 'HR_AVG_DAILY'], ['w-efficientie', 'EFFICIENTIE']].forEach(([id, k]) => { const el = document.getElementById(id), uit = l.slice(-7).filter((r) => r[k] != null).length < 2; if (el.hidden !== uit) el.hidden = uit; }); });
  /* ---------- belasting van de dag: bereik en doel in de ring, en één zin ---------- */
  const dagbelasting = () => { const r = first('ringen', 'ring', 'belasting') || {}, dag = rows('halfjaarTot').slice(-1)[0]?.date; return {v: r.waarde, b: r.bereik, begrensd: r.begrensd, nu: dag === dash.params().end}; };
  dash.onData(() => { const {b} = dagbelasting(), d = (x) => (100 * x) / 21; all('.doelvak, .doelstreep').forEach((c) => { const vlak = c.matches('.doelvak'), van = b && (vlak ? d(b[0]) : d((b[0] + b[1]) / 2) - 0.45), lang = b && (vlak ? d(b[1] - b[0]) : 0.9); c.style.strokeDasharray = b ? `${lang} ${100 - lang}` : '0 100'; c.style.strokeDashoffset = b ? -van : 0; }); all('[data-ring=belasting]').forEach((r) => r.classList.toggle('zonderdoel', !b)); });
  dash.draw('belastingzin', (el) => {
    const {v, b, nu, begrensd} = dagbelasting(); if (v == null) { el.textContent = 'Nog te weinig gegevens over deze dag.'; return; } if (!b) { el.textContent = 'Nog geen doel: je herstel van deze dag is niet bekend.'; return; }
    const t = `${b[0]} tot ${b[1]}`; if (!nu) { el.textContent = `Je kwam op ${F.d1.format(v)}. Je bereik was ${t}.`; return; }
    el.textContent = v > b[1] ? `Je zit boven je bereik van ${t}. Doe nu rustig aan.` : b[0] === 6 && !begrensd ? `Je herstel is laag. Blijf vandaag onder de ${b[1]}.` : v >= b[0] ? `Je zit in je bereik van ${t}.` : begrensd ? `Je nacht was ${b[0] === 10 ? 'goed' : 'redelijk'}, maar je HRV is al langer laag. Houd het vandaag op ${t}.` : b[0] === 10 ? `Je kunt een gemiddelde inspanning aan: ${t}.` : `Je bent goed hersteld: ${t} kan vandaag.`;
  });
  dash.draw('belastinguitleg', (el) => { const {b} = dagbelasting(); el.textContent = b ? `Van 0 tot 21. Grijs is je bereik van ${b[0]} tot ${b[1]}, het streepje je doel.` : 'Van 0 tot 21.'; el.textContent += persoon.mistHartslag() ? ' OpenAthlete mist je maximale hartslag of rusthartslag en telt je trainingen daarom niet mee. Vul die daar in.' : persoon.andereFormule() ? ` OpenAthlete rekent je trainingen met de formule voor ${persoon.geslacht() === 'vrouw' ? 'mannen' : 'vrouwen'}, omdat je geslacht daar anders staat of ontbreekt.` : ''; });
  /* ---------- slaapfases van één nacht, naast wat voor jou normaal is ---------- */
  dash.draw('slaapfasen', (el) => {
    const nacht = rows('laatsteNacht')[0], alle = rows('nachten'), i = alle.findIndex((r) => r.date === nacht?.date), n = alle[i]; if (dash.data('nachten').status === 'loading') return;
    if (!n) { el.replaceChildren(h('p', 'muted', 'Van deze nacht zijn geen fases bekend.')); return; }
    const wak = new Map(rows('metingenTot').map((r) => [r.date, r.SLEEP_AWAKE_DURATION])), uur = (r, k) => (k === 'wakker' ? wak.get(r.date) ?? null : r[k]), voor = alle.slice(Math.max(0, i - 30), i), totaal = n.diep + n.rem + n.licht + (uur(n, 'wakker') || 0);
    const bereik = (k) => { const v = voor.map((r) => uur(r, k)).filter((x) => x != null); if (v.length < 7) return null; const g = gem(v), sd = Math.sqrt(gem(v.map((x) => (x - g) ** 2))); return [Math.max(0, g - sd), g + sd]; };
    const tijd = window.nachtkeuze?.stukken(), opTijd = !!tijd && nachtkeuze.tijden, NR = {diep: 0, licht: 1, rem: 2, wakker: 3}, focus = el.contains(document.activeElement) ? document.activeElement.dataset.fase : null;
    // Met tijden: een knop met de momenten waarop je in deze fase zat
    const tijdrij = ([k, naam, kleur], v) => {
      const nr = NR[k], aan = nachtkeuze.fase == null || nachtkeuze.fase === nr, balk = h('span', 'fasebaan'), l = tijd.l.filter((q) => q.k === nr); l.forEach((q) => { const i_ = h('i'); i_.style.cssText = `left: ${(100 * q.van) / tijd.eind}%; width: ${Math.max(0.5, (100 * (q.tot - q.van)) / tijd.eind)}%; background: ${aan ? kleur : 'var(--muted)'}`; balk.append(i_); });
      const pc = h('span', 'deel', Math.round((100 * v) / totaal) + '%'), b = h('button', 'fase tijd' + (nachtkeuze.fase === nr ? ' gekozen' : aan ? '' : ' uit'), h('span', 'label', naam, pc), h('span', 'number', F.uur.format(v)), balk); if (aan) pc.style.color = kleur;
      b.type = 'button'; b.dataset.fase = nr; b.setAttribute('aria-pressed', String(nachtkeuze.fase === nr)); b.setAttribute('aria-label', `${naam}, ${F.uur.format(v)} uur${l.length ? ': ' + l.map((q) => `${tijd.klok(q.van)} tot ${tijd.klok(q.tot)}`).join(', ') : ''}`); b.addEventListener('click', () => nachtkeuze.kies(nr)); return b;
    };
    const rij = ([k, naam, kleur]) => {
      const v = uur(n, k); if (v == null) return ''; if (opTijd) return tijdrij([k, naam, kleur], v); const b = bereik(k), deel = Math.round((100 * v) / totaal), p = (x) => Math.min(100, (100 * x) / totaal), balk = h('span', 'fasebaan', h('i')); balk.firstChild.style.cssText = `width: ${p(v)}%; background: ${kleur}`;
      if (b) { const m = h('b'); m.style.cssText = `left: ${p(b[0])}%; width: ${Math.max(1.5, p(b[1]) - p(b[0]))}%`; balk.append(m); } balk.setAttribute('role', 'img'); balk.setAttribute('aria-label', b ? `Normaal ${F.uur.format(b[0])} tot ${F.uur.format(b[1])}` : naam);
      const pc = h('span', 'deel', deel + '%'); pc.style.color = kleur; return h('div', 'fase', h('span', 'label', naam, pc), h('span', 'number', F.uur.format(v)), balk);
    };
    const herst = n.rem + n.diep, vg = gem(voor.map((r) => r.rem + r.diep)), op = vg == null ? 0 : Math.round((herst - vg) * 60), pijl = h('span', 'muted', op ? (op > 0 ? '▲ ' : '▼ ') : '', vg == null ? '' : 'normaal ' + F.uur.format(vg)); if (Math.abs(op) > 5) pijl.style.color = inkt[op > 0 ? 'goed' : 'slecht'];
    const teken2 = h('i', 'tweekleur');
    el.replaceChildren(...(opTijd ? [h('p', 'muted fasehint', 'Tik op een fase om hem in je hartslag te zien.')] : voor.length >= 7 ? [h('p', 'muted faseuitleg', h('i'), 'Jouw normale bereik, 30 nachten')] : []), ...[['wakker', 'Wakker', 'var(--awake)'], ['licht', 'Licht', 'var(--light)'], ['diep', 'Diep', 'var(--deep)'], ['rem', 'REM', 'var(--rem)']].map(rij).filter(Boolean), h('div', 'fase samen', h('span', 'label', teken2, 'Herstellende slaap'), h('span', 'number', F.uur.format(herst)), h('span', 'muted sub', 'REM en diep samen'), pijl)); if (focus) el.querySelector(`[data-fase="${focus}"]`)?.focus({preventScroll: true});
  });
})();
