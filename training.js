// Eén training: kerncijfers, hartslag door de training en de tijd in je eigen hartslagzones. Wordt pas opgehaald als je hem opent.
(() => {
  const bak = new Map(), KLEUR = [1, 2, 3, 4, 5].map((i) => `var(--zone-${i})`);
  const haal = async (r) => {
    bak.set(r.eventId, {laadt: true});
    try {
      const interval = Math.max(5, Math.min(600, Math.ceil((r.movingMinutes * 60) / 450)));
      const st = await dash.haal('get_activity_streams', {eventId: r.eventId, channels: [...(r.distanceKm ? ['heartrate', 'distance', 'speed', 'position'] : ['heartrate']), ...(/RIDE|CYCL/.test(r.sport) ? ['watts'] : [])], intervalSeconds: interval});
      bak.set(r.eventId, {stap: st.intervalSeconds, t: st.t || [], hart: st.heartrate || [], km: st.distanceKm || [], plek: st.position || [], watt: st.watts || [], tempo: (st.paceSecondsPerKm || (st.speedKmh || []).map((v) => (v > 1 ? 3600 / v : null))).map((v) => (v > 0 && v < 3600 ? v : null)), eind: st.window?.toSeconds});
    } catch (e) { console.warn('training', e.message); bak.set(r.eventId, {fout: true}); }
    dash.setParams({});
  };
  window.trainingstroom = (id) => bak.get(id);
  window.laadTraining = (r, opnieuw) => { if (!bak.has(r.eventId) || (opnieuw && bak.get(r.eventId).fout)) haal(r); };
  const gekozen = () => window.trainingVan(dash.params().training);
  const klok = (sec) => Math.floor(sec / 60) + ':' + String(Math.round(sec % 60)).padStart(2, '0');
  const uurmin = (iso, sec) => { const m = Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16)) + Math.round(sec / 60); return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  dash.draw('trainingkop', (el) => {
    const r = gekozen(); if (!r) { el.replaceChildren(h('p', 'muted', dash.data('activiteiten').status === 'loading' ? 'Laden…' : 'Deze training is niet gevonden.')); return; }
    const [sport, ic] = SPORT[r.sport] || [r.sport, 'sport'], tag = h('span', 'tag', icon(ic), number(telLoad(r) == null ? '—' : F.d1.format(inspanning(telLoad(r))))); tag.style.setProperty('--color', 'var(--strain)');
    const feiten = [['Duur', show(r.movingMinutes, 'd0'), 'min'], ['Afstand', r.distanceKm ? F.d1.format(r.distanceKm) : null, 'km'], ['Tempo', r.avgPace ? r.avgPace.split('/')[0] : null, 'per km'], ['Snelheid', !r.avgPace && r.avgSpeedKmh ? F.d1.format(r.avgSpeedKmh) : null, 'km/u'], ['Gemiddelde hartslag', r.avgHeartRate, 'bpm'], ['Hoogste hartslag', r.maxHeartRate, 'bpm'], ['Vermogen', r.avgPower, 'watt'], ['Hoe zwaar het voelde', r.rpe, 'van 10']].filter((q) => q[1] != null);
    el.replaceChildren(h('div', 'trainingtitel', h('span', 'pill', tag), h('div', '', h('strong', 'card-title', r.name || sport), h('span', 'muted', `${sport}, ${when(r.date, {weekday: 'short', day: 'numeric', month: 'short'})} om ${(r.start || '').slice(11, 16)}`))),
      h('div', 'feiten', ...feiten.map(([n, v, e]) => h('div', '', h('span', 'muted', n), number(String(v), e)))), h('p', 'muted', 'Het blauwe getal is de belasting van deze training, van 0 tot 21.' + (isKracht(r) ? (window.krachtlast?.(r) != null ? ' Bij deze krachttraining tellen je sets, herhalingen en gewicht uit Cadence mee.' : r.rpe ? ' Bij krachttraining telt de duur en hoe zwaar het voelde.' : ' Bij krachttraining telt de duur. Vul in OpenAthlete in hoe zwaar het voelde, dan klopt het beter; nu reken ik met een 4.') : '')));
  });
  const stand = (el, doe) => {
    const r = gekozen(); if (!r) { el.replaceChildren(); return; }
    const d = bak.get(r.eventId); if (!d) { haal(r); }
    if (!d || d.laadt) { el.replaceChildren(h('p', 'muted', 'Hartslag laden…')); return; }
    if (d.fout) { const b = h('button', 'knop', 'Opnieuw proberen'); b.type = 'button'; b.addEventListener('click', () => { bak.delete(r.eventId); dash.setParams({}); }); el.replaceChildren(h('p', 'muted', 'De hartslag kon niet laden.'), b); return; }
    const p = d.t.map((t, i) => [t, d.hart[i]]).filter((q) => q[1] != null);
    if (p.length < 3) { el.replaceChildren(h('p', 'muted', 'Van deze training is geen hartslag bekend.')); return; }
    el.replaceChildren(); doe(r, d, p); // eerst leeg, anders telt de hoogte van de laadtekst
  };
  dash.draw('trainingshart', (el) => stand(el, (r, d, p) => {
    const v = p.map((q) => q[1]), sc = scale(v, 40), f = frame(el, `Hartslag tijdens de training: van ${Math.min(...v)} tot ${Math.max(...v)} slagen per minuut`, sc.guides, String), eind = p[p.length - 1][0] || 1;
    const x = (t) => f.left + (t / eind) * (f.right - f.left), y = (q) => f.bottom - ((q - sc.min) / (sc.max - sc.min)) * (f.bottom - f.top);
    sc.guides.forEach((g) => f.svg.append(s('path', {class: 'grid', d: `M${f.left} ${y(g)}H${f.right}`}), s('text', {class: 'axis', x: 0, y: y(g) + 3.5}, String(g))));
    let pad = ''; p.forEach(([t, q], i) => { pad += (i && t - p[i - 1][0] <= d.stap * 3 ? 'L' : 'M') + x(t).toFixed(1) + ' ' + y(q).toFixed(1); });
    f.svg.append(s('path', {d: pad, style: 'stroke: var(--strain)', 'stroke-width': 1.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round'}));
    f.svg.append(s('text', {x: f.left, y: f.H - 6}, uurmin(r.start, 0)), s('text', {x: f.right, y: f.H - 6, 'text-anchor': 'end'}, uurmin(r.start, eind)));
    probe(el, f, p.map((q) => x(q[0])), (i) => [uurmin(r.start, p[i][0]), p[i][1] + ' bpm']);
  }));
  dash.draw('zonebron', (el) => { el.textContent = persoon.zones()?.bron || ''; });
  dash.draw('trainingszones', (el) => stand(el, (r, d, p) => {
    const zones = persoon.zones()?.l; if (!zones?.length) { el.replaceChildren(h('p', 'muted', 'Je hartslagzones zijn nog niet bekend.')); return; }
    const tel = zones.map((z, i) => p.filter(([, q]) => (i === 0 || q >= z.min) && (i === zones.length - 1 || q < zones[i + 1].min)).length * d.stap), som = tel.reduce((a, b) => a + b, 0) || 1;
    el.replaceChildren(...zones.map((z, i) => {
      const laatste = i === zones.length - 1, balk = h('span', 'zonebalk', h('i')); balk.firstChild.style.cssText = `width: ${(100 * tel[i]) / som}%; background: ${KLEUR[i]}`;
      return h('div', 'zone' + (tel[i] ? '' : ' leeg'), h('span', 'label', z.naam, h('span', 'muted', i === 0 ? `tot ${z.max} bpm` : laatste ? `vanaf ${z.min} bpm` : `${z.min} tot ${z.max} bpm`)), h('span', 'number', klok(tel[i]), h('small', '', ' ' + Math.round((100 * tel[i]) / som) + '%')), balk);
    }).reverse());
  }));
})();
