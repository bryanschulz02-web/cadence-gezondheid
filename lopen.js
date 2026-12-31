// Hardlopen: voorspelde tijden, records, kilometers per week, tijden per kilometer en vergelijkbare rondes. Alles uit OpenAthlete, pas opgehaald als je het bekijkt.
(() => {
  const DAG = 864e5, plus = (d, n) => new Date(Date.parse(d) + n * DAG).toISOString().slice(0, 10), ma = (d) => plus(d, -((new Date(Date.parse(d)).getUTCDay() + 6) % 7));
  const LOOP = ['RUNNING', 'TRAIL_RUNNING', 'VIRTUAL_RUN'], HALF = 21.0975, HEEL = 42.195, BRON = ['looprecent', 'looprecords', 'looptrainingen'];
  const tijd = (sec) => { const t = Math.round(sec), u = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), r = String(t % 60).padStart(2, '0'); return u ? `${u}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`; };
  const naam = (km) => (Math.abs(km - HALF) < 0.05 ? 'Halve marathon' : Math.abs(km - HEEL) < 0.05 ? 'Marathon' : `${String(km).replace('.', ',')} km`), klein = (km) => naam(km).replace('Halve', 'halve').replace('Marathon', 'marathon');
  const recordrijen = ({answer}) => { if (!answer || !Array.isArray(answer.records)) throw new Error('OpenAthlete gaf geen records terug.'); return {rows: answer.records.filter((r) => r.type === 'best_time' && r.distanceKm > 0 && r.value > 0).map((r) => ({km: r.distanceKm, sec: r.value, date: r.date})).sort((a, b) => a.km - b.km)}; };
  dash.loader('looprecent', {description: 'Beste looptijden van de laatste 17 weken.', fn: recordrijen});
  dash.loader('looprecords', {description: 'Beste looptijden ooit.', fn: recordrijen});
  // Voetbal en wandelen staan soms als hardlopen opgeslagen: die herken je aan de naam of aan een tempo boven de 10 minuten per km
  const isLoop = (r) => r.distanceKm > 0 && r.movingMinutes > 0 && r.movingMinutes / r.distanceKm <= 10 && !/voetbal|soccer|football|wandel|walk|hike/i.test(r.name || ''), zelfde = (a, b) => Math.abs(Date.parse(a.start) - Date.parse(b.start)) <= 6e5;
  dash.loader('looptrainingen', {description: 'Hardlooptrainingen van een jaar, dubbele één keer.', fn: ({answer}) => {
    const l = []; dash.lader('activiteiten', answer).filter(isLoop).forEach((r) => { const i = l.findIndex((q) => zelfde(q, r)); if (i < 0) l.push(r); else if (!l[i].avgHeartRate && r.avgHeartRate) l[i] = r; }); return {rows: l};
  }});

  /* ---------- voorspellen ---------- */
  // Een rustige loop zegt niets over wat je kunt. Daarom blijven alleen tijden over die sneller zijn dan je mag verwachten uit de afstanden eromheen:
  // de onderrand van je tijden op een dubbel-logaritmische schaal. Daartussen loopt een rechte lijn, daarbuiten de formule van Riegel.
  const STEIL = 1.15;
  const rand = (l) => {
    const p = l.filter((r) => r.km >= 1.5 && !l.some((q) => q.km > r.km && q.sec / q.km <= r.sec / r.km)).map((r) => ({...r, x: Math.log(r.km), y: Math.log(r.sec)})), uit = [];
    p.forEach((r) => { while (uit.length > 1) { const [a, b] = uit.slice(-2); if ((b.y - a.y) * (r.x - a.x) >= (r.y - a.y) * (b.x - a.x)) uit.pop(); else break; } uit.push(r); });
    // De langste loop blijft anders altijd staan, ook als die rustig was. Loopt het verval verder op dan STEIL, dan was hij niet voluit
    while (uit.length > 1) { const [a, b] = uit.slice(-2); if ((b.y - a.y) / (b.x - a.x) > STEIL) uit.pop(); else break; } return uit;
  };
  const voorspel = (l, km) => {
    const p = rand(l), x = Math.log(km); if (!p.length) return null;
    const vlak = p.find((r) => Math.abs(r.x - x) < 0.03); if (vlak) return {sec: vlak.sec * (km / vlak.km), uit: [vlak], soort: 'gelopen'};
    const na = p.findIndex((r) => r.x > x), a = p[na - 1], b = p[na];
    if (a && b) return {sec: Math.exp(a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x)), uit: [a, b], soort: 'tussen'};
    if (b) return {sec: b.sec * (km / b.km) ** 1.06, uit: [b], soort: 'buiten'};
    // Voorbij de halve marathon zakt het tempo bij de meeste lopers sneller dan Riegel zegt
    const z = p[p.length - 1], deel = (van, tot, e) => (tot > van ? (tot / van) ** e : 1); return {sec: z.sec * deel(z.km, Math.min(km, Math.max(HALF, z.km)), 1.06) * deel(Math.max(HALF, z.km), km, 1.1), uit: [z], soort: 'buiten'};
  };
  // Meer: er zijn tijden van minstens twee dagen. Eén loop zegt niet of je voluit ging
  const zeker = (v, km, nu, meer) => { const ver = Math.min(...v.uit.map((r) => Math.abs(Math.log(km / r.km)))), oud = Math.max(...v.uit.map((r) => (Date.parse(nu) - Date.parse(r.date)) / DAG)); return ver < 0.03 && oud <= 56 && meer ? 'Goed onderbouwd' : ver <= Math.log(2.2) && (v.soort !== 'buiten' || oud <= 56) ? 'Redelijke schatting' : 'Ruwe schatting'; };
  // Een tijd die je echt liep blijft precies, een berekende wordt afgerond
  const rond = ({sec, soort}) => { if (soort === 'gelopen') return sec; const s_ = sec < 3600 ? 5 : 30; return Math.round(sec / s_) * s_; };
  window.lopen = {voorspel, rand, tijd, zeker};

  /* ---------- scherm ---------- */
  const st = (id) => dash.data(id).status, tekst = (el, t) => el.replaceChildren(h('p', 'muted', t));
  // Na een nieuwe loop meteen verversen, anders een keer per dag. Pas onthouden als alles binnen is, zodat het zonder internet later alsnog gebeurt
  let poging = 0; addEventListener('online', () => { poging = 0; });
  const haal = () => {
    const n = rows('activiteiten').find((r) => LOOP.includes(r.sport))?.eventId ?? null;
    if (n && n !== dash.bewaard('looplaatst') && Date.now() - poging > 3e5) { poging = Date.now(); Promise.all(BRON.map((id) => dash.refresh(id))).then((l) => { if (l.every(Boolean)) { dash.bewaar('looplaatst', n); poging = 0; } }); return; }
    BRON.forEach((id) => dash.eens(id));
  };
  const recent = () => { const van = plus(dash.params().end, -119); return rows('looprecent').filter((r) => r.date >= van); };
  const wacht = (el, id) => { haal(); if (st(id) === 'ok') return false; tekst(el, st(id) === 'error' ? 'Dit kon niet laden. Probeer het later opnieuw.' : 'Laden…'); return true; };
  const DOELEN = [5, 10, 16.1, HALF, HEEL], per = (sec, km) => tijd(sec / km) + ' per km', dat = (d) => when(d, {day: 'numeric', month: 'short', ...(d > plus(dash.params().end, -300) ? {} : {year: 'numeric'})});
  dash.draw('loopvoorspelling', (el) => {
    if (wacht(el, 'looprecent')) return; const l = recent(), meer = new Set(l.map((r) => r.date)).size > 1, rec = rows('looprecords');
    const r = DOELEN.map((km) => [km, voorspel(l, km)]).filter((q) => q[1]); if (!r.length) { tekst(el, 'Je hebt de laatste 17 weken geen loop van minstens 1,5 km met een tijd. Loop een keer hard, dan verschijnt hier een voorspelling.'); return; }
    el.replaceChildren(...r.map(([km, v]) => {
      const pr = rec.find((q) => Math.abs(Math.log(q.km / km)) < 0.01), uit = v.uit.map((q) => `${klein(q.km)} van ${dat(q.date)}`).join(' en ');
      return h('div', 'row', h('span', '', naam(km), h('span', 'muted onderregel', `${zeker(v, km, dash.params().end, meer)}, uit je ${uit}`), pr ? h('span', 'muted onderregel', `Record ${tijd(pr.sec)}`) : ''), h('span', 'rwaarde', number(tijd(rond(v))), h('span', 'tverschil', per(v.sec, km))));
    }));
  });
  dash.draw('loopadvies', (el) => {
    const l = rand(recent()); if (!l.length) { el.textContent = ''; return; } const kort = l.filter((r) => r.km <= 10.1), laatst = (kort.length ? kort : l).reduce((a, r) => (r.date > a ? r.date : a), ''), weken = Math.floor((Date.parse(dash.params().end) - Date.parse(laatst)) / DAG / 7);
    el.textContent = 'Dit is wat je nu op een vlak parcours ongeveer kunt lopen.' + (weken >= 8 ? ` Je laatste snelle loop tot 10 km is ${weken} weken geleden. Een nieuwe 5 km-test maakt dit een stuk betrouwbaarder.` : new Set(recent().map((r) => r.date)).size < 2 ? ' Het komt nu uit één loop. Liep je die rustig, dan kun je sneller zijn.' : '');
  });
  dash.draw('looprecordlijst', (el) => {
    if (wacht(el, 'looprecords')) return; const l = rows('looprecords').filter((r) => [1, 3, 5, 10, 15].includes(r.km) || Math.abs(r.km - HALF) < 0.05 || Math.abs(r.km - HEEL) < 0.05); if (!l.length) { tekst(el, 'Er zijn nog geen looprecords.'); return; }
    el.replaceChildren(...l.map((r) => h('div', 'row', h('span', '', naam(r.km), (Date.parse(dash.params().end) - Date.parse(r.date)) / DAG < 14 ? h('span', 'recordtag', 'Nieuw') : '', h('span', 'muted onderregel', when(r.date, {day: 'numeric', month: 'long', year: 'numeric'}))), h('span', 'rwaarde', number(tijd(r.sec)), h('span', 'tverschil', per(r.sec, r.km))))));
  });
  const som = (l) => l.reduce((a, r) => a + r.distanceKm, 0);
  dash.draw('loopweken', (el) => {
    haal(); const nu = ma(dash.params().end), l = rows('looptrainingen'), w = Array.from({length: 12}, (_, i) => { const van = plus(nu, (i - 11) * 7); return {date: van, km: som(l.filter((r) => r.date >= van && r.date < plus(van, 7)))}; }), sc = scale([0, ...w.map((r) => r.km), 10]);
    chart(el, ['looptrainingen'], () => w.some((r) => r.km), () => bars(el, {items: w.map((r, i) => ({date: r.date, label: i === 11 ? 'nu' : i % 3 === 2 ? when(r.date) : '', from: 0, to: r.km || null, color: 'var(--strain)', value: ''})), guides: sc.guides, text: (g) => F.d0.format(g), label: 'Kilometers per week: ' + w.map((r) => `${when(r.date)} ${F.d0.format(r.km)}`).join(', '), tip: (it) => ['Week van ' + when(it.date), F.d1.format(it.to || 0) + ' km']}));
  });
  dash.draw('loopcijfers', (el) => {
    if (wacht(el, 'looptrainingen')) return; const l = rows('looptrainingen'), e = dash.params().end; if (!l.length) { tekst(el, 'Het laatste jaar staan er geen looptrainingen.'); return; }
    const m = e.slice(0, 7), vm = plus(m + '-01', -1).slice(0, 7), dag = e.slice(8), nu = som(l.filter((r) => r.date.startsWith(m))), toen = som(l.filter((r) => r.date.startsWith(vm) && r.date.slice(8) <= dag)), lang = l.reduce((a, r) => (r.distanceKm > a.distanceKm ? r : a));
    let reeks = 0, w = ma(e); const loopt = (van) => l.some((r) => r.date >= van && r.date < plus(van, 7)); if (!loopt(w)) w = plus(w, -7); while (loopt(w)) { reeks++; w = plus(w, -7); }
    const vak = (n, v, u, onder) => h('div', '', h('span', 'muted', n), number(v, u), onder ? h('span', 'muted onderregel', onder) : '');
    el.replaceChildren(vak('Deze maand', F.d1.format(nu), 'km', `${F.d1.format(toen)} km vorige maand op dezelfde dag`), vak(dash.ruw('looptrainingen')?.truncated ? 'Sinds ' + dat(l[l.length - 1].date) : 'Laatste 12 maanden', F.d0.format(som(l)), 'km', `${l.length} keer gelopen`), vak('Langste loop', F.d1.format(lang.distanceKm), 'km', dat(lang.date)), vak('Weken op rij gelopen', String(reeks), reeks === 1 ? 'week' : 'weken'));
  });
  dash.draw('loopzin', (el) => { haal(); const v = st('looprecent') === 'ok' && voorspel(recent(), 5), t = v && voorspel(recent(), 10); el.textContent = v ? `Nu ongeveer ${tijd(rond(v))} op 5 km en ${tijd(rond(t))} op 10 km.` : 'Voorspelde tijden, records en je kilometers per week.'; });

  /* ---------- bij een training ---------- */
  const gekozen = () => { const r = rows('activiteiten').find((q) => q.eventId === dash.params().training); return r && LOOP.includes(r.sport) && isLoop(r) ? r : null; };
  // Tijd per hele kilometer, tussen twee meetpunten in geschat. Een pauze zonder meting en stilstaan na de laatste meter tellen niet mee
  const kilometers = (d) => {
    const uit = []; let t = 0, vt = 0, eind = 0, vk = 0, start = 0, hart = [];
    d.t.forEach((q, i) => {
      const k = d.km[i]; if (k == null) return; const duur = Math.max(0, Math.min(d.stap, (d.eind ?? Infinity) - q)); vt = t; t += duur; if (d.hart[i] != null) hart.push(d.hart[i]);
      while (k >= uit.length + 1) { const doel = uit.length + 1, op = vt + (k > vk ? (doel - vk) / (k - vk) : 1) * (t - vt); uit.push({km: doel, sec: op - start, lengte: 1, hart: hart.length ? Math.round(hart.reduce((a, b) => a + b, 0) / hart.length) : null}); start = op; hart = []; }
      if (k > vk) eind = t; vk = k;
    });
    const rest = vk - uit.length; if (rest >= 0.1) uit.push({km: vk, sec: eind - start, lengte: rest, hart: hart.length ? Math.round(hart.reduce((a, b) => a + b, 0) / hart.length) : null}); return uit;
  };
  window.lopen.kilometers = kilometers;
  let heel = null; // van welke training alle kilometers open staan
  dash.draw('kilometers', (el) => {
    const r = gekozen(), d = r && window.trainingstroom?.(r.eventId); if (!r) { el.replaceChildren(); return; } if (!d || d.laadt) { tekst(el, 'Kilometers laden…'); return; }
    if (d.fout) { tekst(el, 'De tijden per kilometer konden niet laden.'); return; } const l = d.km?.length ? kilometers(d) : []; if (!l.length) { tekst(el, 'Van deze training zijn geen tijden per kilometer bekend.'); return; }
    const p = l.map((q) => q.sec / q.lengte), snel = Math.min(...p.filter((_, i) => l[i].lengte === 1), l.length === 1 ? p[0] : Infinity);
    const toon = l.length > 15 && heel !== r.eventId ? 10 : l.length, knop = h('button', 'knop', `Toon alle ${F.d0.format(l.length)} stukken`); knop.type = 'button'; knop.addEventListener('click', () => { heel = r.eventId; dash.draw('kilometers'); });
    el.replaceChildren(...l.slice(0, toon).map((q, i) => { const balk = h('span', 'zonebalk', h('i')); balk.firstChild.style.cssText = `width: ${Math.min(100, (100 * snel) / p[i])}%; background: var(${p[i] === snel ? '--action' : '--strain'})`; return h('div', 'zone', h('span', 'label', q.lengte === 1 ? `Km ${q.km}` : `Laatste ${F.d0.format(q.lengte * 1000)} m`, h('span', 'muted', [q.hart ? q.hart + ' bpm' : '', p[i] === snel && l.length > 1 ? 'snelste' : ''].filter(Boolean).join(', '))), h('span', 'number', tijd(p[i]), h('small', '', ' per km')), balk); }), ...(toon < l.length ? [knop] : []));
  });
  dash.draw('vergelijkbaar', (el) => {
    const r = gekozen(); if (!r) { el.replaceChildren(); return; } if (wacht(el, 'looptrainingen')) return;
    const l = rows('looptrainingen').filter((q) => q.start < r.start && !zelfde(q, r) && Math.abs(q.distanceKm / r.distanceKm - 1) <= 0.1).slice(0, 5), tempo = (q) => (q.movingMinutes * 60) / q.distanceKm, vast = (q) => (q.avgPace ? q.avgPace.split('/')[0] : tijd(tempo(q))), sec = (q) => vast(q).split(':').reduce((a, b) => a * 60 + Number(b), 0); if (!l.length) { tekst(el, 'Je liep het laatste jaar nog niet eerder ongeveer deze afstand.'); return; }
    el.replaceChildren(...l.map((q) => { const v = sec(r) - sec(q), b = r.avgHeartRate && q.avgHeartRate ? r.avgHeartRate - q.avgHeartRate : null; return h('div', 'row', h('span', '', dat(q.date), h('span', 'muted onderregel', [F.d1.format(q.distanceKm) + ' km', q.avgHeartRate ? q.avgHeartRate + ' bpm' : ''].filter(Boolean).join(', '))), h('span', 'rwaarde', number(vast(q), 'per km'), h('span', 'tverschil', v === 0 ? 'nu even snel' : `nu ${Math.abs(v)} sec ${v < 0 ? 'sneller' : 'langzamer'}` + (b == null || !b ? '' : `, ${Math.abs(b)} bpm ${b < 0 ? 'lager' : 'hoger'}`)))); }));
  });
  dash.onData(() => { const r = gekozen(), ooit = ['activiteiten', 'trainingen', 'looptrainingen'].some((id) => rows(id).some((q) => q.sport === 'RUNNING')); [['kilometerkaart', !r], ['vergelijkkaart', !r], ['loopkaart', !ooit], ['looptrendkaart', !ooit]].forEach(([id, weg]) => { const el = document.getElementById(id); if (el && el.hidden !== weg) el.hidden = weg; }); });
})();
