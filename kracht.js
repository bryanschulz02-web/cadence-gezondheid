// Extra, alleen met een eigen koppeling: krachttraining uit Cadence. Sets, herhalingen en gewicht tellen mee in je belasting.
(() => {
  const DAGEN = 90, klem = (v, a, b) => Math.max(a, Math.min(b, v)), $ = (id) => document.getElementById(id), F0 = (v) => F.d0.format(v);
  let bezig = false, wacht = 0, bak = null, fout = null;
  const aan = () => !!window.koppeling?.instelling(), bewaard = () => (aan() ? dash.bewaard('kracht') : null);
  window.krachtleeg = () => { bak = null; wacht = 0; fout = null; };

  /* ---------- ophalen ---------- */
  const haal = async () => {
    const k = window.koppeling?.instelling(); if (bezig || !k || document.hidden || Date.now() < wacht || !dash.params().end) return; bezig = true;
    try {
      const a = await koppeling.vraag(k, dagVan(0), 'kracht'); if (koppeling.instelling()?.code !== k.code) return;
      fout = null; wacht = Date.now() + 6e5; const l = a.trainingen; if (JSON.stringify(l) !== JSON.stringify(dash.bewaard('kracht') || [])) { dash.bewaar('kracht', l.length ? l : null); bak = null; dash.setParams({}); }
    } catch (e) { fout = e.message; wacht = Date.now() + (e.message === 'oud' || e.message === 'opslag' ? 36e5 : 6e5); console.warn('kracht', e.message); } finally { bezig = false; }
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (!fout) wacht = Math.min(wacht, Date.now() + 2000); setTimeout(haal, 2500); } });

  /* ---------- spierbelasting: eigen schatting ---------- */
  // Per set: herhalingen x deel van je maximum x hoe dicht je bij je maximum zat. Je maximum komt uit je beste set van 90 dagen (Epley).
  // Zonder gewicht, zoals bij pull-ups, telt je hoogste aantal herhalingen. Eigen ijking: 18 sets van 8 dicht bij je beste is ongeveer 125, net als een uur trainen dat als een 8 tot 9 voelt
  const epley = (kg, n) => (n <= 1 ? kg : kg * (1 + n / 30));
  const setlast = (kg, n, top) => { const i = klem(epley(kg, 1) / top, 0, 1), kan = i >= 1 ? 1 : 30 * (1 / i - 1); return n * i * (klem(10 - (kan - n), 1, 10) / 9); };
  const reken = () => {
    if (bak) return bak; bak = new Map(); const top = {}, l = [...(bewaard() || [])].sort((a, b) => (a.d < b.d ? -1 : 1));
    for (const t of l) {
      const oef = t.oef.map((o) => {
        const sets = o.s.map(([kg, n]) => [kg > 0 ? kg : 0, Math.min(30, n)]).filter((q) => q[1] > 0), naam = o.n.toLowerCase().trim();
        const maxVan = (los) => { const h = (top[naam + los] ??= []), nu = Math.max(0, ...sets.filter((q) => (q[0] === 0) === los).map(([kg, n]) => epley(kg || 1, n))); if (nu) h.push([t.d, nu]); return Math.max(0, ...h.filter((q) => Date.parse(t.d) - Date.parse(q[0]) <= DAGEN * 864e5).map((q) => q[1])); };
        const gewicht = maxVan(false), los = maxVan(true);
        return {naam: o.n, sets: o.s, last: sets.reduce((a, [kg, n]) => a + setlast(kg || 1, n, kg ? gewicht : los), 0)};
      });
      const s = oef.flatMap((o) => o.sets); bak.set(t.d, {dag: t.d, min: t.min ?? null, oef, last: Math.min(220, oef.reduce((a, o) => a + o.last, 0)), volume: s.reduce((a, [kg, n]) => a + kg * n, 0), sets: s.length, reps: s.reduce((a, q) => a + q[1], 0)});
    }
    return bak;
  };
  const vanDag = (d) => (aan() ? reken().get(d) || null : null);
  // Krachttrainingen van je horloge op die dag, elke training één keer
  const gemeten = (d) => { const l = [], q = dash.data('trainingen'); if (q.status !== 'ok') return null; q.data.filter((r) => r.date === d && isKracht(r)).forEach((r) => { if (!l.some((e) => Math.abs(Date.parse(e.start) - Date.parse(r.start)) <= 6e5)) l.push(r); }); return l; };
  // Wat je logde wordt verdeeld over de trainingen van die dag, naar duur
  window.krachtlast = (r) => { const k = vanDag(r.date), l = k && gemeten(r.date); if (!l?.length) return null; const som = l.reduce((a, q) => a + (q.movingMinutes || 0), 0), zelf = l.find((q) => Math.abs(Date.parse(q.start) - Date.parse(r.start)) <= 6e5); return k.last * (som ? (zelf?.movingMinutes || 0) / som : 1 / l.length); };
  window.krachtlos = (d) => { const k = vanDag(d), l = k && gemeten(d); return l && !l.length ? k.last : 0; }; // wel gelogd, niet gemeten
  window.krachtgelogd = (d) => !!vanDag(d);
  // Minuten per gelogde dag, voor de lichaamsleeftijd. Zonder tijd telt 3 minuten per set (eigen aanname)
  window.krachtminuten = () => (aan() ? [...reken().values()].map((k) => [k.dag, k.min || 3 * k.sets]) : []);
  window.krachtvolume = (d) => vanDag(d)?.volume || null;

  /* ---------- records en geschatte 1RM ---------- */
  // De 1RM (het gewicht dat je één keer zou halen) volgens Epley, uit sets van hoogstens 12 herhalingen: daarboven klopt de schatting slecht
  const sleutel = (n) => n.toLowerCase().trim(); let recordbak = null, recordbron = null;
  const records = () => {
    const bron = reken(); if (recordbron === bron) return recordbak; recordbron = bron; const l = new Map(), nieuw = new Map();
    [...bron.values()].forEach((t) => t.oef.forEach((o) => {
      const k = sleutel(o.naam); if (!l.has(k)) l.set(k, {k, dagen: 0, punten: [], top: null, zwaarst: null, reps: null}); const r = l.get(k); r.naam = o.naam; r.dagen++; r.laatst = t.dag;
      const eerder = r.dagen > 1; let best = null, verbeterd = false;
      o.sets.forEach(([kg, n]) => {
        if (kg > 0) { if (!r.zwaarst || kg > r.zwaarst.kg || (kg === r.zwaarst.kg && n > r.zwaarst.n)) r.zwaarst = {kg, n, dag: t.dag}; if (n <= 12) { const v = epley(kg, n); if (!best || v > best.v) best = {v, kg, n, dag: t.dag}; } }
        else if (!r.reps || n > r.reps.n) { if (r.reps && !r.zwaarst) verbeterd = true; r.reps = {n, dag: t.dag}; }
      });
      if (best) { r.punten.push(best); if (!r.top || best.v > r.top.v + 0.01) { if (r.top) verbeterd = true; r.top = best; } }
      if (eerder && verbeterd) { r.verbeterd = t.dag; if (!nieuw.has(t.dag)) nieuw.set(t.dag, new Set()); nieuw.get(t.dag).add(k); }
    }));
    return (recordbak = {lijst: [...l.values()].sort((a, b) => (a.laatst < b.laatst ? 1 : a.laatst > b.laatst ? -1 : b.dagen - a.dagen)), nieuw, vanaf: [...bron.keys()][0]});
  };
  const kg_ = (v) => F.d1.format(v).replace(/,0$/, ''), vers = (d) => Date.parse(dash.params().end) - Date.parse(d) <= 14 * 864e5;
  // Verloop van je 1RM als lijn, elke training een punt
  const verloop = (p) => {
    const W = 320, H = 96, v = p.map((q) => q.v), lo = Math.min(...v), hi = Math.max(...v), rek = Math.max(hi - lo, hi * 0.05), a = Date.parse(p[0].dag), b = Date.parse(p[p.length - 1].dag), x = (q) => 6 + ((Date.parse(q.dag) - a) / (b - a || 1)) * (W - 12), y = (q) => 14 + (1 - (q.v - lo) / rek) * (H - 40);
    const g = s('svg', {class: 'chart recordlijn', viewBox: `0 0 ${W} ${H}`, role: 'img', fill: 'none', 'aria-label': `Geschatte 1RM van ${kg_(v[0])} naar ${kg_(v[v.length - 1])} kg`}); g.append(s('path', {class: 'lijn', d: p.map((q, i) => (i ? 'L' : 'M') + x(q).toFixed(1) + ' ' + y(q).toFixed(1)).join(''), style: 'stroke: var(--strain)'}), ...p.map((q) => s('circle', {cx: x(q), cy: y(q), r: 2.6, style: 'fill: var(--strain)'})), s('text', {x: 0, y: H - 4}, when(p[0].dag)), s('text', {x: W, y: H - 4, 'text-anchor': 'end'}, when(p[p.length - 1].dag))); return g;
  };
  dash.draw('recordlijst', (el) => {
    if (!aan()) { el.replaceChildren(h('p', 'muted', 'Koppel eerst Cadence om je records te zien.')); return; } const r = records(); if (el.bron === r && el.childElementCount) return; el.bron = r; // blijft staan, zodat een open rij open blijft
    el.replaceChildren(...(r.lijst.length ? r.lijst.map((q) => {
      const datum = (d) => when(d, {day: 'numeric', month: 'long'}), kop = q.top ? number(kg_(q.top.v), 'kg') : q.zwaarst ? number(kg_(q.zwaarst.kg), 'kg') : number(String(q.reps.n), 'keer'), onder = q.top ? 'Geschatte 1RM' : q.zwaarst ? 'Zwaarste set' : 'Meeste herhalingen', d = h('details', 'norm'), feit = (t, v, e) => h('div', '', h('span', 'muted', t), number(v, e), h('span', 'muted', datum(e.dag || q.laatst)));
      const eerste = q.punten[0], delta = q.punten.length > 1 ? q.punten[q.punten.length - 1].v - eerste.v : null, regel = (t, a, dag) => h('div', 'row', h('span', '', t, h('span', 'muted onderregel', datum(dag))), h('span', 'number', a));
      d.append(h('summary', 'row', h('span', '', q.naam, q.verbeterd && vers(q.verbeterd) ? h('span', 'recordtag', 'Nieuw') : '', h('span', 'muted onderregel', onder)), kop, icon('rechts')), h('div', 'normuit', q.punten.length > 1 ? verloop(q.punten) : '', q.top ? regel('Beste set voor je 1RM', `${kg_(q.top.kg)} kg × ${q.top.n}`, q.top.dag) : '', q.zwaarst ? regel('Zwaarste gewicht', `${kg_(q.zwaarst.kg)} kg × ${q.zwaarst.n}`, q.zwaarst.dag) : '', q.reps ? regel('Meeste herhalingen zonder gewicht', String(q.reps.n), q.reps.dag) : '', h('p', 'muted', `${q.dagen} ${q.dagen === 1 ? 'keer' : 'keer'} gelogd.` + (delta != null ? Math.abs(delta) < 0.5 ? ' Je 1RM is gelijk aan je eerste training.' : ` Je laatste training zat ${kg_(Math.abs(delta))} kg ${delta > 0 ? 'boven' : 'onder'} je eerste.` : '')))); return d;
    }) : [h('p', 'muted', 'Er zijn nog geen krachttrainingen binnen.')]));
  });
  dash.draw('recordnoot', (el) => { const r = aan() && records(); el.textContent = 'De 1RM is het gewicht dat je naar schatting één keer kunt tillen. Dit is berekend met de formule van Epley, uit sets van hoogstens 12 herhalingen; het is geen advies om het te proberen.' + (r && r.vanaf ? ` Records gelden vanaf ${when(r.vanaf, {day: 'numeric', month: 'long', year: 'numeric'})}, je oudste training hier.` : ''); });
  dash.draw('recordzin', (el) => { const r = aan() && records(); if (!r) return; const n = r.lijst.filter((q) => q.verbeterd && vers(q.verbeterd)); el.textContent = n.length ? `${n.length === 1 ? 'Nieuw record' : n.length + ' nieuwe records'} in de laatste twee weken: ${n.slice(0, 2).map((q) => q.naam).join(' en ')}${n.length > 2 ? ' en meer' : ''}.` : `Je beste sets van ${r.lijst.length} ${r.lijst.length === 1 ? 'oefening' : 'oefeningen'}.`; });

  /* ---------- tekenen ---------- */
  const setzin = (l) => { const delen = []; l.forEach(([kg, n]) => { const v = delen[delen.length - 1]; if (v && v.kg === kg && v.n === n) v.x++; else delen.push({kg, n, x: 1}); }); return delen.map((q) => `${q.x} × ${q.n}` + (q.kg ? ` met ${F.d1.format(q.kg).replace(/,0$/, '')} kg` : '')).join(', '); };
  const blok = (el, k, hart) => {
    const feiten = [['Volume', k.volume ? F0(k.volume) : null, 'kg'], ['Sets', k.sets, ''], ['Herhalingen', F0(k.reps), ''], ['Trainingstijd', k.min, 'min']].filter((q) => q[1] != null), eerder = [...reken().values()].filter((q) => q.dag < k.dag && Date.parse(k.dag) - Date.parse(q.dag) <= 42 * 864e5 && q.volume), gem = eerder.length >= 3 ? eerder.reduce((a, q) => a + q.volume, 0) / eerder.length : null;
    const kind = [h('div', 'feiten', ...feiten.map(([n, v, e]) => h('div', '', h('span', 'muted', n), number(String(v), e))))];
    if (gem && k.volume) { const p = Math.round(100 * (k.volume / gem - 1)); kind.push(h('p', 'muted', Math.abs(p) < 5 ? 'Ongeveer je normale volume van de laatste zes weken.' : `${Math.abs(p)}% ${p > 0 ? 'meer' : 'minder'} volume dan je gemiddelde training van de laatste zes weken.`)); }
    if (hart != null) { const tot = Math.max(hart, k.last), spier = Math.round((100 * (tot - Math.min(hart, tot))) / (tot || 1)); [['Hart', 100 - spier, 'var(--strain)'], ['Spieren', spier, 'var(--rem)']].forEach(([n, p, c]) => { const b = h('span', 'zonebalk', h('i')); b.firstChild.style.cssText = `width: ${p}%; background: ${c}`; kind.push(h('div', 'zone', h('span', 'label', n), h('span', 'number', String(p), h('small', '', '%')), b)); }); }
    const nieuw = records().nieuw.get(k.dag); k.oef.forEach((o) => kind.push(h('div', 'oefening', h('span', '', o.naam, nieuw?.has(sleutel(o.naam)) ? h('span', 'recordtag', 'Record') : ''), h('span', 'muted', setzin(o.sets)))));
    el.replaceChildren(...kind);
  };
  const NOOT = 'Uit je logboek in Cadence. De spierbelasting is een eigen schatting: herhalingen, gewicht en hoe dicht je bij je maximum zat.';
  const gekozen = () => window.trainingVan(dash.params().training);
  const laatste = () => { const d = dash.params().dag || dash.params().end; return [...reken().values()].filter((q) => q.dag <= d && Date.parse(d) - Date.parse(q.dag) < 14 * 864e5).pop() || null; };
  dash.draw('krachttraining', (el) => { const r = gekozen(), k = r && isKracht(r) && vanDag(r.date); if (!k) return; const l = gemeten(r.date) || []; blok(el, k, l.length === 1 ? r.load || 0 : null); el.append(h('p', 'muted', NOOT + (l.length > 1 ? ' Je deed deze dag meer krachttrainingen; dit is alles samen.' : ''))); });
  dash.draw('krachtdag', (el) => { const k = aan() && laatste(); if (!k) return; const l = gemeten(k.dag); blok(el, k, l?.length ? l.reduce((a, r) => a + (r.load || 0), 0) : null); el.append(h('p', 'muted', NOOT + (l && !l.length ? ' Je horloge heeft op deze dag geen krachttraining gemeten; daarom telt alleen wat je logde.' : ''))); });
  dash.draw('krachtdatum', (el) => { const k = aan() && laatste(); el.textContent = k ? when(k.dag, {weekday: 'long', day: 'numeric', month: 'long'}) : ''; });
  dash.onData(() => {
    const r = gekozen(); [[$('krachttrainingkaart'), !(r && isKracht(r) && vanDag(r.date))], [$('krachtdagkaart'), !(aan() && laatste())], [$('w-volume'), !(aan() && reken().size)], [$('recordkaart'), !(aan() && reken().size)]].forEach(([el, v]) => { if (el && el.hidden !== v) el.hidden = v; });
    setTimeout(haal, 0);
  });

  /* ---------- instellingen: Cadence koppelen ---------- */
  $('k-cadence').addEventListener('click', async () => {
    const k = window.koppeling?.instelling(), zeg = (t) => { $('k-stand').textContent = t; }; if (!k) { zeg('Sla eerst je koppeling op.'); return; }
    try { await navigator.clipboard.writeText(`cadence:${k.adres}#${k.code}`); zeg('De koppelcode staat op je klembord. Plak hem in Cadence bij Info, Gezondheidsapp. Deel hem met niemand.'); } catch { zeg('Kopiëren lukt niet op dit toestel.'); }
  });
})();
