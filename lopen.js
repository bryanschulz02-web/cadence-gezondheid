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
  const looplijst = ({answer}) => {
    const l = []; dash.lader('activiteiten', answer).filter(isLoop).forEach((r) => { const i = l.findIndex((q) => zelfde(q, r)); if (i < 0) l.push(r); else if (!l[i].avgHeartRate && r.avgHeartRate) l[i] = r; }); return {rows: l};
  };
  dash.loader('looptrainingen', {description: 'Hardlooptrainingen van een jaar, dubbele één keer.', fn: looplijst});
  dash.loader('loopouder', {description: 'Hardlooptrainingen van de 17 weken daarvoor.', fn: looplijst});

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
  window.lopen = {isLoop, naam, voorspel, rand, tijd, zeker};

  /* ---------- vergelijken ---------- */
  const vast = (q) => (q.avgPace ? q.avgPace.split('/')[0] : tijd((q.movingMinutes * 60) / q.distanceKm)), seconden = (q) => vast(q).split(':').reduce((a, b) => a * 60 + Number(b), 0);
  const eerder = (r) => rows('looptrainingen').filter((q) => q.start < r.start && !zelfde(q, r) && Math.abs(q.distanceKm / r.distanceKm - 1) <= 0.1);
  const verschilzin = (r, q) => { const v = seconden(r) - seconden(q), b = r.avgHeartRate && q.avgHeartRate ? r.avgHeartRate - q.avgHeartRate : null; return (v ? `${Math.abs(v)} sec per km ${v < 0 ? 'sneller' : 'langzamer'} dan` : 'Even snel als') + ` op ${when(q.date, {day: 'numeric', month: 'long'})}` + (b == null ? '.' : Math.abs(b) < 2 ? ', met dezelfde hartslag.' : `, met een ${b < 0 ? 'lagere' : 'hogere'} hartslag (${Math.abs(b)} bpm).`); };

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
  // De gekozen afstand geldt voor het hele blok; de knoppen zijn meteen de onderkant van de grafiek
  const keus = () => dash.params().afstand ?? 0, knoppen = all('.loopkeus button'), record = (km) => rows('looprecords').find((q) => Math.abs(Math.log(q.km / km)) < 0.01);
  knoppen.forEach((b) => b.addEventListener('click', () => dash.setParams({afstand: Number(b.dataset.i)})));
  dash.onData(() => knoppen.forEach((b) => { const v = String(Number(b.dataset.i) === keus()); if (b.getAttribute('aria-pressed') !== v) b.setAttribute('aria-pressed', v); }));
  const groeilink = (c) => { const a = h('a', 'nu', ...c.childNodes, h('span', 'more', 'Progressie', icon('rechts'))); a.href = '#loopgroei'; return a; };
  const cel = (n, v, onder, klas = '') => h('span', klas, h('span', 'muted', n), number(v), onder ? h('span', 'muted onderregel', onder) : '');
  dash.draw('loopvoorspelling', (el) => {
    const groep = document.getElementById('loopafstand'), zet = (weg) => { if (groep.hidden !== weg) groep.hidden = weg; }; if (wacht(el, 'looprecent')) { zet(true); return; }
    const l = recent(), km = DOELEN[keus()], v = voorspel(l, km), pr = record(km); zet(!v); if (!v) { tekst(el, 'Je hebt de laatste 17 weken geen loop van minstens 1,5 km met een tijd. Loop een keer hard, dan verschijnt hier een voorspelling.'); return; }
    const meer = new Set(l.map((r) => r.date)).size > 1, sec = rond(v), d = pr ? sec - Math.round(pr.sec) : null, uit = v.uit.map((q) => `${klein(q.km)} van ${dat(q.date)}`).join(' en ');
    const zin = !pr ? 'Je hebt op deze afstand nog geen record.' : Math.abs(d) < 1 ? `Dit is je record, van ${dat(pr.date)}.` : d > 0 ? `Dat is ${tijd(d)} langzamer dan je record van ${dat(pr.date)}.` : `Dat is ${tijd(-d)} sneller dan je record van ${dat(pr.date)}. Een nieuw record lijkt haalbaar.`;
    el.replaceChildren(h('strong', 'card-title', naam(km)), h('div', 'looptwee', groeilink(cel('Nu ongeveer', tijd(sec), per(v.sec, km), 'nu')), pr ? cel('Record', tijd(pr.sec), per(pr.sec, km)) : ''), h('p', '', zin), h('p', 'muted', `${zeker(v, km, dash.params().end, meer)}, uit je ${uit}.`));
  });
  // Tempo per afstand: de lijn is nu, de open rondjes zijn je records. Hoger is sneller
  dash.draw('tempokromme', (el) => {
    const leg = document.getElementById('looplegenda'), l = st('looprecent') === 'ok' ? recent() : [], nu = DOELEN.map((km) => { const v = voorspel(l, km); return v && v.sec / km; }), weg = !nu[0]; if (leg.hidden !== weg) leg.hidden = weg; if (weg) { el.replaceChildren(); return; }
    const pr = DOELEN.map((km) => { const r = record(km); return r ? r.sec / r.km : null; }), alle = [...nu, ...pr.filter(Boolean)], lo = Math.min(...alle), hi = Math.max(...alle, lo + 30);
    const f = frame(el, 'Tempo per afstand. ' + DOELEN.map((km, i) => `${naam(km)}: nu ${tijd(nu[i])} per km` + (pr[i] ? `, record ${tijd(pr[i])}` : '')).join('. '), [], String), x = (i) => 3 + ((f.W - 6) * (i + 0.5)) / 5, top = 24, onder = f.H - 26, y = (v) => top + ((v - lo) / (hi - lo)) * (onder - top), kol = (f.W - 6) / 5;
    f.svg.append(s('rect', {x: x(keus()) - kol / 2, y: 0, width: kol, height: f.H, rx: 8, style: 'fill: var(--track); opacity: .55'}), s('path', {d: smooth(nu.map((v, i) => [x(i), y(v)])), style: 'stroke: var(--strain)', 'stroke-width': 2, 'stroke-linecap': 'round'}));
    nu.forEach((v, i) => {
      // Het getal staat aan de kant waar het record niet staat
      const boven = pr[i] && pr[i] > v + 0.5;
      if (pr[i] && Math.abs(pr[i] - v) > 0.5) f.svg.append(s('circle', {cx: x(i), cy: y(pr[i]), r: 4, style: 'fill: var(--surface, var(--bg)); stroke: var(--text)', 'stroke-width': 1.8}));
      f.svg.append(s('circle', {cx: x(i), cy: y(v), r: i === keus() ? 5 : 3.5, style: 'fill: var(--strain)'}), s('text', {class: i === keus() ? 'value' : '', x: x(i), y: y(v) + (boven ? -11 : 19), 'text-anchor': 'middle'}, tijd(v)));
    });
  });
  // Je laatste loop, met een tik naar de training
  const laatste = () => rows('activiteiten').find((r) => LOOP.includes(r.sport) && isLoop(r)) || null;
  dash.draw('laatsteloop', (el) => {
    const r = laatste(); if (!r) { el.replaceChildren(); return; } const q = eerder(r)[0];
    el.replaceChildren(h('strong', 'card-title', when(r.date, {weekday: 'long', day: 'numeric', month: 'long'})), h('span', 'loopdrie', cel('Afstand in km', F.d1.format(r.distanceKm)), cel('Tempo per km', vast(r)), r.avgHeartRate ? cel('Hartslag', String(r.avgHeartRate)) : ''), q ? h('span', 'muted', verschilzin(r, q)) : '');
  });
  dash.draw('loopadvies', (el) => {
    const l = rand(recent()); if (!l.length) { el.textContent = ''; return; } const kort = l.filter((r) => r.km <= 10.1), laatst = (kort.length ? kort : l).reduce((a, r) => (r.date > a ? r.date : a), ''), weken = Math.floor((Date.parse(dash.params().end) - Date.parse(laatst)) / DAG / 7);
    el.textContent = 'Gerekend op een vlak parcours.' + (weken >= 8 ? ` Je laatste snelle loop tot 10 km is ${weken} weken geleden. Een nieuwe 5 km-test maakt dit een stuk betrouwbaarder.` : new Set(recent().map((r) => r.date)).size < 2 ? ' Het komt nu uit één loop. Liep je die rustig, dan kun je sneller zijn.' : '');
  });
  dash.draw('looprecordlijst', (el) => {
    if (wacht(el, 'looprecords')) return; const l = rows('looprecords').filter((r) => [1, 3, 5, 10, 15].includes(r.km) || Math.abs(r.km - HALF) < 0.05 || Math.abs(r.km - HEEL) < 0.05); if (!l.length) { tekst(el, 'Er zijn nog geen looprecords.'); return; }
    el.replaceChildren(...l.map((r) => h('div', 'looprij', h('span', '', naam(r.km), (Date.parse(dash.params().end) - Date.parse(r.date)) / DAG < 14 ? h('span', 'recordtag', 'Nieuw') : ''), h('span', 'muted', dat(r.date)), number(tijd(r.sec)))));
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
    el.replaceChildren(vak('Deze maand', F.d1.format(nu), 'km', toen ? `${F.d1.format(toen)} km vorige maand op dezelfde dag` : 'Vorige maand op dezelfde dag ook nog niets'.replace('ook ', nu ? '' : 'ook ')), vak(dash.ruw('looptrainingen')?.truncated ? 'Sinds ' + dat(l[l.length - 1].date) : 'Laatste 12 maanden', F.d0.format(som(l)), 'km', `${l.length} keer gelopen`), vak('Langste loop', F.d1.format(lang.distanceKm), 'km', dat(lang.date)), vak('Weken op rij gelopen', String(reeks), reeks === 1 ? 'week' : 'weken'));
  });
  dash.draw('loopzin', (el) => {
    haal(); const l = st('looprecent') === 'ok' ? recent() : [], a = voorspel(l, 5), b = voorspel(l, 10), w = ma(dash.params().end), klaar = st('looptrainingen') === 'ok';
    el.replaceChildren(cel('5 km nu', a ? tijd(rond(a)) : '—'), cel('10 km nu', b ? tijd(rond(b)) : '—'), cel('Deze week', klaar ? F.d1.format(som(rows('looptrainingen').filter((r) => r.date >= w))) : '—', '')); if (klaar) el.lastChild.querySelector('.number').append(h('small', '', ' km'));
  });

  /* ---------- progressie ---------- */
  // OpenAthlete geeft geen records tot een datum in het verleden. Daarom zoekt de app in elke loop zelf de snelste stukken en rekent daarmee voor elke dag uit wat toen de voorspelling was.
  // Van elke loop worden alleen die tijden bewaard, zodat hij maar één keer opgehaald hoeft te worden
  const STUKKEN = [1.5, 3, 5, 10, 15, 20, HALF, HEEL], groei = {bezig: false, klaar: 0, totaal: 0, fout: 0, poging: false};
  const snelste = (d, km) => {
    let b = null, j = 0; for (let i = 0; i < d.length; i++) { while (j < d.length && d[j][1] - d[i][1] < km) j++; if (j >= d.length) break; const [p, q] = [d[j - 1], d[j]], sec = p[0] + ((km - (p[1] - d[i][1])) / (q[1] - p[1])) * (q[0] - p[0]) - d[i][0]; if (b == null || sec < b) b = sec; } return b;
  };
  const stukken = (a) => { const d = [[0, 0]], g = a.intervalSeconds, e = a.window?.toSeconds ?? Infinity; (a.t || []).forEach((t, i) => { const k = a.distanceKm?.[i]; if (k != null && k >= d[d.length - 1][1]) d.push([Math.min(t + g, e), k]); }); return Object.fromEntries(STUKKEN.map((km) => [km, snelste(d, km)]).filter((q) => q[1]).map(([km, sec]) => [km, Math.round(sec * 10) / 10])); };
  window.lopen.stukken = stukken;
  const alle = () => [...rows('looptrainingen'), ...rows('loopouder')].filter((r) => r.distanceKm >= 1.5 && r.date >= plus(dash.params().end, -483));
  const toondeel = () => { if (current === 'loopgroei') ['groeikop', 'groeilijn', 'groeilijst'].forEach((n) => dash.draw(n)); };
  const verzamel = async () => {
    if (groei.bezig || groei.poging || st('looptrainingen') !== 'ok' || st('loopouder') !== 'ok') return;
    const oud = dash.bewaard('loopstukken') || {}, l = alle(), bak = Object.fromEntries(l.filter((r) => oud[r.eventId]).map((r) => [r.eventId, oud[r.eventId]])), mis = l.filter((r) => !bak[r.eventId]); if (!mis.length) return;
    Object.assign(groei, {bezig: true, poging: true, klaar: 0, totaal: mis.length, fout: 0}); let achter = 0;
    const werk = async () => { for (let r; achter < 3 && (r = mis.shift()); ) {
      try { bak[r.eventId] = stukken(await dash.haal('get_activity_streams', {eventId: r.eventId, channels: ['distance'], intervalSeconds: Math.max(5, Math.min(600, Math.ceil((r.movingMinutes * 60) / 400)))})); achter = 0; }
      catch (e) { console.warn('progressie', e.message); groei.fout++; achter++; }
      groei.klaar++; if (groei.klaar % 10 === 0) dash.bewaar('loopstukken', bak); toondeel();
    } };
    await Promise.all([werk(), werk(), werk()]); groei.fout += mis.length; dash.bewaar('loopstukken', bak); groei.bezig = false; toondeel();
  };
  // Per dag van het laatste jaar de voorspelling van toen, uit de 17 weken ervoor
  let reeksbak = {};
  const reeks = (km) => {
    const s_ = dash.bewaard('loopstukken') || {}, e = dash.params().end, l = alle().filter((r) => s_[r.eventId]), sleutel = [km, e, l.length, l[0]?.eventId].join(); if (reeksbak.sleutel === sleutel) return reeksbak.l;
    const uit = []; let vorig = null, ids = null;
    for (let i = 364; i >= 0; i--) {
      const d = plus(e, -i), van = plus(d, -119), w = l.filter((r) => r.date >= van && r.date <= d), k = w.map((r) => r.eventId).join(); if (k !== ids) { ids = k; const best = STUKKEN.map((q) => w.reduce((a, r) => { const t = s_[r.eventId][q]; return t && (!a || t < a.sec) ? {km: q, sec: t, date: r.date} : a; }, null)).filter(Boolean); vorig = voorspel(best, km); }
      const weg = plus(van, -1); uit.push({date: d, sec: vorig?.sec ?? null, v: vorig, loop: w.find((r) => r.date === d), weg: l.some((r) => r.date === weg)});
    }
    reeksbak = {sleutel, l: uit}; return uit;
  };
  const groeistand = (el) => {
    haal(); dash.eens('loopouder'); const fout = ['looptrainingen', 'loopouder', 'looprecent'].some((id) => st(id) === 'error'); if (!fout) verzamel();
    const leeg = (t, opnieuw) => { tekst(el, t); if (opnieuw) { const b = h('button', 'knop', 'Opnieuw proberen'); b.type = 'button'; b.addEventListener('click', () => { groei.poging = false; ['looptrainingen', 'loopouder', 'looprecent'].filter((id) => st(id) !== 'ok').forEach((id) => dash.refresh(id)); verzamel(); dash.setParams({}); }); el.append(b); } return null; };
    if (fout) return leeg('Je lopen konden niet laden.', true); if (['looptrainingen', 'loopouder', 'looprecent'].some((id) => st(id) !== 'ok')) return leeg('Laden…');
    if (groei.bezig) return leeg(`Je lopen worden één keer doorgerekend: ${groei.klaar} van ${groei.totaal}.`);
    const s_ = dash.bewaard('loopstukken') || {}, n = alle(), mis = n.filter((r) => !s_[r.eventId]).length; if (mis > n.length * 0.1) return leeg(`${mis} van je ${n.length} lopen konden niet laden. Zonder die lopen klopt de grafiek niet.`, true);
    const km = DOELEN[keus()], nu = voorspel(recent(), km), l = reeks(km).filter((r) => r.sec); if (!nu || l.length < 14) return leeg('Er zijn nog te weinig lopen om je progressie te laten zien.'); return {km, nu: rond(nu), l, mis};
  };
  const afr = (sec) => rond({sec}), langzaam = (d) => `${tijd(Math.abs(d))} ${d < 0 ? 'sneller' : 'langzamer'}`;
  dash.draw('groeikop', (el) => {
    const g = groeistand(el), deel = document.getElementById('groeideel'), kaart = document.getElementById('groeikaart'), weg = !g; if (deel.hidden !== weg) deel.hidden = kaart.hidden = weg; if (!g) return;
    const eerst = g.l[0], best = g.l.reduce((a, r) => (r.sec < a.sec ? r : a)), d = g.nu - afr(eerst.sec), b = g.nu - afr(best.sec), sinds = eerst.date <= plus(dash.params().end, -364) ? 'een jaar geleden' : `op ${dat(eerst.date)}`;
    el.replaceChildren(h('strong', 'card-title', naam(g.km)), h('div', 'looptwee', cel('Nu ongeveer', tijd(g.nu), '', 'nu'), cel('Snelste voorspelling', tijd(b <= 0 ? g.nu : afr(best.sec)), b <= 0 ? 'nu' : dat(best.date) + (zeker(best.v, g.km, best.date, true) === 'Ruwe schatting' ? ', ruwe schatting' : ''))), h('p', '', Math.abs(d) < Math.max(5, g.nu * 0.003) ? `Ongeveer even snel als ${sinds}.` : `${langzaam(d)} dan ${sinds}.`), ...(g.mis ? [h('p', 'muted', `${g.mis} ${g.mis === 1 ? 'loop kon' : 'lopen konden'} niet laden en ${g.mis === 1 ? 'telt' : 'tellen'} niet mee.`)] : []));
    dash.draw('groeilijn'); dash.draw('groeilijst');
  });
  dash.draw('groeilijn', (el) => {
    const g = el.closest('[hidden]') ? null : groeistand(h('div')); if (!g) return; const l = [...g.l.slice(0, -1), {...g.l[g.l.length - 1], sec: g.nu}], v = l.map((r) => r.sec), lo = Math.min(...v), hi = Math.max(...v, lo + 20), stap = [10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600].find((q) => (hi - lo) / q <= 3.2) || 3600, a = Math.floor(lo / stap) * stap, z = Math.max(a + stap, Math.ceil(hi / stap) * stap), guides = []; for (let q = a; q <= z; q += stap) guides.push(q);
    const kort = (q) => (q >= 3600 ? `${Math.floor(q / 3600)}:${String(Math.round((q % 3600) / 60)).padStart(2, '0')}` : tijd(q)), f = frame(el, `Voorspelde tijd op ${klein(g.km)} van ${dat(l[0].date)} tot nu: van ${tijd(afr(v[0]))} naar ${tijd(g.nu)}`, guides, kort), x = (i) => f.left + 6 + (i * (f.right - f.left - 12)) / (l.length - 1), y = (q) => f.top + ((q - a) / (z - a)) * (f.bottom - f.top);
    guides.forEach((q) => f.svg.append(s('path', {class: 'grid', d: `M${f.left} ${y(q)}H${f.right}`}), s('text', {class: 'axis', x: 0, y: y(q) + 3.5}, kort(q))));
    // Alleen de dagen waarop de voorspelling veranderde zijn echt uitgerekend. Daartussen loopt de lijn vloeiend, want je vorm springt niet op één dag; hij komt nooit boven of onder die punten uit
    const punt = l.map((r, i) => i).filter((i) => !i || i === l.length - 1 || Math.abs(l[i].sec - l[i - 1].sec) >= 1), plek = punt.map((i) => [x(i), y(l[i].sec)]);
    f.svg.append(s('path', {class: 'lijn', d: smooth(plek), style: 'stroke: var(--strain)', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round'}), ...plek.map(([a_, b_], i) => s('circle', {class: 'dot', cx: a_, cy: b_, r: i === plek.length - 1 ? 4.5 : 3, style: 'fill: var(--strain)'})));
    [0, 1, 2].forEach((k) => { const i = Math.round((k * (l.length - 1)) / 3); f.svg.append(s('text', {x: x(i), y: f.H - 6, 'text-anchor': k ? 'middle' : 'start'}, when(l[i].date, {month: 'short', year: '2-digit'}))); }); f.svg.append(s('text', {class: 'now', x: f.right, y: f.H - 6, 'text-anchor': 'end'}, 'nu'));
    probe(el, f, plek.map((q) => q[0]), (i) => [dat(l[punt[i]].date), tijd(afr(l[punt[i]].sec))]);
  });
  dash.draw('groeilijst', (el) => {
    const g = el.closest('[hidden]') ? null : groeistand(h('div')); if (!g) return; const min = Math.max(3, g.nu * 0.002), m = g.l.map((r, i) => ({...r, d: i ? r.sec - g.l[i - 1].sec : 0})).filter((r) => Math.abs(r.d) >= min).reverse().slice(0, 8);
    if (!m.length) { tekst(el, 'In deze periode veranderde je voorspelling nauwelijks.'); return; }
    el.replaceChildren(...m.map((r) => h('div', 'row', h('span', '', dat(r.date), h('span', 'muted onderregel', r.loop && !(r.d > 0 && r.weg) ? `Na je loop van ${F.d1.format(r.loop.distanceKm)} km` : 'Snelle loop ouder dan 17 weken')), h('span', 'rwaarde', number(tijd(afr(r.sec))), h('span', 'tverschil' + (r.d < 0 ? ' goed' : ''), langzaam(r.d))))));
  });

  /* ---------- bij een training ---------- */
  const gekozen = () => { const r = window.trainingVan(dash.params().training); return r && LOOP.includes(r.sport) && isLoop(r) ? r : null; };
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
    const p = l.map((q) => q.sec / q.lengte), hele = l.filter((q) => q.lengte === 1).length, snel = hele > 1 ? Math.min(...p.slice(0, hele)) : null, deel = (a, b) => l.slice(a, b).reduce((o, q) => o + q.sec, 0) / l.slice(a, b).reduce((o, q) => o + q.lengte, 0), gem = deel(0, l.length), uiterst = Math.max(15, ...p.map((v) => Math.abs(v - gem)));
    const helft = Math.floor(hele / 2), hd = hele >= 4 ? Math.round(deel(hele - helft, hele) - deel(0, helft)) : null, zin = hd == null ? '' : Math.abs(hd) < 3 ? ' Je liep heel gelijkmatig.' : ` Je tweede helft ging ${Math.abs(hd)} sec per km ${hd < 0 ? 'sneller' : 'langzamer'} dan je eerste.`;
    const toon = l.length > 15 && heel !== r.eventId ? 10 : l.length, knop = h('button', 'knop', `Toon alle ${F.d0.format(l.length)} stukken`); knop.type = 'button'; knop.addEventListener('click', () => { heel = r.eventId; dash.draw('kilometers'); });
    // De balk begint in het midden, bij je gemiddelde: naar rechts is sneller, naar links langzamer
    el.replaceChildren(h('p', 'muted', `Gemiddeld ${tijd(gem)} per km.${zin}`), h('div', 'kmrij kop', h('span', 'muted', 'Km'), h('span', 'muted', 'Tempo'), h('span', 'muted uitleg', h('span', '', 'Langzamer'), h('span', '', 'Sneller')), h('span', 'muted', 'Hartslag')), ...l.slice(0, toon).map((q, i) => {
      const v = gem - p[i], b = h('span', 'middenbalk', h('i')); b.firstChild.style.cssText = `${v < 0 ? 'right' : 'left'}: 50%; width: ${(50 * Math.abs(v)) / uiterst}%; background: var(${p[i] === snel ? '--action' : v < 0 ? '--grijs' : '--strain'})`;
      return h('div', 'kmrij', h('span', '', q.lengte === 1 ? String(q.km) : F.d0.format(q.lengte * 1000) + ' m'), h('span', 'number', tijd(p[i]), p[i] === snel ? h('span', 'sr', ', snelste') : ''), b, h('span', 'number', q.hart ? String(q.hart) : '—'));
    }), ...(toon < l.length ? [knop] : []));
  });
  dash.draw('vergelijkbaar', (el) => {
    const r = gekozen(); if (!r) { el.replaceChildren(); return; } if (wacht(el, 'looptrainingen')) return; const l = eerder(r).slice(0, 5); if (!l.length) { tekst(el, 'Je liep het laatste jaar nog niet eerder ongeveer deze afstand.'); return; }
    const rij = (n, q, d, klas = '') => h('div', 'vergelijkrij' + klas, h('span', '', n), h('span', 'number', vast(q)), h('span', 'number', q.avgHeartRate ? String(q.avgHeartRate) : '—'), d);
    el.replaceChildren(h('p', '', verschilzin(r, l[0])), h('div', 'vergelijkrij kop', ...['Datum', 'Tempo', 'Hartslag', 'Deze loop was'].map((n) => h('span', 'muted', n))), rij('Nu', r, h('span', ''), ' nu'), ...l.map((q) => { const v = seconden(r) - seconden(q); return rij(dat(q.date), q, h('span', 'tverschil' + (v < 0 ? ' goed' : ''), v === 0 ? 'even snel' : `${Math.abs(v)} sec ${v < 0 ? 'sneller' : 'langzamer'}`)); }));
  });
  dash.onData(() => { const r = gekozen(), z = laatste(), kaart = document.getElementById('laatstekaart'), ooit = ['activiteiten', 'trainingen', 'looptrainingen'].some((id) => rows(id).some((q) => q.sport === 'RUNNING')); if (z) kaart.dataset.training = z.eventId; [['laatstekaart', !z], ['kilometerkaart', !r], ['vergelijkkaart', !r], ['loopkaart', !ooit], ['looptrendkaart', !ooit]].forEach(([id, weg]) => { const el = document.getElementById(id); if (el && el.hidden !== weg) el.hidden = weg; }); });
})();
