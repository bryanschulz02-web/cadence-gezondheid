(() => {
  // Zonder bedtijden geen streepjes, maar wat je eraan kunt doen
  dash.draw('bedhulp', (el) => {
    const d = dash.data('slaaptijden'), n = d.data?.length || 0, mist = el.closest('#vanavond') ? !rows('vanavond')[0]?.bed : n < 3;
    el.textContent = d.status !== 'ok' || !mist ? '' : (n ? 'Nog te weinig nachten bekend.' : 'Je bedtijden ontbreken nog.') + ' Kies je slaapbestand';
  });
})();
(() => {
  // Tegenover de norm: tik op een rij voor je laatste maand, de grens en één stap. De stap komt uit dezelfde lijst als "Zo vertraag je het".
  const STAP = {HR_REST: 'rust', VO2MAX: 'vo2max', DAILY_STEPS: 'stappen', SLEEP_DURATION: 'slaap', TRAINING: 'training'};
  const GRENS = {HR_REST: 'Elke slag lager telt mee.', VO2MAX: 'Elk punt hoger telt mee.', DAILY_STEPS: 'Meer dan 8.000 per dag telt niet extra mee.', SLEEP_DURATION: 'Meer dan 7 uur telt niet extra mee.', TRAINING: 'Meer dan 150 minuten per week telt niet extra mee.', REGELMAAT: 'Hoger dan 75 telt niet extra mee.'};
  const getal = new Intl.NumberFormat('nl-NL', {maximumFractionDigits: 1}), open = new Set();
  dash.draw('versnellers', (el) => list(el, 'versnellers', rows('versnellers').slice(0, 3), (r) => line2(r.actie, r.hoe, F.s1.format(r.winst), 'x'), 'Alle metingen zitten op hun best.'));
  const stap = (b) => {
    if (b.metric === 'REGELMAAT') return b.maand < 75 ? h('div', 'row', h('span', '', 'Vaste slaaptijden', h('span', 'muted', 'Ga elke dag rond dezelfde tijd naar bed en sta rond dezelfde tijd op, ook in het weekend.'))) : null;
    const r = first('versnellers', 'id', STAP[b.metric]); return r ? line2(r.actie, r.hoe, F.s1.format(r.winst), 'x tempo') : null;
  };
  const uitklap = (r) => {
    const b = first('bijdragen', 'metric', r.metric), eenheid = NORM[r.metric][0].split(' ')[0];
    if (!b || b.maand == null || dash.data('versnellers').status !== 'ok') return [h('p', 'muted', 'Nog te weinig data over je laatste maand.')];
    const doe = stap(b), slechter = !!doe && b.effect > 0, cijfer = (naam, v, let_op) => { const el = h('div', let_op ? 'let-op' : '', h('span', 'muted', naam), number(getal.format(v >= 100 ? Math.round(v) : v), eenheid)); if (let_op) el.append(h('span', 'muted', 'Slechter dan je half jaar')); return el; };
    return [h('div', 'normcijfers', cijfer('Laatste maand', b.maand, slechter), cijfer('Half jaar', b.halfjaar)), doe || h('div', 'row goed', h('span', '', 'Goed bezig', h('span', 'muted', 'Houd dit zo vast.'))), h('p', 'muted', GRENS[r.metric])];
  };
  dash.draw('normen', (el) => list(el, 'leeftijdseffect', rows('leeftijdseffect'), (r) => {
    const kop = h('summary', 'row'), rij = line2(r.naam, [show(r.halfjaar, NORM[r.metric][1]), NORM[r.metric][0]].filter(Boolean).join(' ') + ', norm ' + F[Number.isInteger(r.norm) ? 'd0' : 'd1'].format(r.norm), show(r.jaren, 's1'), 'jaar');
    kop.append(...rij.childNodes, icon('rechts'));
    const d = h('details', 'norm', kop, h('div', 'normuit', ...uitklap(r))); d.open = open.has(r.metric);
    d.addEventListener('toggle', () => (d.open ? open.add(r.metric) : open.delete(r.metric))); return d;
  }, 'Nog te weinig data.'));
})();
