// Toerentellers: alleen voor metingen met duidelijke zones. De gekleurde boog toont welke waarden goed zijn.
(() => {
  const BLAUW = 'var(--sleep)', GROEN = 'var(--action)', GEEL = 'var(--recovery-mid)', ROOD = 'var(--recovery-low)', HALF = 115;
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
    stress: () => { const v = one('gezondheid', 'metric', 'STRESS_AVERAGE')?.latest; return v == null ? null : {v, min: 0, max: 100, tekst: show(v, 'd0'), einden: ['0', '100'], sub: 'Daggemiddelde', zones: [[25, BLAUW, 'Rust'], [50, GROEN, 'Laag'], [75, GEEL, 'Gemiddeld'], [Infinity, ROOD, 'Hoog']]}; },
    // Grenzen van OpenAthlete: -20 tot +25 is in balans
    vorm: () => { const v = rows('vorm')[0]?.form; return v == null ? null : {v, min: -50, max: 50, tekst: show(v, 's1'), einden: ['-50', '+50'], sub: 'Goed is -20 tot +25', zones: [[-20, GEEL, 'Zwaar belast'], [25, GROEN, 'In balans'], [Infinity, BLAUW, 'Licht belast']]}; },
    hrv: eigen('HRV_LAST_NIGHT_AVG', GEEL, BLAUW), rust: eigen('HR_REST', BLAUW, GEEL),
  };
  const zone = (m) => m.zones.find((z) => m.v <= z[0]);
  const punt = (a, r) => { const t = (a * Math.PI) / 180; return [(100 + r * Math.sin(t)).toFixed(2), (100 - r * Math.cos(t)).toFixed(2)]; };
  const boog = (a, b, r) => `M${punt(a, r)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${punt(b, r)}`;
  dash.draw('meter', (el) => {
    const naam = el.dataset.meter, bron = el.dataset.source, st = dash.data(bron).status;
    if (st === 'loading') return;
    const m = st === 'ok' ? METERS[naam]() : null;
    if (!m) { el.replaceChildren(h('p', 'muted', st === 'error' ? 'Dit kon niet laden.' : 'Nog te weinig metingen.')); return; }
    const hoek = (v) => -HALF + (2 * HALF * (Math.max(m.min, Math.min(m.max, v)) - m.min)) / (m.max - m.min), z = zone(m);
    const svg = s('svg', {viewBox: '0 0 200 172', role: 'img', 'aria-label': `${el.dataset.naam}: ${m.tekst} ${m.eenheid || ''}, ${z[2]}. ${m.sub}`});
    let van = m.min;
    m.zones.forEach(([tot, kleur], i) => {
      const eind = Math.min(tot, m.max), a = hoek(van) + (i ? 1.6 : 0), b = hoek(eind) - (i < m.zones.length - 1 ? 1.6 : 0); van = eind;
      if (b <= a) return;
      svg.append(s('path', {class: 'rand', d: boog(a, b, 88), style: `stroke: ${kleur}`}), s('path', {class: 'gloed', d: boog(a, b, 80), style: `stroke: ${kleur}`}));
    });
    const p = hoek(m.v);
    svg.append(s('path', {class: 'wijzer', d: `M${punt(p, 72)}L${punt(p, 92)}`}));
    if (m.einden) svg.append(s('text', {class: 'eind', x: 34, y: 158, 'text-anchor': 'middle'}, m.einden[0]), s('text', {class: 'eind', x: 166, y: 158, 'text-anchor': 'middle'}, m.einden[1]));
    const stand = h('span', 'label', z[2]); stand.style.color = z[1];
    el.replaceChildren(svg, h('div', 'midden', h('span', 'number', m.tekst, m.eenheid ? h('small', '', ' ' + m.eenheid) : ''), stand, h('span', 'muted', m.einden ? m.sub : '')), ...(m.einden ? [] : [h('p', 'muted', m.sub)]));
  });
  // Tegel op Home: het cijfer in het vakje en de zone ernaast
  dash.draw('stresstand', (el) => { const m = dash.data('gezondheid').status === 'ok' && METERS.stress(); el.textContent = m ? zone(m)[2] : '—'; el.style.color = m ? zone(m)[1] : ''; });
})();
