// Eigen weekdoelen, en een overzicht per week en maand. Alles komt uit de metingen die de app al heeft; doelen blijven op dit toestel.
(() => {
  const DAG = 864e5, plus = (d, n) => new Date(Date.parse(d) + n * DAG).toISOString().slice(0, 10), ma = (d) => plus(d, -((new Date(Date.parse(d)).getUTCDay() + 6) % 7)), gem = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null), klem = (v, a, b) => Math.max(a, Math.min(b, v));
  const reeks = () => rows('dagreeks'), laatste = () => { const l = reeks(); return l[l.length - 1]?.date; };
  // Elke training één keer, ook als horloge en telefoon hem allebei doorgaven. Kracht die je alleen in Cadence logde, telt ook
  const trainingen = (d) => { const l = []; rows('trainingen').filter((r) => r.date === d && r.movingMinutes > 0).forEach((r) => { if (!l.some((q) => Math.abs(Date.parse(q.start) - Date.parse(r.start)) <= 6e5)) l.push(r); }); return l; };
  const krachtdag = (d) => !!window.krachtgelogd?.(d) || trainingen(d).some(isKracht), aantal = (d) => { const l = trainingen(d); return l.length + (window.krachtgelogd?.(d) && !l.some(isKracht) ? 1 : 0); };

  /* ---------- doelen ---------- */
  // per: het getal per dag of nacht, week: hoe vaak per week. Zonder per is week het hele doel
  const DOEL = {
    training: {naam: 'Trainingsminuten', uitleg: 'Zware minuten tellen dubbel', kleur: 'var(--strain)', eenheid: 'min', week: () => persoon.trainDoel(), stap: 10, van: 30, tot: 1000, aan: true},
    slaap: {naam: 'Genoeg slaap', kleur: 'var(--sleep)', per: () => persoon.slaapMin(), pstap: 0.25, pvan: 5, ptot: 11, ptekst: (v) => F.uur.format(v) + ' uur per nacht', soort: 'nachten', week: () => 7, stap: 1, van: 1, tot: 7, aan: true},
    stappen: {naam: 'Stappen', kleur: 'var(--action)', per: () => persoon.stapDoel(), pstap: 500, pvan: 1000, ptot: 40000, ptekst: (v) => F.d0.format(v) + ' stappen per dag', soort: 'dagen', week: () => 7, stap: 1, van: 1, tot: 7, aan: true},
    trainingen: {naam: 'Trainingen', uitleg: 'Alle sporten samen', kleur: 'var(--strain)', eenheid: 'keer', week: () => 4, stap: 1, van: 1, tot: 21},
    kracht: {naam: 'Dagen met krachttraining', kleur: 'var(--rem)', eenheid: 'dagen', week: () => 3, stap: 1, van: 1, tot: 7},
    volume: {naam: 'Krachtvolume', uitleg: 'Gewicht keer herhalingen, uit Cadence', kleur: 'var(--rem)', eenheid: 'kg', week: () => 10000, stap: 1000, van: 1000, tot: 200000, kan: () => !!window.krachtgelogd && !!dash.bewaard('kracht')},
  };
  const instel = () => { const b = dash.bewaard('doelen') || {}; return Object.fromEntries(Object.entries(DOEL).map(([id, o]) => { const q = b[id] || {}, goed = (v, a, z, std) => (typeof v === 'number' && v >= a && v <= z ? v : std); return [id, {aan: q.aan ?? !!o.aan, week: goed(q.week, o.van, o.tot, o.week()), per: o.per ? goed(q.per, o.pvan, o.ptot, o.per()) : null}]; })); };
  const zet = (id, wat) => { const b = dash.bewaard('doelen') || {}; dash.bewaar('doelen', {...b, [id]: {...b[id], ...wat}}); dash.setParams({}); };
  // nu is null als het nooit gemeten is; dat is iets anders dan 0
  const stand = (id, q, dagen) => {
    const ooit = (k) => reeks().some((r) => r[k] != null), tel = (k, v) => (ooit(k) ? dagen.filter((r) => r[k] >= v).length : null);
    if (id === 'training') return ooit('TRAINMIN') ? Math.round(dagen.reduce((a, r) => a + (r.TRAINMIN || 0), 0)) : null;
    if (id === 'slaap') return tel('SLEEP_DURATION', q.per); if (id === 'stappen') return tel('DAILY_STEPS', q.per);
    if (id === 'trainingen') return dagen.reduce((a, r) => a + aantal(r.date), 0); if (id === 'kracht') return dagen.filter((r) => krachtdag(r.date)).length;
    return Math.round(dagen.reduce((a, r) => a + (r.VOLUME || 0), 0));
  };
  const actief = () => Object.entries(instel()).filter(([id, q]) => q.aan && (DOEL[id].kan?.() ?? true));
  // Elke dag gekozen: dan telt tot en met vandaag, zodat je op dinsdag niet al achterloopt
  const lijst = (dagen, vol = 7) => actief().map(([id, q]) => ({id, ...DOEL[id], q, nu: stand(id, q, dagen), doel: DOEL[id].soort && q.week === 7 ? vol : q.week}));
  const rij = (o) => { const m = h('span', 'meter'), af = o.nu != null && o.nu >= o.doel; m.style.cssText = `--color: ${o.kleur}; --value: ${o.nu == null ? 0 : Math.min(100, (100 * o.nu) / o.doel)}%`; return h('div', 'goal', h('span', '', o.naam, o.per ? h('span', 'muted onderregel', o.ptekst(o.q.per)) : '', af ? h('span', 'sr', ', gehaald') : ''), h('span', 'number' + (af ? ' gehaald' : ''), show(o.nu, 'd0') + ' ', h('small', '', `/ ${F.d0.format(o.doel)} ${o.soort || o.eenheid}`)), m); };
  dash.draw('planlijst', (el) => { const d = laatste(); if (!d) { if (dash.data('dagreeks').status !== 'loading') el.replaceChildren(h('p', 'muted', 'Er zijn nog geen metingen van deze week.')); return; } const w = ma(d), l = lijst(reeks().filter((r) => r.date >= w), Math.round((Date.parse(d) - Date.parse(w)) / DAG) + 1); el.replaceChildren(...(l.length ? l.map(rij) : [h('p', 'muted', 'Je hebt nog geen weekdoelen gekozen.')])); });

  // De knoppen blijven staan en krijgen alleen een nieuwe stand, anders verdwijnt de knop onder je vinger
  const knop = (naam, ic, doe) => { const b = h('button', 'tap', icon(ic)); b.type = 'button'; b.setAttribute('aria-label', naam); b.addEventListener('click', doe); return b; };
  const teller = (tekst, id, veld, o) => {
    const [stap, van, tot] = veld === 'per' ? [o.pstap, o.pvan, o.ptot] : [o.stap, o.van, o.tot], doe = (n) => () => zet(id, {[veld]: klem(Math.round((instel()[id][veld] + n * stap) / stap) * stap, van, tot)}), min = knop(`${o.naam}: ${tekst.toLowerCase()} lager`, 'min', doe(-1)), meer = knop(`${o.naam}: ${tekst.toLowerCase()} hoger`, 'plus', doe(1)), getal = h('span', 'number'); getal.setAttribute('aria-live', 'polite');
    return {el: h('div', 'vervolg', h('span', 'muted', tekst), h('div', 'teller breed', min, getal, meer)), zet: (v) => { getal.textContent = veld === 'per' && id === 'slaap' ? F.uur.format(v) : F.d0.format(v); min.disabled = v <= van; meer.disabled = v >= tot; }};
  };
  const norm = {training: () => `Richtlijn voor jouw leeftijd: ${persoon.trainDoel()} minuten`, slaap: () => `Richtlijn voor jouw leeftijd: minstens ${persoon.slaapMin()} uur`, stappen: () => `Norm voor jouw leeftijd: ${F.d0.format(persoon.stapDoel())} stappen`};
  dash.draw('doelkeuze', (el) => {
    const l = Object.entries(DOEL).filter(([, o]) => o.kan?.() ?? true), sleutel = l.map(([id]) => id).join() + persoon.leeftijd();
    if (el.dataset.sleutel !== sleutel) {
      el.dataset.sleutel = sleutel; el.rijen = {};
      el.replaceChildren(...l.map(([id, o]) => {
        const kies = (a) => { const b = h('button', '', a ? 'Aan' : 'Uit'); b.type = 'button'; b.addEventListener('click', () => zet(id, {aan: a})); return b; }, uit = kies(false), aan = kies(true), per = o.per && teller(o.soort === 'nachten' ? 'Uur per nacht' : 'Stappen per dag', id, 'per', o), week = teller(o.soort ? (o.soort === 'nachten' ? 'Nachten per week' : 'Dagen per week') : `Per week, in ${o.eenheid === 'min' ? 'minuten' : o.eenheid === 'keer' ? 'aantal' : o.eenheid}`, id, 'week', o), meer = h('div', 'vol', per && per.el, week.el);
        const r = h('div', 'vraag', h('span', 'vtekst', o.naam, h('span', 'muted onderregel', norm[id]?.() || o.uitleg || '')), h('div', 'janee', uit, aan), meer); r.setAttribute('role', 'group'); r.setAttribute('aria-label', o.naam);
        el.rijen[id] = (q) => { uit.setAttribute('aria-pressed', !q.aan); aan.setAttribute('aria-pressed', q.aan); meer.hidden = !q.aan; per?.zet(q.per); week.zet(q.week); }; return r;
      }));
    }
    const q = instel(); l.forEach(([id]) => el.rijen[id](q[id]));
  });
  document.getElementById('doelstandaard').addEventListener('click', () => { dash.bewaar('doelen', null); dash.setParams({}); });

  /* ---------- overzicht per week en maand ---------- */
  const kijk = {soort: 'week', n: 0};
  const periode = (n) => {
    const eind = laatste(); if (!eind) return null; let van, tot;
    if (kijk.soort === 'week') { van = plus(ma(eind), -7 * n); tot = plus(van, 6); } else { const d = new Date(eind.slice(0, 7) + '-01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() - n); van = d.toISOString().slice(0, 10); d.setUTCMonth(d.getUTCMonth() + 1); tot = plus(d.toISOString().slice(0, 10), -1); }
    const l = reeks(), dagen = l.filter((r) => r.date >= van && r.date <= tot); return {van, tot, dagen, lengte: Math.round((Date.parse(tot) - Date.parse(van)) / DAG) + 1, loopt: tot > eind, compleet: !!l.length && l[0].date <= van};
  };
  // sleutel, naam, wat is goed (1 hoger, -1 lager, 0 geen oordeel), vanaf welk verschil het telt
  const RIJEN = [['Herstel en lichaam', [['herstel', 1, 3], ['HRV_LAST_NIGHT_AVG', 1, 3], ['HR_REST', -1, 1], ['RESPIRATION_RATE_AVG', 0, 0.5]]], ['Slaap', [['SLEEP_DURATION', 1, 0.17], ['SLEEP_SCORE', 1, 3], ['GEHAALD', 1, 3], ['rem', 0, 0.1], ['diep', 0, 0.1]]], ['Belasting', [['INSPANNING', 0, 1], ['DAILY_STEPS', 1, 500]]]];
  const midden = (p, k) => { if (!p) return null; const v = p.dagen.filter((r) => !persoon.loopt(r.date, k)).map((r) => r[k]).filter((q) => q != null); return v.length >= (p.loopt ? Math.max(1, Math.min(kijk.soort === 'week' ? 3 : 10, Math.ceil(p.dagen.length * 0.6))) : kijk.soort === 'week' ? 3 : 10) ? gem(v) : null; };
  const afgerond = (k, v) => { const f = M[k].fmt === 'uur' ? 60 : M[k].fmt === 'd1' || M[k].fmt === 's1' ? 10 : 1; return Math.round(v * f) / f; };
  const eenheid = (k) => (M[k].eenheid === '%' ? '%' : M[k].eenheid ? ' ' + M[k].eenheid : ''), tekst = (k, v) => F[M[k].fmt].format(v);
  const pijl = (d, goed, t) => h('span', 'tverschil ' + (!goed || !d ? '' : d * goed > 0 ? 'goed' : 'slecht'), d ? (d > 0 ? '▲ ' : '▼ ') + t : 'gelijk');
  const waarde = (naam, v, e, ver, naar_) => { const r = h(naar_ ? 'a' : 'div', 'row', h('span', '', naam, ver ? h('span', 'muted onderregel', ver.basis) : ''), h('span', 'rwaarde', number(v, e), ver?.pijl)); if (naar_) { r.href = '#trend'; r.dataset.trend = naar_; } return r; };
  const vorigNaam = () => (kijk.soort === 'week' ? 'week ervoor' : 'maand ervoor');
  const deel = (titel, ...kids) => h('section', 'card list', h('h2', 'label verslagkop', titel), ...kids);
  // Zin bovenaan: hooguit twee verschillen die ertoe doen
  const zin = (nu, voor) => {
    const u = [], v = (k) => { const a = midden(nu, k), b = midden(voor, k); return a == null || b == null ? null : afgerond(k, a) - afgerond(k, b); }, her = midden(nu, 'herstel'), dh = v('herstel'), ds = v('SLEEP_DURATION'), db = v('INSPANNING');
    if (her != null) u.push(`Je herstel was gemiddeld ${F.d0.format(her)}%` + (dh == null ? '.' : Math.abs(dh) < 3 ? `, ongeveer gelijk aan de ${vorigNaam()}.` : `, ${F.d0.format(Math.abs(dh))} punten ${dh > 0 ? 'hoger' : 'lager'} dan de ${vorigNaam()}.`));
    if (ds != null && Math.abs(ds) >= 0.17) u.push(`Je sliep ${Math.round(Math.abs(ds) * 60)} minuten per nacht ${ds > 0 ? 'langer' : 'korter'}.`);
    else if (db != null && Math.abs(db) >= 1) u.push(`Je belasting lag ${F.d1.format(Math.abs(db))} punten ${db > 0 ? 'hoger' : 'lager'}.`);
    return u.join(' ') || 'Er zijn nog te weinig metingen voor een samenvatting.';
  };
  dash.draw('verslag', (el) => {
    const nu = periode(kijk.n); if (!nu) { if (dash.data('dagreeks').status !== 'loading') el.replaceChildren(h('section', 'card', h('p', 'muted', 'Er zijn nog geen metingen. Zodra je horloge gegevens doorstuurt, zie je hier je week en maand.'))); return; } const v0 = periode(kijk.n + 1), voor = v0?.compleet && v0.dagen.length ? v0 : null, uit = [];
    uit.push(h('section', 'card', h('p', 'verslagzin', zin(nu, voor)), nu.loopt ? h('p', 'muted', `Tot nu toe: ${nu.dagen.length} van de ${nu.lengte} dagen.`) : !nu.compleet ? h('p', 'muted', 'Je metingen beginnen pas tijdens deze periode.') : ''));
    const h_ = nu.dagen.map((r) => r.herstel).filter((q) => q != null);
    if (h_.length) { const g = [['Goed', 'var(--recovery-high)', h_.filter((q) => q >= 67).length], ['Matig', 'var(--recovery-mid)', h_.filter((q) => q >= 34 && q < 67).length], ['Laag', 'var(--recovery-low)', h_.filter((q) => q < 34).length]], b = h('div', 'phases'); g.filter((q) => q[2]).forEach(([, c, n]) => { const s_ = h('span'); s_.style.cssText = `flex: ${n}; --color: ${c}`; b.append(s_); }); uit.push(h('section', 'card', h('h2', 'label verslagkop', 'Herstel per dag'), b, h('div', 'verdeling', ...g.map(([t, c, n]) => { const i = h('i'); i.style.background = c; return h('span', 'muted', i, `${t}: ${n} ${n === 1 ? 'dag' : 'dagen'}`); })))); }
    const som = (p, f) => p.dagen.reduce((a, r) => a + f(r), 0), totaal = (naam, f, e, drempel) => { const a = som(nu, f), kan = voor && !nu.loopt && nu.compleet, b = kan ? som(voor, f) : null, d = kan ? a - b : 0; return a || b ? waarde(naam, F.d0.format(a), e, kan ? {basis: `${F.d0.format(b)} in de ${vorigNaam()}`, pijl: pijl(Math.abs(d) < drempel ? 0 : d, 0, F.d0.format(Math.abs(d)))} : null) : null; };
    RIJEN.forEach(([titel, l]) => {
      const r = l.map(([k, goed, drempel]) => { const a = midden(nu, k), b = midden(voor, k); if (a == null) return null; const d = b == null ? 0 : afgerond(k, a) - afgerond(k, b), min = Math.round(Math.abs(d) * 60); return waarde(M[k].naam, tekst(k, a), M[k].eenheid, b == null ? null : {basis: `${tekst(k, b)}${eenheid(k)} in de ${vorigNaam()}`, pijl: pijl(Math.abs(d) < drempel - 1e-9 ? 0 : d, goed, M[k].fmt === 'uur' ? min + ' min' : tekst(k, Math.abs(d)))}, k); }).filter(Boolean);
      if (titel === 'Belasting') r.push(...[totaal('Trainingen', (q) => aantal(q.date), '', 1), totaal('Trainingsminuten', (q) => q.TRAINMIN || 0, 'min', 10), totaal('Krachtvolume', (q) => q.VOLUME || 0, 'kg', 100)].filter(Boolean));
      if (r.length) uit.push(deel(titel, ...r));
    });
    const dag = (k, hoog) => nu.dagen.filter((r) => r[k] != null).reduce((a, r) => (!a || (hoog ? r[k] > a[k] : r[k] < a[k]) ? r : a, null), null), naamDag = (d) => when(d, {weekday: 'long', day: 'numeric', month: 'long'}), op = nu.dagen.length >= 3 ? [['Beste herstel', dag('herstel', true), 'herstel'], ['Laagste herstel', dag('herstel', false), 'herstel'], ['Langste nacht', dag('SLEEP_DURATION', true), 'SLEEP_DURATION'], ['Zwaarste dag', dag('INSPANNING', true), 'INSPANNING']].filter((q) => q[1]) : [];
    if (op.length) uit.push(deel('Opvallende dagen', ...op.map(([t, r, k]) => h('div', 'row', h('span', '', t, h('span', 'muted onderregel', naamDag(r.date))), number(tekst(k, r[k]), M[k].eenheid)))));
    if (kijk.soort === 'week') { const l = lijst(nu.dagen, nu.loopt ? nu.dagen.length : 7); if (l.length) uit.push(h('section', 'card', h('div', 'card-head', h('h2', 'label', 'Weekdoelen'), (() => { const a = h('a', 'more', 'Aanpassen ', icon('rechts')); a.href = '#doelen'; return a; })()), h('div', 'goals', ...l.map(rij)), kijk.n ? h('p', 'muted onderaan', 'Met de doelen die je nu hebt ingesteld.') : '')); }
    el.replaceChildren(...uit);
  });
  dash.draw('verslagperiode', (el) => { const p = periode(kijk.n); if (!p) return; const jaar = p.van.slice(0, 4) !== laatste().slice(0, 4); el.textContent = kijk.soort === 'maand' ? when(p.van, {month: 'long', year: 'numeric'}) : kijk.n === 0 ? 'Deze week' : `${when(p.van)} tot ${when(p.tot)}${jaar ? ' ' + p.tot.slice(0, 4) : ''}`; });
  const scherm = document.getElementById('verslag'), knoppen = [...scherm.querySelectorAll('[data-soort]')], stappen = [...scherm.querySelectorAll('[data-verslag]')];
  const blader = (n) => { kijk.n = Math.max(0, kijk.n + n); dash.setParams({verslag: kijk.n}); };
  knoppen.forEach((b) => b.addEventListener('click', () => { if (kijk.soort === b.dataset.soort) return; Object.assign(kijk, {soort: b.dataset.soort, n: 0}); dash.setParams({verslag: 0}); }));
  stappen.forEach((b) => b.addEventListener('click', () => blader(Number(b.dataset.verslag))));
  dash.onData(() => { knoppen.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.soort === kijk.soort))); const v = periode(kijk.n + 1); stappen.forEach((b) => { b.disabled = b.dataset.verslag === '-1' ? kijk.n === 0 : !v || v.dagen.length < 3; }); });
})();
