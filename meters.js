(() => {
  // Zonder bedtijden geen streepjes, maar wat je eraan kunt doen
  dash.draw('bedhulp', (el) => {
    const d = dash.data('slaaptijden'), n = d.data?.length || 0, mist = el.closest('#vanavond') ? !rows('vanavond')[0]?.bed : n < 3;
    el.textContent = d.status !== 'ok' || !mist ? '' : (n ? 'Nog te weinig nachten bekend.' : 'Je bedtijden ontbreken nog.') + ' Kies je slaapbestand';
  });
})();
(() => {
  // Tegenover de norm: tik op een rij voor je laatste maand, de grens en één stap. De stap komt uit dezelfde lijst als "Zo vertraag je het".
  const STAP = {HR_REST: 'rust', VO2MAX: 'vo2max', DAILY_STEPS: 'stappen', SLEEP_DURATION: 'slaap', REGELMAAT: 'ritme', ZONE13: 'zone13', ZONE45: 'zone45', KRACHT: 'kracht'};
  const GRENS = {get HR_REST() { const r = persoon.rustverschil(); return `WHOOP noemt ${persoon.rustnorm(persoon.geslacht())}, gemiddeld in je slaap. Je horloge meet je laagste halfuur, dat ligt ${r.eigen ? 'bij jou' : 'ongeveer'} ${r.v} lager. Elke slag lager telt mee.`; }, get VO2MAX() { const v = first('bijdragen', 'metric', 'VO2MAX')?.laatst; return (v == null ? '' : `Je laatste meting is ${getal.format(v)}. `) + 'De leeftijd rekent met je gemiddelde van een half jaar. Elk punt hoger telt mee.'; }, DAILY_STEPS: 'Boven je norm telt elke stap nog half zo zwaar mee, tot 12.000 per dag.', SLEEP_DURATION: 'Tussen 7 en 8 uur gaat er nog een klein beetje af.', REGELMAAT: 'Elk punt telt zwaar mee. Dit vergelijkt je nacht met de vier nachten ervoor, zoals bij WHOOP.', ZONE13: 'Meer telt steeds verder mee, tot 10 uur per week.', ZONE45: 'Telt maar licht mee, tot 2 uur per week.', KRACHT: 'Meer dan 2 uur per week telt niet extra mee. De app telt je krachttraining uit OpenAthlete en uit Cadence.', get VETVRIJ() { return persoon.leeftijd() < 40 ? 'Boven je norm telt het niet extra mee.' : 'WHOOP geeft alleen een norm voor jonge volwassenen. Daarom telt dit bij jou niet mee.'; }};
  const getal = new Intl.NumberFormat('nl-NL', {maximumFractionDigits: 1}), open = new Set();
  dash.draw('versnellers', (el) => list(el, 'versnellers', rows('versnellers').slice(0, 3), (r) => line2(r.actie, r.hoe, F.s1.format(r.winst), 'x'), persoon.leeftijd() < 18 ? waaromLeeg() : 'Alle metingen zitten op hun best.'));
  const stap = (b) => {
    const r = first('versnellers', 'id', STAP[b.metric]); return r ? line2(r.actie, r.hoe, F.s1.format(r.winst), 'x tempo') : null;
  };
  const uitklap = (r) => {
    if (r.halfjaar == null) return [h('p', 'muted', {KRACHT: 'Er is nog geen vier weken krachttraining bekend. Zolang dat zo is, telt dit niet mee. Bij WHOOP telt geen krachttraining als nul, en dat maakt je ongeveer 1,6 jaar ouder.', VETVRIJ: 'Er staat geen vetpercentage in OpenAthlete. Daarom telt dit niet mee, net als bij WHOOP.'}[r.metric] || 'Nog te weinig gegevens.')];
    const b = first('bijdragen', 'metric', r.metric), eenheid = NORM[r.metric][0].split(' ')[0];
    if (!b || b.maand == null || dash.data('versnellers').status !== 'ok') return [h('p', 'muted', 'Nog te weinig data over je laatste maand.')];
    const doe = stap(b), slechter = !!doe && b.effect > 0, cijfer = (naam, v, let_op) => { const el = h('div', let_op ? 'let-op' : '', h('span', 'muted', naam), number(getal.format(v >= 100 ? Math.round(v) : v), eenheid)); if (let_op) el.append(h('span', 'muted', 'Slechter dan je half jaar')); return el; };
    return [h('div', 'normcijfers', cijfer('Laatste maand', b.maand, slechter), cijfer('Half jaar', b.halfjaar)), doe || h('div', 'row goed', h('span', '', 'Goed bezig', h('span', 'muted', 'Houd dit zo vast.'))), h('p', 'muted', GRENS[r.metric])];
  };
  dash.draw('normen', (el) => {
    const st = dash.data('leeftijdseffect').status; if (st === 'loading') return;
    if (!rows('leeftijdseffect').length) { el.replaceChildren(h('section', 'card', h('p', 'muted', st === 'error' ? 'Dit kon niet laden.' : waaromLeeg()))); return; }
    el.replaceChildren(...schaalgroepen((r) => {
      const n = r.norm == null ? h('p', 'muted', GRENS[r.metric]) : h('p', 'muted', 'Jouw norm is ' + [F[Number.isInteger(r.norm) ? 'd0' : 'd1'].format(r.norm), NORM[r.metric][0]].filter(Boolean).join(' ').replace(' %', '%') + '. ' + GRENS[r.metric]);
      const inhoud = uitklap(r).filter((q) => q.textContent !== GRENS[r.metric]), d = h('details', 'norm', schaalrij(r), h('div', 'normuit', ...inhoud, n)); d.open = open.has(r.metric);
      d.addEventListener('toggle', () => (d.open ? open.add(r.metric) : open.delete(r.metric))); return d;
    }));
  });
})();
// Verdeling van de dag over de stresszones van Garmin, naast je normale dag
(() => {
  const ZONES = [['rust', 'Rust', 'var(--sleep)', 'STRESS_REST_DURATION'], ['laag', 'Laag', 'var(--action)', 'STRESS_LOW_DURATION'], ['midden', 'Gemiddeld', 'var(--recovery-mid)', 'STRESS_MEDIUM_DURATION'], ['hoog', 'Hoog', 'var(--oranje)', 'STRESS_HIGH_DURATION']], MIN = 7;
  LIVE.push('stresszones'); // ook ophalen met de verversknop en omlaag trekken
  dash.loader('stresszones', {
    description: 'Minuten per stresszone per dag.',
    fn: ({answer}) => {
      if (!answer || !Array.isArray(answer.series)) throw new Error('OpenAthlete gaf geen stress terug.');
      const dagen = new Map();
      for (const r of answer.series) { const z = ZONES.find((q) => q[3] === r.type); if (z) for (const v of r.values) { if (!dagen.has(v.date)) dagen.set(v.date, {date: v.date, rust: 0, laag: 0, midden: 0, hoog: 0}); dagen.get(v.date)[z[0]] = v.value; } }
      return {rows: [...dagen.values()].filter((r) => ZONES.some(([k]) => r[k] > 0)).sort((a, b) => (a.date < b.date ? -1 : 1))};
    },
  });
  dash.calc('stressdag', {
    title: 'Stresszones van de dag',
    description: 'Minuten per zone op de dag van de meter. Normaal is het gemiddelde aandeel van hoogstens 28 dagen ervoor, vanaf 7 dagen.',
    inputs: ['stresszones', 'gezondheid'],
    fn: (stresszones, gezondheid) => {
      const datum = gezondheid.find((r) => r.metric === 'STRESS_AVERAGE')?.date, r = stresszones.find((q) => q.date === datum); if (!r) return [];
      const som = (q) => ZONES.reduce((t, [k]) => t + q[k], 0), deel = (q, k) => (100 * q[k]) / som(q);
      const voor = stresszones.filter((q) => q.date < datum && Date.parse(datum) - Date.parse(q.date) <= 28 * 864e5);
      return [{date: datum, dagen: voor.length, zones: ZONES.map(([k, naam, kleur]) => ({naam, kleur, min: Math.round(r[k]), deel: deel(r, k), normaal: voor.length >= MIN ? voor.reduce((t, q) => t + deel(q, k), 0) / voor.length : null}))}];
    },
  });
  const duur = (m) => Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0');
  const zeg = (m) => { const u = Math.floor(m / 60), r = m % 60; return [u ? u + ' uur' : '', r ? r + (r === 1 ? ' minuut' : ' minuten') : ''].filter(Boolean).join(' en '); };
  const balk = (zones, k, cls) => { const el = h('div', 'phases ' + cls, ...zones.filter((z) => z[k] > 0).map((z) => { const q = h('span'); q.style.cssText = `--color: ${z.kleur}; flex: ${z[k]}`; return q; })); el.setAttribute('role', 'img'); el.setAttribute('aria-label', (cls ? 'Normale dag: ' : 'Deze dag: ') + zones.map((z) => z.naam + ' ' + Math.round(z[k]) + '%').join(', ')); return el; };
  dash.draw('stressdag', (el) => {
    const st = dash.data('stressdag').status, r = rows('stressdag')[0];
    if (st === 'loading') return;
    if (!r) { el.replaceChildren(h('p', 'muted', st === 'error' ? 'De verdeling kon niet laden.' : 'Van deze dag is geen verdeling bekend.')); return; }
    const vandaag = r.date === dash.params().end, meest = r.zones.reduce((a, b) => (b.min > a.min ? b : a)), zin = {Rust: 'rust', Laag: 'lage stress', Gemiddeld: 'gemiddelde stress', Hoog: 'hoge stress'}[meest.naam], hoog = r.zones[3].min, vast = r.zones[0].normaal != null;
    const legenda = h('div', 'legend', ...r.zones.map((z) => { const m = h('span', 'muted', z.naam); m.style.setProperty('--color', z.kleur); return h('span', '', h('span', 'number', duur(z.min)), m); }));
    el.replaceChildren(
      h('p', 'stresszin', `Je zat ${vandaag ? 'tot nu toe ' : ''}het langst in ${zin}.` + (hoog ? ` Hoge stress duurde samen ${zeg(hoog)}.` : ' Je had geen hoge stress.')),
      h('div', 'stresskop', h('span', 'label', vandaag ? 'Vandaag tot nu toe' : when(r.date, {weekday: 'short', day: 'numeric', month: 'short'})), vast ? h('span', 'muted', 'Onder: je normale dag') : ''),
      balk(r.zones, 'deel', ''), vast ? balk(r.zones, 'normaal', 'normaal') : '', legenda,
      h('p', 'muted', vast ? 'Normaal is je gemiddelde van de vorige ' + r.dagen + ' dagen.' : `Je normale dag komt hieronder na ${MIN} eerdere dagen. Nu ${r.dagen === 1 ? 'is het er 1' : 'zijn het er ' + r.dagen}.`));
  });
})();
