// Wie gebruikt de app, en welke normen horen daarbij. Alle getallen die van leeftijd of geslacht afhangen staan hier, met hun bron.
(() => {
  // WHOOP, The WHOOP Healthspan Feature (2025), figuur 4: norm voor VO2max op 20, 25, 30 ... 100 jaar
  const VO2 = {vrouw: [40, 40, 38, 36, 34, 32, 30, 29, 27, 26, 25, 23, 22, 21, 20, 19, 18], man: [46, 46, 44, 42, 40, 37, 36, 34, 32, 30, 29, 27, 26, 25, 23, 22, 21]};
  const RUST = {man: 60, vrouw: 64}; // zelfde document, bladzijde 27
  // Rusthartslag, VO2max, stappen en training hangen samen. WHOOP corrigeert daarvoor (bladzijde 15), maar geeft de getallen niet.
  // 0,6 is onze eigen ijking: daarmee komt de formule het dichtst bij de vier voorbeeldpersonen met uitkomst in tabel 2 (gemiddeld 0,8 jaar ernaast, zonder correctie 3,0).
  const OVERLAP = {HR_REST: 0.6, VO2MAX: 0.6, DAILY_STEPS: 0.6, TRAINING: 0.6};
  const VERSCHIL = 6; // slagen tussen het laagste halfuur en het gemiddelde in je slaap, tot er genoeg eigen nachten zijn
  dash.loader('atleet', {
    description: 'Geslacht, tijdzone, hartslagzones en hartslaggrenzen uit OpenAthlete.',
    fn: ({answer}) => {
      if (!answer || typeof answer !== 'object') throw new Error('OpenAthlete gaf geen profiel terug.');
      const m = (t) => (answer.metrics || []).find((q) => q.type === t)?.value ?? null;
      return {rows: [{gender: answer.athlete?.gender ?? null, hrMax: m('HR_MAX'), hrRust: m('HR_REST'), vet: m('BODY_FAT'), zones: (answer.zones || []).filter((z) => z.type === 'HEARTRATE' && z.ranges?.length).sort((a, b) => a.index - b.index).slice(0, 5).map((z) => ({naam: z.name, min: z.ranges[0].min, max: z.ranges[0].max}))}]};
    },
  });
  const lijst = (id) => { const d = dash.data(id); return d.status === 'ok' && Array.isArray(d.data) ? d.data : []; };
  const atleet = () => lijst('atleet')[0] || null, UIT = {MALE: 'man', FEMALE: 'vrouw'};
  const persoon = {
    atleet,
    uitOpenAthlete: () => UIT[atleet()?.gender] || null,
    // Eigen keuze gaat voor. Niets bekend: null, nooit stil de normen voor mannen
    geslacht: () => { const g = dash.profiel().geslacht; return g === 'man' || g === 'vrouw' ? g : persoon.uitOpenAthlete(); },
    leeftijd: (dag = dash.params().end) => { const p = dash.profiel(); if (!p.jaar || !dag) return null; const [y, m] = dag.split('-').map(Number); return y - p.jaar - (m < p.maand ? 1 : 0); },
    // Met de maanden erbij, zodat je lichaamsleeftijd op je verjaardag niet een heel jaar springt
    precies: (dag = dash.params().end) => { const j = persoon.leeftijd(dag); return j == null ? null : j + ((Number(dag.slice(5, 7)) - dash.profiel().maand + 12) % 12) / 12; },
    vo2norm(jaren, g) { const l = VO2[g]; if (!l || jaren == null) return null; const x = Math.max(0, Math.min(16, (jaren - 20) / 5)), i = Math.min(15, Math.floor(x)); return Math.round(10 * (l[i] + (l[i + 1] - l[i]) * (x - i))) / 10; },
    rustnorm: (g) => RUST[g] ?? null,
    // Stappen, belasting en calorieën van vandaag lopen nog op. Die dag telt pas mee in een gemiddelde als hij voorbij is
    loopt: (dag, metric) => ['DAILY_STEPS', 'INSPANNING', 'DAILY_CALORIES'].includes(metric) && dag === dash.params().end,
    weging: (metric) => OVERLAP[metric] ?? 1,
    // WHOOP meet de rusthartslag gemiddeld in je slaap, een horloge zoals Garmin geeft je laagste halfuur. Mediaan van het verschil, vanaf 14 nachten met allebei
    rustverschil() {
      const d = lijst('halfjaar').filter((r) => r.hrAvg > 0 && r.HR_REST > 0).map((r) => r.hrAvg - r.HR_REST).sort((a, b) => a - b), n = d.length;
      return n < 14 ? {v: VERSCHIL, eigen: false} : {v: Math.round(Math.max(0, Math.min(12, (d[(n - 1) >> 1] + d[n >> 1]) / 2))), eigen: true};
    },
    rustgrens: (g) => (RUST[g] == null ? null : RUST[g] - persoon.rustverschil().v),
    // WHOOP: 8.000 voor jongere en 5.600 voor oudere volwassenen. De grens van 60 jaar komt uit Paluch e.a. 2022 (Lancet Public Health)
    stapDoel: (j = persoon.leeftijd()) => (j != null && j >= 60 ? 5600 : 8000),
    // National Sleep Foundation: 14 tot 17 jaar 8 tot 10 uur, 18 tot 64 jaar 7 tot 9, vanaf 65 jaar 7 tot 8
    slaapMin: (j = persoon.leeftijd()) => (j != null && j < 18 ? 8 : 7), slaapBasis: (j = persoon.leeftijd()) => (j != null && j < 18 ? 9 : 7.5),
    // WHO 2020: volwassenen en 65-plussers minstens 150 minuten per week, tot 18 jaar gemiddeld 60 minuten per dag
    trainDoel: (j = persoon.leeftijd()) => (j != null && j < 18 ? 420 : 150), trainMax: (j = persoon.leeftijd()) => (j != null && j < 18 ? 840 : 300),
    // Gellish e.a. 2007, niet-lineair, zoals WHOOP. Een hogere hartslag telt pas als twee trainingen hem bevestigen (binnen 3 slagen)
    schatting(j = persoon.leeftijd()) {
      if (j == null) return null; const g = Math.round(192 - 0.007 * j * j), uniek = []; // twee opnames van dezelfde training bevestigen elkaar niet
      (lijst('trainingen').length ? lijst('trainingen') : lijst('activiteiten')).filter((r) => r.maxHeartRate > g && r.maxHeartRate <= 220).sort((a, b) => b.maxHeartRate - a.maxHeartRate).forEach((r) => { if (!uniek.some((q) => Math.abs(Date.parse(q.start) - Date.parse(r.start)) <= 6e5)) uniek.push(r); });
      const top = uniek.map((r) => r.maxHeartRate), i = top.findIndex((v, k) => k < top.length - 1 && v - top[k + 1] <= 3);
      return i < 0 ? {v: g, gemeten: false} : {v: top[i], gemeten: true};
    },
    maxHart() {
      const eigen = dash.profiel().maxHartslag; if (eigen) return {v: eigen, bron: 'je eigen instelling'};
      const oa = lijst('metingen').map((r) => r.HR_MAX).filter((v) => v != null).pop() ?? atleet()?.hrMax, s = persoon.schatting();
      // Haalde je in het laatste half jaar in twee trainingen meer dan OpenAthlete weet, dan is dat maximum te laag
      if (oa) return s?.gemeten && s.v > oa ? {v: s.v, bron: 'je hoogste gemeten hartslag'} : {v: oa, bron: 'OpenAthlete'};
      return s && {v: s.v, bron: s.gemeten ? 'schatting, bijgesteld met je trainingen' : 'schatting op je leeftijd', schatting: true};
    },
    // Zones van WHOOP: 40, 60, 70, 80 en 90% van je hartslagreserve, met dezelfde grenzen als de trainingsminuten.
    // De standaardzones van OpenAthlete gaan niet uit van je rusthartslag en vallen daardoor te laag uit; alleen gebruiken als er verder niets is
    zones() {
      const r = lijst('halfjaar').map((q) => q.HR_REST).filter((v) => v != null), max = persoon.maxHart(), oa = atleet()?.zones; if (!r.length || !max) return oa?.length ? {bron: 'Zones uit OpenAthlete', l: oa} : null;
      const rust = Math.round(r.reduce((a, v) => a + v, 0) / r.length), op = [0.4, 0.6, 0.7, 0.8, 0.9].map((d) => Math.ceil(rust + d * (max.v - rust)));
      return {bron: `${max.schatting ? 'Geschat maximum' : 'Maximum'} ${max.v} bpm`, l: op.map((min, i) => ({naam: 'Zone ' + (i + 1), min: i ? min : 0, max: i < 4 ? op[i + 1] - 1 : max.v}))};
    },
    // Zonder maximale hartslag of rusthartslag kan OpenAthlete een training niet meetellen
    mistHartslag: () => { const a = atleet(); return !!a && (a.hrMax == null || a.hrRust == null); },
    // OpenAthlete rekent met de formule voor mannen, behalve bij FEMALE
    andereFormule: () => { const a = atleet(), g = persoon.geslacht(); return !!a && !!g && (a.gender === 'FEMALE' ? 'vrouw' : 'man') !== g; },
  };
  window.persoon = persoon;
})();
