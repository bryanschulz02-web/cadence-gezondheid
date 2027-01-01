// Twee trainingen naast elkaar. Alleen wat je deed bij dezelfde hartslag telt voor het oordeel: een rustige loop is niet slechter dan een snelle.
(() => {
  const DAG = 864e5, OPSTART = 300, BAK = 4, MIN = 300, DEEL = 0.2, VERSCHIL = 0.03;
  const tijd = (v) => window.lopen.tijd(v), loopt = (r) => window.sportsoort(r) === 'loop', ln = (a, b) => Math.abs(Math.log(a / b)), inkm = (r) => r.avgSpeedKmh || (r.distanceKm && r.movingMinutes ? r.distanceKm / (r.movingMinutes / 60) : null);
  const tempo = (r) => (r.avgPace ? r.avgPace.split('/')[0].split(':').reduce((a, b) => a * 60 + Number(b), 0) : (r.movingMinutes * 60) / r.distanceKm);
  const dat = (r, lang) => when(r.date, {day: 'numeric', month: lang ? 'long' : 'short', ...(r.date.slice(0, 4) === dash.params().end.slice(0, 4) ? {} : {year: 'numeric'})});
  const virtueel = (r) => /^VIRTUAL/.test(r.sport) || /loopband|loopban\b|treadmill/i.test(r.name || '');
  window.vergelijkbaar = (r) => !!r?.eventId && ['loop', 'fiets'].includes(window.sportsoort(r)) && r.movingMinutes >= 10 && (r.distanceKm > 0 || r.avgPower > 0) && (window.sportsoort(r) === 'fiets' || r.distanceKm > 0);

  /* ---------- kiezen ---------- */
  // Hoe lager, hoe meer twee trainingen op elkaar lijken: afstand, hartslag en binnen of buiten. Vlak na elkaar zegt weinig over vooruitgang
  const afstand = (r, q) => { const d = Math.abs(Date.parse(r.date) - Date.parse(q.date)) / DAG, lang = r.distanceKm && q.distanceKm ? ln(r.distanceKm, q.distanceKm) : ln(r.movingMinutes, q.movingMinutes); return lang / 0.2 + (r.avgHeartRate && q.avgHeartRate ? Math.abs(r.avgHeartRate - q.avgHeartRate) / 6 : 2.5) + (binnen(r) === binnen(q) ? 0 : 2) + (d < 10 ? 0.8 : 0) + d / 400; };
  const binnen = (r, d) => (virtueel(r) ? true : d ? !d.plek?.some((p) => Array.isArray(p) && p[0] != null) : r.elevationGainM == null);
  const lijkt = (r, l) => l.filter((q) => q.eventId !== r.eventId).map((q) => ({q, a: afstand(r, q) + (q.start > r.start ? 0.5 : 0)})).sort((x, y) => x.a - y.a).map((o) => o.q);
  const stand = () => {
    const p = dash.params(), a = typeof p.verga === 'number' ? window.trainingVan(p.verga) : null, k = a ? window.sportsoort(a) : p.verga; if (!k) return null; const j = window.sportjaar(k), l = j.l.filter(window.vergelijkbaar), een = a || l[0]; if (!een) return {k, j, l};
    const twee = p.vergb ? window.trainingVan(p.vergb) : j.klaar || j.fout ? lijkt(een, l)[0] : null, paar = twee ? [een, twee].sort((x, y) => (x.start < y.start ? 1 : -1)) : [een]; return {k, j, l, nieuw: paar[0], oud: paar[1]};
  };
  let kiest = null, meer = false;
  const kies = (g, id) => { const ander = kiest === 'nieuw' ? g.oud : g.nieuw; kiest = null; meer = false; dash.setParams({verga: ander ? ander.eventId : id, vergb: ander ? id : null}); };
  const soortnaam = (r) => r.name || (SPORT[r.sport] || [r.sport])[0], maten = (r) => [r.distanceKm ? F.d1.format(r.distanceKm) + ' km' : '', show(r.movingMinutes, 'd0') + ' min', r.avgHeartRate ? r.avgHeartRate + ' bpm' : ''].filter(Boolean).join(', ');
  dash.draw('vergkies', (el) => {
    const g = stand(); if (!g) { el.replaceChildren(h('p', 'muted', 'Kies eerst een training.')); return; } if (!g.nieuw) { el.replaceChildren(h('p', 'muted', g.j.fout ? 'Je trainingen konden niet laden. Probeer het later opnieuw.' : g.j.klaar ? 'Er staan in het laatste jaar geen trainingen om te vergelijken.' : 'Laden…')); return; }
    const vak = (w, n) => { const r = g[w], b = h('button', 'vergvak ' + w, h('span', 'muted', h('i'), n), r ? h('strong', '', dat(r)) : h('strong', '', g.j.klaar ? 'Kies' : 'Laden…'), h('span', 'muted', r ? soortnaam(r) : ''), h('span', 'muted', r ? [r.distanceKm ? F.d1.format(r.distanceKm) + ' km' : '', r.avgHeartRate ? r.avgHeartRate + ' bpm' : ''].filter(Boolean).join(', ') : ''), h('span', 'wissel', 'Wijzig')); b.type = 'button'; b.setAttribute('aria-expanded', String(kiest === w)); b.addEventListener('click', () => { kiest = kiest === w ? null : w; meer = false; dash.draw('vergkies'); el.querySelector('.vergvak.' + w)?.focus({preventScroll: true}); }); return b; };
    const uit = [h('div', 'vergpaar', vak('nieuw', 'Nieuwste'), vak('oud', 'Eerdere'))];
    if (kiest) {
      const ander = kiest === 'nieuw' ? g.oud : g.nieuw, nu = g[kiest], rij = (r) => { const b = h('button', 'vergrij', h('span', '', `${dat(r)}, ${soortnaam(r)}`, h('span', 'muted onderregel', maten(r))), r.eventId === nu?.eventId ? icon('vink') : ''); b.type = 'button'; b.setAttribute('aria-pressed', String(r.eventId === nu?.eventId)); b.addEventListener('click', () => kies(g, r.eventId)); return b; };
      const top = ander ? lijkt(ander, g.l).slice(0, 3) : [], rest = g.l.filter((r) => r.eventId !== ander?.eventId && !top.includes(r)), toon = meer ? rest : rest.slice(0, 7);
      if (top.length) uit.push(h('p', 'muted vergkop', `Lijkt het meest op ${dat(ander, true)}`), ...top.map(rij)); if (rest.length) uit.push(h('p', 'muted vergkop', 'Alle andere'), ...toon.map(rij));
      if (toon.length < rest.length) { const b = h('button', 'knop', `Toon alle ${rest.length}`); b.type = 'button'; b.addEventListener('click', () => { meer = true; dash.draw('vergkies'); }); uit.push(b); }
    }
    if (!g.oud && g.j.klaar) uit.push(h('p', 'muted', 'Er is nog geen andere training om mee te vergelijken.')); el.replaceChildren(...uit);
  });

  /* ---------- rekenen ---------- */
  const glad = (v, n) => v.map((_, i) => { let a = 0, b = 0; for (let k = Math.max(0, i - n); k <= Math.min(v.length - 1, i + n); k++) if (v[k] != null) { a += v[k]; b++; } return b ? a / b : null; });
  // Snelheid in meter per seconde, of vermogen in watt. Op een loopband klopt de afstand van de training beter dan de losse metingen: die schuif ik recht
  const reeks = (r, d, watt) => {
    const eind = d.km.reduce((a, q) => (q > a ? q : a), 0), f = loopt(r) && binnen(r, d) && eind > 0 && ln(r.distanceKm, eind) < 0.2 ? r.distanceKm / eind : 1, traag = watt ? 20 : loopt(r) ? 1.2 : 2;
    const v = watt ? d.watt : d.t.map((_, i) => (d.tempo.length ? (d.tempo[i] ? (1000 / d.tempo[i]) * f : null) : i && d.km[i] != null && d.km[i - 1] != null ? ((d.km[i] - d.km[i - 1]) * 1000 * f) / d.stap : null)), n = Math.round(30 / d.stap), sn = glad(v, n), ht = glad(d.hart, n);
    return d.t.map((t, i) => ({t, km: d.km[i] == null ? null : d.km[i] * f, v: v[i] != null && v[i] > traag ? sn[i] : null, hart: d.hart[i] == null ? null : ht[i]}));
  };
  const einde = (d) => (d.t.length ? d.t[d.t.length - 1] + d.stap : 0), heeft = (l) => !!l?.some((q) => q != null);
  // Per bakje van 4 slagen: hoe snel ging je gemiddeld? Elk bakje telt even zwaar als de kortste tijd die een van beide erin zat
  const meet = (a, b, da, db) => {
    const tot = Math.min(einde(da), einde(db)), bakken = (l, stap) => { const m = new Map(); l.forEach((q) => { if (q.t < OPSTART || q.t >= tot || q.v == null || q.hart == null) return; const k = Math.floor(q.hart / BAK), z = m.get(k) || {s: 0, v: 0, h: 0}; z.s += stap; z.v += q.v * stap; z.h += q.hart * stap; m.set(k, z); }); return m; }, x = bakken(a, da.stap), y = bakken(b, db.stap);
    let s_ = 0, va = 0, vb = 0, hr = 0; x.forEach((p, k) => { const q = y.get(k); if (!q) return; const w = Math.min(p.s, q.s); s_ += w; va += (w * p.v) / p.s; vb += (w * q.v) / q.s; hr += (w * p.h) / p.s; }); return {sec: s_, deel: tot > OPSTART ? s_ / (tot - OPSTART) : 0, a: va / s_, b: vb / s_, hart: hr / s_};
  };
  const oordeel = (r, q, d, e) => {
    const nee = (zin) => ({kop: 'Niet eerlijk te vergelijken', zin}), loop = loopt(r), watt = !loop && heeft(d.watt) && heeft(e.watt), lengte = r.distanceKm && q.distanceKm && !watt ? ln(r.distanceKm, q.distanceKm) : ln(r.movingMinutes, q.movingMinutes);
    if (!heeft(d.hart) || !heeft(e.hart)) return nee('Van minstens één van deze trainingen is geen hartslag bekend. Zonder hartslag weet je niet of je je even hard inspande.');
    if (!watt && binnen(r, d) !== binnen(q, e)) return nee(loop ? 'De ene loop was buiten en de andere op een loopband, of zonder gps. Een loopband meet je tempo anders, dus dat verschil zegt weinig.' : 'De ene rit was buiten en de andere binnen. Die snelheden zijn niet hetzelfde.');
    if (!loop && !watt && (binnen(r, d) || heeft(d.watt) !== heeft(e.watt))) return nee('Van minstens één van deze ritten is geen vermogen bekend. Binnen zegt snelheid alleen te weinig.');
    if (lengte > Math.log(2)) return nee(`De ene training was meer dan twee keer zo lang als de andere. Op een lange ${loop ? 'loop' : 'rit'} deel je je krachten anders in.`);
    const m = meet(reeks(r, d, watt), reeks(q, e, watt), d, e); if (m.sec < MIN || m.deel < DEEL) return nee('Je hartslag was te verschillend. Er zijn te weinig minuten waarin je je in beide trainingen even hard inspande.');
    const v = m.a / m.b - 1, grens = loop || watt ? VERSCHIL : 0.05, gelijk = Math.abs(v) < grens, op = v > 0, hart = Math.round(m.hart), doe = loop ? 'liep je' : watt ? 'trapte je' : 'reed je', toon = (x) => (loop ? tijd(1000 / x) + ' per km' : watt ? F.d0.format(x) + ' watt' : F.d1.format(x * 3.6) + ' km/u'), dv = loop ? Math.abs(Math.round(1000 / m.a) - Math.round(1000 / m.b)) : watt ? Math.abs(Math.round(m.a) - Math.round(m.b)) : Math.abs(m.a - m.b) * 3.6;
    return {kop: gelijk ? 'Ongeveer gelijk' : watt ? (op ? 'Meer vermogen bij dezelfde hartslag' : 'Minder vermogen bij dezelfde hartslag') : (op ? 'Sneller' : 'Langzamer') + ' bij dezelfde hartslag', klas: gelijk ? '' : op ? 'goed' : 'slecht', getal: gelijk ? null : [loop || watt ? F.d0.format(dv) : F.d1.format(dv), loop ? `sec per km ${op ? 'sneller' : 'langzamer'}` : watt ? `watt ${op ? 'meer' : 'minder'}` : `km/u ${op ? 'sneller' : 'langzamer'}`],
      zin: `Bij een hartslag rond ${hart} ${doe} op ${dat(r, true)} ${toon(m.a)}. Op ${dat(q, true)} was dat ${toon(m.b)}.` + (gelijk ? ' Zo’n klein verschil kan toeval zijn.' : ''),
      noot: `Gemeten over ${Math.round(m.sec / 60)} minuten met dezelfde hartslag. ` + (binnen(r, d) ? (loop ? 'Een andere loopband kan anders meten. Ook slaap en warmte tellen mee' : 'Slaap en warmte tellen ook mee') : 'Warmte, wind, heuvels en slaap tellen ook mee') + ', dus één vergelijking is geen bewijs.'};
  };
  let vorig = {};
  const paar = () => { const g = stand(); if (!g?.oud) return null; const d = window.trainingstroom(g.nieuw.eventId), e = window.trainingstroom(g.oud.eventId); return {...g, d, e, af: !!d && !!e && !d.laadt && !e.laadt, fout: !!(d?.fout || e?.fout)}; };
  const uitkomst = (g) => { if (vorig.d !== g.d || vorig.e !== g.e) vorig = {d: g.d, e: g.e, u: oordeel(g.nieuw, g.oud, g.d, g.e)}; return vorig.u; };
  dash.draw('vergzin', (el) => {
    const g = paar(); if (!g) { el.replaceChildren(); return; } window.laadTraining(g.nieuw); window.laadTraining(g.oud); if (!g.af) { el.replaceChildren(h('p', 'muted', 'Trainingen vergelijken…')); return; }
    if (g.fout) { const b = h('button', 'knop', 'Opnieuw proberen'); b.type = 'button'; b.addEventListener('click', () => { [g.nieuw, g.oud].forEach((r) => window.laadTraining(r, true)); }); el.replaceChildren(h('p', 'muted', 'De metingen konden niet laden.'), b); return; }
    const u = uitkomst(g); el.replaceChildren(h('strong', 'card-title', u.kop), ...(u.getal ? [h('p', 'verggetal ' + u.klas, number(...u.getal))] : []), h('p', '', u.zin), ...(u.noot ? [h('p', 'muted', u.noot)] : []));
  });

  /* ---------- cijfers ---------- */
  dash.draw('vergcijfers', (el) => {
    const g = stand(); if (!g?.oud) { el.replaceChildren(); return; } const a = g.nieuw, b = g.oud, loop = g.k === 'loop', uit = [], rij = (n, e, x, y, toon, zeg) => { if (x == null && y == null) return; uit.push(h('div', 'duorij', h('span', '', n, h('span', 'muted onderregel', e)), h('span', 'number', x == null ? '—' : toon(x)), h('span', 'number', y == null ? '—' : toon(y)), h('span', 'tverschil', x == null || y == null ? '' : toon(x) === toon(y) ? 'gelijk' : zeg(x - y)))); }, d0 = (v) => F.d0.format(v), d1 = (v) => F.d1.format(v), pm = (f, op, neer) => (v) => `${f(Math.abs(v))} ${v > 0 ? op : neer}`;
    if (loop) rij('Tempo', 'per km', tempo(a), tempo(b), tijd, pm((v) => (v < 60 ? `${Math.round(v)} sec` : tijd(v)), 'trager', 'sneller')); else { rij('Snelheid', 'km/u', inkm(a), inkm(b), d1, pm(d1, 'sneller', 'trager')); rij('Vermogen', 'watt', a.avgPower, b.avgPower, d0, pm(d0, 'meer', 'minder')); }
    rij('Hartslag', 'gemiddeld', a.avgHeartRate, b.avgHeartRate, d0, pm(d0, 'hoger', 'lager')); rij('Hoogste', 'hartslag', a.maxHeartRate, b.maxHeartRate, d0, pm(d0, 'hoger', 'lager')); rij('Afstand', 'km', a.distanceKm, b.distanceKm, d1, pm(d1, 'verder', 'korter')); rij('Duur', 'minuten', a.movingMinutes, b.movingMinutes, d0, pm(d0, 'langer', 'korter'));
    const last = (r) => (telLoad(r) == null ? null : inspanning(telLoad(r))); rij('Belasting', 'van 0 tot 21', last(a), last(b), d1, pm(d1, 'zwaarder', 'lichter')); rij('Gevoel', 'van 10', a.rpe, b.rpe, d0, pm(d0, 'zwaarder', 'lichter'));
    el.replaceChildren(h('div', 'duorij kop', h('span', ''), h('span', 'muted', h('i', 'nieuw'), dat(a).replace(/ \d{4}$/, '')), h('span', 'muted', h('i', 'oud'), dat(b).replace(/ \d{4}$/, '')), h('span', 'muted', 'Verschil')), ...uit);
  });

  /* ---------- grafiek ---------- */
  let wat = 'tempo'; const keuze = all('#vergkeuze button'); keuze.forEach((b) => b.addEventListener('click', () => { wat = b.dataset.soort; keuze.forEach((q) => q.setAttribute('aria-pressed', String(q === b))); dash.draw('verglijn'); }));
  const metWatt = (g) => g.k === 'fiets' && heeft(g.d.watt) && heeft(g.e.watt);
  dash.draw('verglijn', (el) => {
    const g = paar(); if (!g?.af || g.fout) { el.replaceChildren(); return; } const watt = metWatt(g), loop = g.k === 'loop', hart = wat === 'hart', opTijd = watt || !g.nieuw.distanceKm || !g.oud.distanceKm, waarde = (v) => (v == null ? null : loop && !hart ? 1000 / v : watt || hart ? v : v * 3.6);
    const lijn = (r, d) => { const l = reeks(r, d, watt), y = glad(l.map((q) => (hart ? q.hart : q.v)), Math.round(30 / d.stap)); return l.map((q, i) => ({x: opTijd ? q.t / 60 : q.km, v: (hart ? q.hart : q.v) == null ? null : waarde(y[i])})).filter((q) => q.x != null && q.x >= (opTijd ? 0.5 : 0.08)); }, L = [lijn(g.oud, g.e), lijn(g.nieuw, g.d)], alle = L.flat().filter((q) => q.v != null).map((q) => q.v).sort((a, b) => a - b);
    if (alle.length < 6) { el.replaceChildren(h('p', 'muted', hart ? 'Van deze trainingen is geen hartslag bekend.' : 'Van deze trainingen zijn geen losse metingen bekend.')); return; }
    const op = (q) => alle[Math.round(q * (alle.length - 1))], sc = scale([op(0.02), op(0.98)], loop && !hart ? 60 : hart ? 30 : watt ? 40 : 8), om = loop && !hart, tekst = (v) => (om ? tijd(v) : F.d0.format(v)), eind = Math.max(...L.flat().map((q) => q.x)), naam = hart ? 'Hartslag' : loop ? 'Tempo' : watt ? 'Vermogen' : 'Snelheid', f = frame(el, `${naam} van ${dat(g.nieuw, true)} en ${dat(g.oud, true)} over elkaar`, sc.guides, tekst);
    const X = (v) => f.left + 4 + (v / eind) * (f.right - f.left - 8), Y = (v) => { const q = (Math.max(sc.min, Math.min(sc.max, v)) - sc.min) / (sc.max - sc.min); return om ? f.top + q * (f.bottom - f.top) : f.bottom - q * (f.bottom - f.top); };
    sc.guides.forEach((v) => f.svg.append(s('path', {class: 'grid', d: `M${f.left} ${Y(v)}H${f.right}`}), s('text', {class: 'axis', x: 0, y: Y(v) + 3.5}, tekst(v))));
    L.forEach((l, k) => { let pad = '', los = true; l.forEach((q, i) => { if (q.v == null || (los && (l[i + 1]?.v == null || l[i + 2]?.v == null))) { los = true; return; } pad += (los ? 'M' : 'L') + X(q.x).toFixed(1) + ' ' + Y(q.v).toFixed(1); los = false; }); f.svg.append(s('path', {d: pad, style: `stroke: var(${k ? '--strain' : '--muted'})`, 'stroke-width': k ? 2 : 1.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round'})); });
    const u = opTijd ? 'min' : 'km'; f.svg.append(s('text', {x: f.left, y: f.H - 6}, '0 ' + u), s('text', {x: f.right, y: f.H - 6, 'text-anchor': 'end'}, `${opTijd ? F.d0.format(eind) : F.d1.format(eind)} ${u}`));
    const P = Array.from({length: 80}, (_, i) => ((i + 0.5) / 80) * eind), bij = (l, x) => { const q = l.reduce((a, o) => (Math.abs(o.x - x) < Math.abs(a.x - x) ? o : a), l[0]); return q && q.v != null && Math.abs(q.x - x) < eind / 40 ? tekst(q.v) : '—'; }; probe(el, f, P.map(X), (i) => [`${F.d1.format(P[i])} ${u}`, `${bij(L[1], P[i])} en ${bij(L[0], P[i])}`]);
  });
  dash.onData(() => {
    const zet = (id, weg) => { const el = document.getElementById(id); if (el && el.hidden !== weg) el.hidden = weg; };
    if (current === 'training') { const r = window.trainingVan(dash.params().training), a = document.getElementById('verglink'), ja = window.vergelijkbaar(r); zet('verglinkkaart', !ja); if (ja) a.dataset.vergelijk = r.eventId; }
    if (current !== 'vergelijk') { kiest = null; return; } const g = paar(), leeg = !g?.oud; zet('vergzinkaart', leeg); zet('vergcijferkaart', leeg); zet('verglijnkaart', leeg || !g.af || g.fout);
    if (g?.af && !g.fout) { const n = g.k === 'loop' ? 'Tempo' : metWatt(g) ? 'Vermogen' : 'Snelheid'; if (keuze[0].textContent !== n) keuze[0].textContent = n; const d = dat(g.nieuw), e = dat(g.oud), [x, y] = all('#verglegenda span'); if (x.lastChild.textContent !== d) x.lastChild.textContent = d; if (y.lastChild.textContent !== e) y.lastChild.textContent = e; }
  });
})();
