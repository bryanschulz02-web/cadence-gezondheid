// Hartslagzones per week. Van elke training wordt één keer de hartslag opgehaald en alleen bewaard hoe lang je op elke hartslag zat.
(() => {
  const DAG = 864e5, plus = (d, n) => new Date(Date.parse(d) + n * DAG).toISOString().slice(0, 10), BEWAAR = 372;
  let bak = null, versie = 0, bezig = false, wacht = 0, uur = null;
  const groei = {klaar: 0, totaal: 0}, lees = () => bak || (bak = dash.bewaard('zonetijd') || {});
  // {d: datum, s: seconden per punt, l: laagste hartslag, n: aantal punten per slag vanaf l}
  const tel = (r, st) => {
    const v = (st.heartrate || []).filter((q) => q > 25 && q < 250).map(Math.round), l = v.length ? Math.min(...v) : 0, n = v.length ? new Array(Math.max(...v) - l + 1).fill(0) : [];
    v.forEach((q) => n[q - l]++); return {d: r.date, s: st.intervalSeconds, l, n};
  };
  window.zoneversie = () => versie;
  // Minuten op 40 tot 60%, 60 tot 80% en vanaf 80% van je hartslagreserve; null als de hartslag van die training er (nog) niet is
  window.zonetijd = (id, g) => {
    const q = lees()[id]; if (!q || !q.n.length) return null; const u = [0, 0, 0];
    q.n.forEach((a, i) => { const h_ = q.l + i; if (a && h_ >= g.matig) u[h_ >= g.top ? 2 : h_ >= g.zwaar ? 1 : 0] += (a * q.s) / 60; }); return u;
  };
  const lijst = () => {
    const m = new Map(), vanaf = plus(dash.params().end, -BEWAAR);
    for (const id of ['trainingen', 'jaartrainingen']) if (dash.ruw(id)) for (const r of rows(id)) if (r.avgHeartRate != null && r.movingMinutes > 0 && r.date > vanaf) m.set(r.eventId, r);
    return [...m.values()].sort((a, b) => (a.start < b.start ? 1 : -1));
  };
  const haal = async () => {
    uur = null; if (bezig || Date.now() < wacht || document.hidden || !dash.bewaard('sleutel')) return;
    const mis = lijst().filter((r) => !lees()[r.eventId]); if (!mis.length) return;
    bezig = true; Object.assign(groei, {klaar: 0, totaal: mis.length}); let achter = 0;
    const bewaar = () => { const vanaf = plus(dash.params().end, -BEWAAR); bak = Object.fromEntries(Object.entries(bak).filter(([, q]) => q.d > vanaf)); dash.bewaar('zonetijd', bak); versie++; dash.setParams({}); };
    const werk = async () => { for (let r; achter < 3 && (r = mis.shift()); ) {
      try { const t = tel(r, await dash.haal('get_activity_streams', {eventId: r.eventId, channels: ['heartrate'], intervalSeconds: Math.max(10, Math.min(600, Math.ceil((r.movingMinutes * 60) / 1200)))})); if (!dash.bewaard('sleutel')) return; bak[r.eventId] = t; achter = 0; groei.klaar++; if (groei.klaar % 25 === 0) bewaar(); }
      catch (e) { console.warn('zones', e.message); achter++; }
    } };
    await Promise.all([werk(), werk(), werk()]); bezig = false; if (groei.klaar < groei.totaal) wacht = Date.now() + 3e5; if (dash.bewaard('sleutel')) bewaar();
  };
  // Pas als het scherm rustig is, zodat openen niet trager wordt
  dash.onData(() => { if (!uur && !bezig && dash.data('trainingen').status === 'ok') uur = setTimeout(haal, 1500); });

  dash.calc('zoneweek', {
    title: 'Tijd in hartslagzones',
    description: 'Minuten van de laatste 7 dagen en gemiddeld per week over 4 weken: 40 tot 80% en vanaf 80% van je hartslagreserve, zoals zone 1 tot 3 en zone 4 en 5 bij WHOOP.',
    inputs: ['trainingsminuten', 'halfjaarTot', 'grenzen'],
    fn: (train, half, grenzen) => {
      if (!grenzen.length || !half.length) return []; const eind = Date.parse(half[half.length - 1].date);
      const som = (dagen, k) => train.filter((r) => { const g = (eind - Date.parse(r.date)) / DAG; return g >= 0 && g < dagen; }).reduce((a, r) => a + r[k], 0), geschat = train.filter((r) => { const g = (eind - Date.parse(r.date)) / DAG; return g >= 0 && g < 28 && r.geschat; }).length;
      return [{rustig: som(7, 'rustig'), top: som(7, 'top'), rustigMaand: som(28, 'rustig') / 4, topMaand: som(28, 'top') / 4, geschat, van: grenzen[0].matig, vanaf: grenzen[0].top}];
    },
  });
  const duur = (m) => { const v = Math.round(m); return v < 60 ? [String(v), 'min'] : [Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0'), 'uur']; };
  dash.draw('zoneweek', (el) => {
    const d = dash.data('zoneweek'), r = rows('zoneweek')[0]; if (d.status === 'loading') return;
    if (!r) { el.replaceChildren(h('p', 'muted', d.status === 'error' ? 'Dit kon niet laden.' : 'Je hartslaggrenzen zijn nog niet bekend.')); return; }
    const j = persoon.leeftijd(), doel = j < 18 ? null : j < 40 ? [[100, '100'], [10, '10']] : [[70, '70 tot 100'], [7, '7 tot 10']]; // WHOOP: 100 en 10 voor jonge volwassenen, daarna langzaam minder
    const a = Math.ceil(r.van), b = Math.ceil(r.vanaf), rij = (naam, grens, nu, maand, q, kleur) => {
      const s_ = h('span', 'zonebalk', h('i')); s_.firstChild.style.cssText = `width: ${Math.min(100, (100 * nu) / (q ? q[0] : Math.max(nu, maand, 1)))}%; background: ${kleur}`;
      return h('div', 'zone', h('span', 'label', naam, h('span', 'muted', grens)), number(...duur(nu)), s_, h('span', 'muted zonevoet', `${q ? `Doel ${q[1]} minuten. ` : ''}Gemiddeld ${Math.round(maand)} per week in 4 weken.`));
    };
    el.replaceChildren(rij('Rustig tot stevig', `${a} tot ${b - 1} bpm`, r.rustig, r.rustigMaand, doel?.[0], 'var(--zone-2)'), rij('Heel zwaar', `vanaf ${b} bpm`, r.top, r.topMaand, doel?.[1], 'var(--zone-5)'),
      h('p', 'muted', (doel ? 'De doelen komen van WHOOP. ' : '') + 'De grenzen liggen op 40 en 80% van je hartslagreserve, met een maximum van ' + persoon.maxHart()?.v + '.' + (bezig ? ' Je trainingen worden nu doorgerekend.' : r.geschat ? ` Van ${r.geschat === 1 ? 'één training' : r.geschat + ' trainingen'} is alleen de gemiddelde hartslag bekend.` : '')));
  });
})();
