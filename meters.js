// Toerentellers: alleen voor metingen met duidelijke zones. De gekleurde boog toont welke waarden goed zijn.
(() => {
  const BLAUW = 'var(--sleep)', GROEN = 'var(--action)', GEEL = 'var(--recovery-mid)', ORANJE = 'var(--oranje)', HALF = 115;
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
    const id = 'staart-' + ++nr, svg = s('svg', {viewBox: '0 0 200 172', role: 'img'}), N = 92, stap = (2 * HALF) / N;
    const laag = (cls, r) => {
      const g = s('g', {class: cls});
      for (let i = 0; i < N; i++) { const a = -HALF + i * stap, c = kleur(m, m.min + ((i + 0.5) / N) * (m.max - m.min)); g.append(s('path', {d: boog(a, Math.min(HALF, a + stap + 0.5), r), style: `stroke: ${c}`})); }
      return g;
    };
    const rand = laag('rand', 88);
    for (const [a, v] of [[-HALF, m.min], [HALF, m.max]]) { const [cx, cy] = punt(a, 88); rand.append(s('circle', {cx, cy, r: 1.75, style: `fill: ${kleur(m, v)}`})); }
    const verloop = s('linearGradient', {id, gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0, y1: 8, y2: 52}), defs = s('defs', {});
    [[0, 1], [0.24, 1], [0.27, 0.55], [1, 0]].forEach(([o, a]) => verloop.append(s('stop', {offset: o, style: `stop-color: var(--text); stop-opacity: ${a}`}))); defs.append(verloop);
    const wijzer = s('g', {class: 'wijzer'}); wijzer.append(s('rect', {x: 97.2, y: 8, width: 5.6, height: 44, rx: 2.4, style: `fill: url(#${id})`}));
    svg.append(defs, laag('gloed', 79), rand, wijzer);
    if (m.einden) svg.append(s('text', {class: 'eind', x: 34, y: 158, 'text-anchor': 'middle'}, m.einden[0]), s('text', {class: 'eind', x: 166, y: 158, 'text-anchor': 'middle'}, m.einden[1]));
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
    d.onder.textContent = m.einden ? '' : m.sub; d.onder.hidden = !!m.einden;
    zet(el);
  });
  // Tegel op Home: het cijfer in het vakje en de zone ernaast
  dash.draw('stresstand', (el) => { const m = dash.data('gezondheid').status === 'ok' && METERS.stress(); el.textContent = m ? zone(m)[2] : '—'; el.style.color = m ? zone(m)[1] : ''; });
})();

// Slaapkwaliteit: vijf onderdelen van de laatste nacht, elk in een van drie zones
dash.calc('slaapkwaliteit', {
  title: 'Slaapkwaliteit van de laatste nacht',
  description: 'Uren: vanaf 7 goed, onder 6 laag. Efficiëntie (slaap als deel van slaap plus wakker liggen): vanaf 85% goed, onder 75% laag. REM vanaf 21% en diep vanaf 16% goed, zoals Garmin. Slaapritme: vanaf 80 goed, onder 60 laag.',
  inputs: ['halfjaarTot', 'metingenTot', 'laatsteNacht', 'regelmaat'],
  fn: (halfjaarTot, metingenTot, laatsteNacht, regelmaat) => {
    const d = laatsteNacht[0]?.date, r = halfjaarTot.find((q) => q.date === d); if (!r) return [];
    const wakker = metingenTot.find((q) => q.date === d)?.SLEEP_AWAKE_DURATION ?? null, uur = r.SLEEP_DURATION;
    const fasen = [r.SLEEP_REM_DURATION, r.SLEEP_DEEP_DURATION, r.SLEEP_LIGHT_DURATION], som = fasen.every((v) => v != null) ? fasen.reduce((a, b) => a + b, 0) : 0;
    const rij = (id, waarde, laag, goed) => ({id, waarde, zone: waarde == null ? null : waarde >= goed ? 2 : waarde >= laag ? 1 : 0});
    return [rij('uren', uur, 6, 7), rij('efficientie', wakker == null || !uur ? null : Math.round((100 * uur) / (uur + wakker)), 75, 85), rij('rem', som ? Math.round((100 * fasen[0]) / som) : null, 14, 21), rij('diep', som ? Math.round((100 * fasen[1]) / som) : null, 10, 16),
      rij('ritme', regelmaat[0]?.maand ?? null, 60, 80), {id: 'wakker', waarde: wakker == null ? null : Math.round(wakker * 60), zone: null}, {id: 'hartslag', waarde: r.hrMin ?? null, tijd: r.hrMinTime ?? null, zone: null}];
  },
});
(() => {
  const RIJ = {uren: ['Slaapduur', 'maan'], efficientie: ['Efficiëntie', 'meter'], rem: ['REM-slaap', 'maan'], diep: ['Diepe slaap', 'maan'], ritme: ['Slaapritme', 'klok']}, ZONE = ['Laag', 'Voldoende', 'Goed'], KLEUR = ['var(--oranje)', 'var(--muted)', 'var(--action)'];
  const duur = (m) => Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0');
  dash.draw('kwaliteit', (el) => list(el, 'slaapkwaliteit', rows('slaapkwaliteit').filter((r) => RIJ[r.id] && r.waarde != null), (r) => {
    const [naam, ic] = RIJ[r.id], vak = h('span', 'zones', ...[0, 1, 2].map(() => h('i')));
    vak.children[r.zone].style.background = KLEUR[r.zone]; vak.setAttribute('role', 'img'); vak.setAttribute('aria-label', ZONE[r.zone]);
    return h('div', 'kwal', icon(ic), h('span', 'label', naam), vak, h('span', 'number', r.id === 'uren' ? duur(Math.round(r.waarde * 60)) : r.id === 'ritme' ? show(r.waarde, 'd0') : r.waarde + '%'));
  }, 'Nog te weinig data.'));
  dash.draw('wakker', (el) => { const v = first('slaapkwaliteit', 'id', 'wakker')?.waarde; el.textContent = v == null ? '—' : duur(v); });
  dash.draw('laagste', (el) => { const r = first('slaapkwaliteit', 'id', 'hartslag'); el.textContent = r?.waarde ? `Laagste hartslag ${show(r.waarde, 'd0')}${r.tijd ? ' om ' + r.tijd : ''}` : ''; });
  dash.draw('fasebalk', (el) => {
    const r = rows('laatsteNacht')[0], min = (t) => { const [a, b] = t.split(':').map(Number); return a * 60 + b; }, w = first('slaapkwaliteit', 'id', 'wakker')?.waarde;
    el.replaceChildren(...(r?.rem ? [['--awake', w || 0], ['--rem', min(r.rem)], ['--light', min(r.licht)], ['--deep', min(r.diep)]].filter((q) => q[1]).map(([c, v]) => { const q = h('span'); q.style.cssText = `--color: var(${c}); flex: ${v}`; return q; }) : []));
  });
  // Zonder bedtijden geen streepjes, maar wat je eraan kunt doen
  dash.draw('bedhulp', (el) => {
    const d = dash.data('slaaptijden'), n = d.data?.length || 0, mist = el.closest('#vanavond') ? !rows('vanavond')[0]?.bed : n < 3;
    el.textContent = d.status !== 'ok' || !mist ? '' : (n ? 'Nog te weinig nachten bekend.' : 'Je bedtijden ontbreken nog.') + ' Kies je slaapbestand';
  });
})();
