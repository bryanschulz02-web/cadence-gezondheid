// Lichaamsleeftijd: per meting een schaal met de jaren erbij, en het verloop van leeftijd en tempo. Rekent met precies dezelfde formules als het cijfer in de ring.
(() => {
  const JAAR = 2 * 183 + 1, plus = (d, n) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);
  dash.loader('jaar', {description: 'Metingen van een jaar, voor het verloop.', fn: ({answer}) => ({rows: dash.lader('halfjaar', answer)})});
  dash.loader('jaartrainingen', {description: 'Trainingen van een jaar, voor het verloop.', fn: ({answer}) => ({rows: dash.lader('trainingen', answer)})});
  dash.loader('vet', {description: 'Vetpercentage van een half jaar, van je weegschaal of met de hand ingevuld.', fn: ({answer}) => ({rows: [...new Map(((answer.series || []).find((r) => r.type === 'BODY_FAT')?.values || []).filter((r) => r.value > 2 && r.value < 70).map((r) => [r.date, {date: r.date, v: r.value}])).values()].sort((a, b) => (a.date < b.date ? -1 : 1))})});
  /* ---------- schalen ---------- */
  const min = (v) => { const m = Math.round(v); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
  const SCHAAL = {
    REGELMAAT: [40, 100, (v) => F.d0.format(v), 'van 100'], SLEEP_DURATION: [5, 10, (v) => F.uur.format(v), 'uur'], TRAINING: [0, 300, min, 'uur per week'], DAILY_STEPS: [0, 12000, (v) => F.d0.format(v), 'stappen'],
    KRACHT: [0, 240, min, 'uur per week'], VO2MAX: [15, 70, (v) => F.d1.format(v), ''], HR_REST: [35, 100, (v) => F.d0.format(v), 'bpm'], VETVRIJ: [50, 95, (v) => F.d1.format(v), '%'],
  };
  const GROEP = [['Slaap', ['REGELMAAT', 'SLEEP_DURATION']], ['Belasting', ['TRAINING', 'KRACHT', 'DAILY_STEPS']], ['Conditie', ['VO2MAX', 'HR_REST', 'VETVRIJ']]];
  // Eigen schatting, telt niet mee. Kracht: WHOOP noemt 40 minuten als grens en 2 uur als plafond en toont -1,2 jaar bij 2:20 uur; zonder kracht is het risico ongeveer 15% hoger (Momma e.a. 2022).
  // Vetvrije massa: norm van WHOOP voor jonge volwassenen, 11% meer risico per 10 punten vet (Jayedi e.a. 2022)
  const SCHATTING = {
    KRACHT: (v) => (v < 40 ? 1.6 * (1 - v / 40) : (-1.2 * (Math.min(120, v) - 40)) / 80),
    VETVRIJ: (v) => { const j = persoon.leeftijd(), n = {man: 80, vrouw: 67}[persoon.geslacht()]; return j < 18 || j >= 40 || !n ? null : 10 * Math.log(1.11) * Math.max(0, (n - v) / 10); },
  };
  const effect = (metric, v) => (SCHATTING[metric] ? SCHATTING[metric](v) : dash.bereken('leeftijdseffect', [{metric, halfjaar: v}], rows('leeftijd'))[0]?.jaren);
  const kleur = (j) => { if (j == null || Math.abs(j) < 0.15) return 'var(--grijs)'; const s = Math.round(35 + 65 * Math.min(1, Math.abs(j) / 3)); return `color-mix(in srgb, var(${j < 0 ? '--action' : '--oranje'}) ${s}%, var(--track))`; };
  const extra = () => {
    const l = [], eind = days()[chosen()], t = rows('trainingenTot').filter(isKracht), uniek = [];
    [...t].sort((a, b) => b.movingMinutes - a.movingMinutes).forEach((r) => { if (r.movingMinutes > 0 && !uniek.some((q) => Math.abs(Date.parse(q.start) - Date.parse(r.start)) <= 6e5)) uniek.push(r); });
    const per = (dagen) => (uniek.filter((r) => (Date.parse(eind) - Date.parse(r.date)) / DAY < dagen).reduce((a, r) => a + r.movingMinutes, 0) * 7) / dagen, vet = persoon.atleet()?.vet;
    l.push({metric: 'KRACHT', naam: 'Krachttraining', halfjaar: uniek.length ? per(182) : null, maand: uniek.length ? per(28) : null, buiten: true}); const m = rows('vet'), gemVet = (dagen) => { const q = m.filter((r) => { const g = (Date.parse(eind) - Date.parse(r.date)) / DAY; return g >= 0 && g < dagen; }); return q.length ? 100 - q.reduce((a, r) => a + r.v, 0) / q.length : null; };
    const half = gemVet(183) ?? (vet ? 100 - vet : null); if (half != null) l.push({metric: 'VETVRIJ', naam: 'Vetvrije massa', halfjaar: half, maand: gemVet(28), buiten: true}); return l;
  };
  const balk = (r, maand) => {
    const [a, b, tekst, eenheid] = SCHAAL[r.metric], op = (v) => Math.max(0, Math.min(100, (100 * (v - a)) / (b - a))), wijzer = (cls, v) => { const i = h('i', cls); i.style.left = op(v) + '%'; return i; };
    const vakken = h('span', 'svakken', ...Array.from({length: 10}, (_, i) => { const q = h('i'); q.style.background = kleur(effect(r.metric, a + ((i + 0.5) * (b - a)) / 10)); return q; })), w = h('span', 'swaarde number', tekst(r.halfjaar), h('small', '', (eenheid === '%' ? '' : ' ') + eenheid)), plek = op(r.halfjaar);
    w.style.left = Math.max(12, Math.min(86, plek)) + '%'; const s_ = h('span', 'schaal', w, wijzer('swijs', r.halfjaar), vakken, maand == null ? '' : wijzer('swijs maand', maand)); s_.setAttribute('role', 'img'); s_.setAttribute('aria-label', `Half jaar ${tekst(r.halfjaar)} ${eenheid}` + (maand == null ? '' : `, laatste maand ${tekst(maand)}`)); return s_;
  };
  window.schaalrij = (r) => {
    const b = r.buiten ? r : first('bijdragen', 'metric', r.metric), kop = h('summary', 'schaalkop'), leeg = r.halfjaar == null, j = r.buiten || leeg ? null : r.jaren, c = h('span', 'number', j == null ? '—' : F.s1.format(j), j == null ? '' : h('small', '', ' jaar'));
    if (r.buiten) c.replaceChildren(h('span', 'muted', 'telt niet mee')); else c.style.color = j == null || Math.abs(j) < 0.05 ? '' : j < 0 ? 'var(--action)' : 'var(--oranje)'; c.classList.add('sjaren');
    kop.append(h('span', 'label', r.naam), icon('rechts'), leeg ? h('span', 'muted sleeg', r.metric === 'KRACHT' ? 'Geen krachttraining gevonden in OpenAthlete' : 'Nog te weinig gegevens') : balk(r, b?.maand), c); return kop;
  };
  // Uitleg onder de twee metingen die niet meetellen
  window.schaaluitleg = (r) => {
    const v = r.halfjaar == null ? null : SCHATTING[r.metric](r.halfjaar), t = r.metric === 'KRACHT' ? 'WHOOP rekent jaren af vanaf 40 minuten per week, tot hoogstens 2 uur.' : persoon.leeftijd() < 40 ? `De norm van WHOOP is ${persoon.geslacht() === 'man' ? 80 : 67}% voor jonge volwassenen.` : 'WHOOP geeft alleen een norm voor jonge volwassenen.';
    return [h('p', 'muted', t), h('p', 'muted', v == null ? 'Telt niet mee in je lichaamsleeftijd.' : `Zou je lichaamsleeftijd ongeveer ${Math.abs(v) < 0.05 ? 'niet' : F.d1.format(Math.abs(v)) + ' jaar ' + (v < 0 ? 'lager' : 'hoger')} maken. Dat is onze eigen ruwe schatting, geen formule van WHOOP. Daarom telt hij niet mee.`)];
  };
  window.schaalgroepen = (maak) => { const alle = [...rows('leeftijdseffect'), ...extra()]; return GROEP.map(([naam, ids]) => h('section', 'card list schaalgroep', h('h2', 'label lijstkop', naam), ...ids.map((id) => alle.find((r) => r.metric === id)).filter(Boolean).map(maak))); };

  /* ---------- verloop: elke week opnieuw uitgerekend over het half jaar ervoor ---------- */
  let geheugen = [];
  const ID = ['jaar', 'jaartrainingen', 'bedtijden', 'metingen'], sleutelNu = () => [days()[days().length - 1], persoon.geslacht(), JSON.stringify(dash.profiel()), window.zoneversie?.(), ...ID.map((id) => dash.ruw(id))], gelijk = (a, b) => !!a && a.every((v, i) => v === b[i]);
  function* reken() {
    const sleutel = sleutelNu(), eind = sleutel[0], uit = [], [jaar, tr, bed, met] = ID.map((id) => dash.data(id).data || []), R = dash.bereken;
    if (eind) for (let w = 26; w >= 0; w--) {
      yield;
      const tot = plus(eind, -7 * w), van = plus(tot, -183), half = jaar.filter((r) => r.date >= van && r.date <= tot); if (half.length < 90 || Date.parse(tot) - Date.parse(half[half.length - 1].date) > 7 * DAY) continue;
      try {
        const g = R('grenzen', half, met), tm = R('trainingsminuten', tr.filter((r) => r.date >= van && r.date <= tot), g), bij = R('bijdragen', half, R('trainingstijd', tm, half, g), R('regelmaat', R('regelmaatPerDag', R('slaaptijden', half, bed)), half)), l = R('leeftijd', half), a = R('lichaamsleeftijd', R('leeftijdseffect', bij, l), l)[0], t = R('tempo', bij)[0];
        if (a?.leeftijd != null) uit.push({date: tot, v: a.leeftijd, onder: a.onder, echt: l[0].precies, tempo: t?.tempo ?? null});
      } catch (e) { console.warn('verloop', e.message); }
    }
    geheugen = [sleutel, uit];
  }
  const vers = () => gelijk(geheugen[0], sleutelNu()), verloop = () => { if (!vers()) for (const _ of reken()); return geheugen[1]; };
  // Na de beweging van het scherm, week voor week, zodat niets hapert
  let bezigMet = null;
  const start = () => {
    const s = sleutelNu(); if (gelijk(bezigMet, s)) return; bezigMet = s; const g = reken();
    const stap = () => { if (bezigMet !== s) return; if (document.querySelector('.toneel')) { setTimeout(stap, 120); return; } const t = performance.now(); let k; do k = g.next(); while (!k.done && performance.now() - t < 6); if (!k.done) { setTimeout(stap, 8); return; } bezigMet = null; ['leeftijdlijn', 'leeftijdlijnzin', 'tempolijn'].forEach((n) => dash.draw(n)); };
    setTimeout(stap, 60);
  };
  const klaar = (el) => {
    if (persoon.leeftijd() < 18 || !persoon.geslacht()) { el.replaceChildren(h('p', 'muted', waaromLeeg())); return null; }
    dash.eens('jaar'); dash.eens('jaartrainingen'); const st = ['jaar', 'jaartrainingen'].map((id) => dash.data(id).status);
    if (st.includes('loading')) { el.replaceChildren(h('p', 'muted', 'Laden…')); return null; } if (st.includes('error')) { el.replaceChildren(h('p', 'muted', 'Het verloop kon niet laden.')); return null; }
    if (!vers()) { start(); if (!el.querySelector('svg')) el.replaceChildren(h('p', 'muted', 'Laden…')); return null; }
    const l = verloop(); if (l.length < 4) { el.replaceChildren(h('p', 'muted', 'Nog te weinig gegevens. Na ongeveer vier maanden meten staat hier een lijn.')); return null; } return l;
  };
  const pad = (p) => p.map(([x, y], i) => (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1)).join('');
  const teken = (el, l, sc, naam, astekst, tip, lijnen) => {
    el.replaceChildren(); const f = frame(el, naam, sc.guides, astekst), n = l.length, x = (i) => f.left + 4 + (i * (f.right - f.left - 8)) / (n - 1), y = (v) => f.bottom - ((v - sc.min) / (sc.max - sc.min)) * (f.bottom - f.top);
    sc.guides.forEach((g) => f.svg.append(s('path', {class: 'grid', d: `M${f.left} ${y(g)}H${f.right}`}), s('text', {class: 'axis', x: 0, y: y(g) + 3.5}, astekst(g)))); lijnen(f, x, y);
    let vorige = -99; l.forEach((r, i) => { const m = when(r.date, {month: 'short'}); if (i && m === when(l[i - 1].date, {month: 'short'})) return; if (x(i) - vorige < 40 || f.right - x(i) < 34) return; vorige = x(i); f.svg.append(s('text', {x: x(i), y: f.H - 6, 'text-anchor': i ? 'middle' : 'start'}, m)); }); f.svg.append(s('text', {class: 'now', x: f.right, y: f.H - 6, 'text-anchor': 'end'}, 'Nu'));
    probe(el, f, l.map((_, i) => x(i)), (i) => tip(l[i]));
  };
  const toen = (l) => l[Math.max(0, l.length - 14)], weken = (l) => Math.min(13, l.length - 1);
  dash.draw('leeftijdlijn', (el) => {
    const l = klaar(el); if (!l) return; const laatste = l[l.length - 1], alles = l.flatMap((r) => [r.v, r.echt]), lo = Math.floor(Math.min(...alles) - 0.5), hi = Math.ceil(Math.max(...alles) + 0.5), stap = Math.max(1, Math.ceil((hi - lo) / 4)), max = lo + stap * Math.ceil((hi - lo) / stap), sc = {min: lo, max, guides: Array.from({length: (max - lo) / stap + 1}, (_, i) => max - i * stap)};
    teken(el, l, sc, `Lichaamsleeftijd van ${when(l[0].date)} tot nu: van ${F.d1.format(l[0].v)} naar ${F.d1.format(laatste.v)}`, (g) => F.d0.format(g), (r) => [when(r.date), `${r.onder ? '<18' : F.d1.format(r.v)}, echt ${F.d1.format(r.echt)}`], (f, x, y) => {
      f.svg.append(s('path', {class: 'lijn', d: pad(l.map((r, i) => [x(i), y(r.echt)])), style: 'stroke: var(--text)'})); let deel = [];
      l.forEach((r, i) => { const k = r.v < r.echt; if (deel.length && deel.k !== k) { f.svg.append(s('path', {class: 'lijn', d: pad([...deel, [x(i), y(r.v)]]), style: `stroke: var(${deel.k ? '--action' : '--oranje'})`})); deel = []; } deel.k = k; deel.push([x(i), y(r.v)]); }); if (deel.length > 1) f.svg.append(s('path', {class: 'lijn', d: pad(deel), style: `stroke: var(${deel.k ? '--action' : '--oranje'})`}));
      const e = x(l.length - 1), jong = laatste.v < laatste.echt, dicht = Math.abs(y(laatste.v) - y(laatste.echt)) < 26, tekst = (v, kleur_, boven, t) => f.svg.append(s('circle', {class: 'punt', cx: e, cy: y(v), r: 3.6, style: `stroke: ${kleur_}`}), s('text', {class: 'value omlijnd', x: f.right, y: y(v) + (boven ? -9 : 19), 'text-anchor': 'end', style: `fill: ${kleur_}`}, t));
      tekst(laatste.echt, 'var(--text)', jong || !dicht, F.d1.format(laatste.echt)); tekst(laatste.v, jong ? 'var(--action)' : 'var(--oranje)', !jong || !dicht, laatste.onder ? '<18' : F.d1.format(laatste.v));
    });
  });
  dash.draw('leeftijdlijnzin', (el) => {
    const l = persoon.leeftijd() >= 18 && persoon.geslacht() && dash.data('jaar').status === 'ok' && dash.data('jaartrainingen').status === 'ok' ? (vers() ? verloop() : null) : []; if (!l) return; if (l.length < 4) { el.textContent = ''; return; }
    const a = toen(l), b = l[l.length - 1], d = Math.round(10 * (b.v - a.v)) / 10; el.textContent = b.onder && a.onder ? 'Je lichaamsleeftijd bleef al die tijd onder de 18.' : `Je lichaamsleeftijd ${Math.abs(d) < 0.3 ? 'bleef ongeveer gelijk' : `${d > 0 ? 'steeg' : 'daalde'} ${F.d1.format(Math.abs(d))} jaar`} in ${weken(l)} weken.`;
  });
  dash.draw('tempolijn', (el) => {
    const alle = klaar(el); if (!alle) return; const l = alle.filter((r) => r.tempo != null); if (l.length < 4) { el.replaceChildren(h('p', 'muted', 'Nog te weinig gegevens.')); return; } const eind = l[l.length - 1];
    teken(el, l, {min: -1, max: 3, guides: [3, 2, 1, 0, -1]}, `Tempo van ${when(l[0].date)} tot nu: van ${F.d1.format(l[0].tempo)} naar ${F.d1.format(eind.tempo)}`, (g) => g + 'x', (r) => [when(r.date), F.d1.format(r.tempo) + 'x'], (f, x, y) => {
      f.svg.append(s('path', {class: 'lijn', d: `M${f.left} ${y(1)}H${f.right}`, style: 'stroke: var(--muted); stroke-width: 1'}), s('path', {class: 'lijn', d: pad(l.map((r, i) => [x(i), y(r.tempo)])), style: 'stroke: var(--recovery)'}), s('circle', {class: 'punt', cx: x(l.length - 1), cy: y(eind.tempo), r: 3.6, style: 'stroke: var(--recovery)'}), s('text', {class: 'value omlijnd', x: f.right, y: y(eind.tempo) + (eind.tempo > 2.6 ? 20 : -10), 'text-anchor': 'end', style: 'fill: var(--recovery)'}, F.d1.format(eind.tempo) + 'x'));
    });
  });
  window.verloop = verloop; // voor de proef

  /* ---------- vetvrije massa en vet per maand ---------- */
  // Hoogstens zes kalendermaanden; een maand telt vanaf drie metingen
  const vetmaanden = () => {
    const alle = rows('vet'), eind = days()[days().length - 1]; if (!alle.length || !eind) return {l: [], m: []};
    const [jr, mn] = eind.split('-').map(Number), van = new Date(Date.UTC(jr, mn - 6, 1)).toISOString().slice(0, 10), l = alle.filter((r) => r.date >= van && r.date <= eind), per = new Map();
    l.forEach((r) => { const k = r.date.slice(0, 7); per.set(k, [...(per.get(k) || []), r]); });
    return {l, m: [...per.values()].filter((q) => q.length >= 3).map((q) => ({van: q[0].date, tot: q[q.length - 1].date, v: q.reduce((a, r) => a + r.v, 0) / q.length}))};
  };
  // Staat buiten de kaart, want een verborgen kaart tekent zichzelf niet
  dash.onData(() => {
    const el = document.getElementById('vetverloop'); if (!el) return; if (current === 'leeftijd' && persoon.leeftijd() >= 18) dash.eens('vet');
    const st = dash.data('vet').status, uit = persoon.leeftijd() < 18 || !(vetmaanden().l.length || (persoon.atleet()?.vet && st === 'error')); if (el.hidden !== uit) el.hidden = uit;
  });
  const pct = (v) => F.d1.format(v) + '%';
  dash.draw('vetlijn', (el) => {
    const {l, m} = vetmaanden(); if (dash.data('vet').status === 'error') { el.replaceChildren(h('p', 'muted', 'Je vetpercentage kon niet laden.')); return; }
    if (!m.length) { el.replaceChildren(h('p', 'muted', 'Nog te weinig metingen. Vanaf drie metingen in een maand staat hier een lijn.')); return; }
    el.replaceChildren(); const as = (g) => g + '%', guides = [100, 75, 50, 25, 0], laatste = m[m.length - 1], f = frame(el, 'Per maand: ' + m.map((r) => `${when(r.van, {month: 'long'})} ${pct(100 - r.v)} vetvrij en ${pct(r.v)} vet`).join(', '), guides, as);
    const a = Date.parse(l[0].date), b = Math.max(Date.parse(l[l.length - 1].date), a + 14 * DAY), x = (d) => f.left + 4 + ((Date.parse(d) - a) / (b - a)) * (f.right - f.left - 8), y = (v) => f.bottom - (v / 100) * (f.bottom - f.top);
    guides.forEach((g) => f.svg.append(s('path', {class: 'grid', d: `M${f.left} ${y(g)}H${f.right}`}), s('text', {class: 'axis', x: 0, y: y(g) + 3.5}, as(g))));
    // Van achter naar voor: past een getal niet naast het volgende, dan vervalt het oudere
    const plekken = []; let grens = Infinity; [...m].reverse().forEach((r, i) => { const x1 = x(r.van), x2 = Math.max(x(r.tot), x1 + 6), eind = !i && x2 - x1 < 34, tx = eind ? x2 : x1, begin = eind ? tx - 34 : tx; const past = begin >= f.left - 2 && (eind ? tx : tx + 34) <= grens; if (past) grens = begin; plekken.push({r, x1, x2, tx, eind, past}); });
    [[(v) => 100 - v, 'var(--light)'], [(v) => v, 'var(--oranje)']].forEach(([om, kleur_]) => {
      f.svg.append(s('path', {class: 'lijn vaag', d: pad(l.map((r) => [x(r.date), y(om(r.v))])), style: `stroke: ${kleur_}`}));
      plekken.forEach(({r, x1, x2, tx, eind, past}) => { f.svg.append(s('path', {class: 'maandstreep', d: `M${x1} ${y(om(r.v))}H${x2}`, style: `stroke: ${kleur_}`})); if (past) f.svg.append(s('text', {class: 'value klein omlijnd', x: tx, y: y(om(r.v)) - 8, 'text-anchor': eind ? 'end' : 'start', style: `fill: ${kleur_}`}, pct(om(r.v)))); });
      const e = l[l.length - 1]; f.svg.append(s('circle', {class: 'punt', cx: x(e.date), cy: y(om(e.v)), r: 3.6, style: `stroke: ${kleur_}`}));
    });
    plekken.forEach(({r, tx, eind, past}) => { if (past) f.svg.append(s('text', {class: r === laatste ? 'now' : '', x: tx, y: f.H - 6, 'text-anchor': eind ? 'end' : 'start'}, when(r.van, {month: 'short'}))); });
    probe(el, f, l.map((r) => x(r.date)), (i) => [when(l[i].date), `${pct(100 - l[i].v)} vetvrij, ${pct(l[i].v)} vet`]);
  });
  dash.draw('vetzin', (el) => {
    const {m} = vetmaanden(); if (m.length < 2) { el.textContent = ''; return; } const a = m[0], b = m[m.length - 1], d = Math.round(10 * (b.v - a.v)) / 10, naam = (r) => when(r.van, {month: 'long'});
    el.textContent = Math.abs(d) < 0.5 ? `Je vetpercentage bleef sinds ${naam(a)} ongeveer gelijk.` : `Je vetpercentage ${d < 0 ? 'daalde' : 'steeg'} van ${pct(a.v)} in ${naam(a)} naar ${pct(b.v)} in ${naam(b)}.`;
  });
})();
