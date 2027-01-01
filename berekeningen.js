// Laders en berekeningen. De schermen staan in dashboard.js.
dash.loader('metingen', {
  description: 'Zet de reeksen van OpenAthlete om naar één rij per dag.',
  fn: ({answer}) => {
    if (!answer || !Array.isArray(answer.series)) throw new Error('OpenAthlete gaf geen meetreeksen terug.');
    const types = answer.series.map((s) => s.type);
    const days = new Map();
    for (const s of answer.series) for (const v of s.values) {
      if (!days.has(v.date)) days.set(v.date, Object.fromEntries([['date', v.date], ...types.map((t) => [t, null])]));
      days.get(v.date)[s.type] = v.value;
    }
    return {columns: ['date', ...types], rows: [...days.values()].sort((a, b) => (a.date < b.date ? -1 : 1))};
  },
});
dash.loader('belasting', {
  description: 'Neemt de dagwaarden uit het antwoord.',
  fn: ({answer}) => {
    if (!answer || !Array.isArray(answer.days)) throw new Error('OpenAthlete gaf geen dagwaarden terug.');
    return {columns: ['date', 'load', 'fitness', 'fatigue', 'form'], rows: answer.days};
  },
});
dash.loader('activiteiten', {
  description: 'Neemt de lijst met activiteiten uit het antwoord.',
  fn: ({answer}) => {
    if (!answer || !Array.isArray(answer.activities)) throw new Error('OpenAthlete gaf geen activiteiten terug.');
    const cols = ['eventId', 'date', 'start', 'name', 'sport', 'movingMinutes', 'distanceKm', 'avgHeartRate', 'load', 'maxHeartRate', 'avgPace', 'avgSpeedKmh', 'avgPower', 'rpe', 'elevationGainM'];
    return {columns: cols, truncated: !!answer.truncated, rows: answer.activities.map((a) => Object.fromEntries(cols.map((c) => [c, a[c] ?? null])))};
  },
});
dash.calc('gezondheid', {
  title: 'Laatste meting en trend',
  description: 'Per meting: laatste waarde, gemiddelde van 7 dagen en verschil met de 28 dagen ervoor (minstens 3 en 7 metingen).',
  inputs: ['metingenTot'],
  fn: (metingen) => ['SLEEP_DURATION', 'SLEEP_SCORE', 'HRV_LAST_NIGHT_AVG', 'HR_REST', 'DAILY_STEPS', 'STRESS_AVERAGE'].map((metric) => {
    const rows = metingen.filter((r) => r[metric] != null);
    const last = rows[rows.length - 1];
    if (!last) return {metric, latest: null, date: null, avg7: null, delta: null};
    const ago = (r) => (Date.parse(last.date) - Date.parse(r.date)) / 864e5;
    const mean = (l) => l.reduce((t, r) => t + r[metric], 0) / l.length;
    const week = rows.filter((r) => ago(r) < 7 && !persoon.loopt(r.date, metric));
    const before = rows.filter((r) => ago(r) >= 7 && ago(r) < 35);
    const round = (n) => Math.round(n * 10) / 10;
    const avg7 = week.length >= 3 ? round(mean(week)) : null;
    return {metric, latest: last[metric], date: last.date, avg7, delta: avg7 != null && before.length >= 7 ? round(mean(week) - mean(before)) : null};
  }),
});
dash.calc('vorm', {
  title: 'Fitheid, vorm en weekbelasting',
  description: 'De laatste dag, vergeleken met 28 dagen eerder, en de belasting van de laatste twee weken.',
  inputs: ['belastingTot', 'weken'],
  fn: (belasting, weken) => {
    const now = belasting[belasting.length - 1];
    const then = belasting[belasting.length - 29];
    if (!now || !then) return [];
    const change = Math.round((now.fitness - then.fitness) * 10) / 10;
    return [{date: now.date, fitness: now.fitness, fatigue: now.fatigue, form: now.form, verschil28: Math.abs(change), richting28: change < 0 ? 'lager' : 'hoger', dezeWeek: weken[weken.length - 1].load, vorigeWeek: weken[weken.length - 2].load}];
  },
});
dash.calc('weken', {
  title: 'Belasting per week',
  description: 'Som van de dagbelasting per week vanaf maandag; een onvolledige eerste week valt weg.',
  inputs: ['belastingTot'],
  fn: (belasting) => {
    const weeks = new Map();
    for (const r of belasting) {
      const d = new Date(r.date + 'T00:00:00Z');
      d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
      const week = d.toISOString().slice(0, 10);
      weeks.set(week, (weeks.get(week) || 0) + r.load);
    }
    return [...weeks].filter(([week]) => week >= belasting[0].date).map(([week, load]) => ({week, load}));
  },
});
dash.loader('halfjaar', {
  description: 'Zet de reeksen van OpenAthlete om naar één rij per dag, met bed- en opstaantijd als die er zijn.',
  fn: ({answer}) => {
    if (!answer || !Array.isArray(answer.series)) throw new Error('OpenAthlete gaf geen meetreeksen terug.');
    const cols = [...answer.series.map((s) => s.type), 'bedtime', 'wakeTime', 'hrMin', 'hrMinTime', 'hrAvg', 'hrFirstHourAvg'];
    const days = new Map();
    const put = (date, key, value) => {
      if (!days.has(date)) days.set(date, Object.fromEntries([['date', date], ...cols.map((t) => [t, null])]));
      days.get(date)[key] = value;
    };
    for (const s of answer.series) for (const v of s.values) put(v.date, s.type, v.value);
    for (const n of answer.nights || []) { put(n.date, 'bedtime', n.bedtime); put(n.date, 'wakeTime', n.wakeTime); put(n.date, 'hrMin', n.hrMin ?? null); put(n.date, 'hrMinTime', n.hrMinTime ?? null); put(n.date, 'hrAvg', n.hrAvg ?? null); put(n.date, 'hrFirstHourAvg', n.hrFirstHourAvg ?? null); }
    return {columns: ['date', ...cols], rows: [...days.values()].sort((a, b) => (a.date < b.date ? -1 : 1))};
  },
});
dash.loader('trainingen', {
  description: 'Neemt per activiteit de datum, starttijd, minuten en hartslag.',
  fn: ({answer}) => {
    if (!answer || !Array.isArray(answer.activities)) throw new Error('OpenAthlete gaf geen activiteiten terug.');
    const cols = ['eventId', 'date', 'start', 'sport', 'movingMinutes', 'avgHeartRate', 'load', 'rpe', 'maxHeartRate'];
    return {columns: cols, truncated: !!answer.truncated, rows: answer.activities.map((a) => Object.fromEntries(cols.map((c) => [c, a[c] ?? null])))};
  },
});
dash.calc('slaaptijden', {
  title: 'Bed- en opstaantijden',
  description: 'Live uit OpenAthlete als de nacht daar staat, anders uit het Garmin-bestand.',
  inputs: ['halfjaarTot', 'bedtijden'],
  fn: (halfjaar, bedtijden) => {
    const nights = new Map(bedtijden.map((r) => [r.date, {date: r.date, bedtime: r.bedtime, wakeTime: r.wakeTime, bron: 'Garmin-bestand'}]));
    for (const r of halfjaar) if (r.bedtime && r.wakeTime) nights.set(r.date, {date: r.date, bedtime: r.bedtime, wakeTime: r.wakeTime, bron: 'OpenAthlete'});
    const first = halfjaar[0].date, last = halfjaar[halfjaar.length - 1].date, nieuwste = [...nights.keys()].sort().pop();
    if (!nieuwste || Date.parse(last) - Date.parse(nieuwste) > 7 * 864e5) return []; // ouder dan een week is niet actueel
    return [...nights.values()].filter((r) => r.date >= first && r.date <= last).sort((a, b) => (a.date < b.date ? -1 : 1));
  },
});
dash.calc('regelmaatPerDag', {
  title: 'Regelmaat van nacht op nacht',
  description: 'Sleep Regularity Index: het deel van de dag waarin je op twee opeenvolgende dagen op dezelfde tijd sliep of wakker was. 100 is elke dag gelijk. Wakker liggen en dutjes tellen niet mee.',
  inputs: ['slaaptijden'],
  fn: (slaaptijden) => {
    const min = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
    const rows = slaaptijden.map((r) => { const e = min(r.wakeTime); let s = min(r.bedtime); if (s > e) s -= 1440; return {date: r.date, s, e}; });
    const out = [];
    for (let i = 1; i < rows.length; i++) {
      const a = rows[i - 1], b = rows[i];
      if (Date.parse(b.date) - Date.parse(a.date) !== 864e5) continue;
      const both = Math.max(0, Math.min(a.e, b.e) - Math.max(a.s, b.s));
      out.push({date: b.date, sri: Math.round(1000 - (2000 * (a.e - a.s + b.e - b.s - 2 * both)) / 1440) / 10});
    }
    return out;
  },
});
dash.calc('regelmaat', {
  title: 'Regelmaat van slaap',
  description: 'Gemiddelde regelmaat van 30 dagen (minstens 14 paren nachten) en een half jaar (minstens 60).',
  inputs: ['regelmaatPerDag', 'halfjaarTot'],
  fn: (regelmaatPerDag, halfjaar) => {
    const end = Date.parse(halfjaar[halfjaar.length - 1].date);
    const mean = (l) => Math.round((l.reduce((t, r) => t + r.sri, 0) / l.length) * 10) / 10;
    const month = regelmaatPerDag.filter((r) => (end - Date.parse(r.date)) / 864e5 < 30);
    return [{maand: month.length >= 14 ? mean(month) : null, half: regelmaatPerDag.length >= 60 ? mean(regelmaatPerDag) : null}];
  },
});
dash.calc('grenzen', {
  title: 'Hartslaggrenzen',
  description: '40%, 60% en 80% van je hartslagreserve. Rust is je gemiddelde van een half jaar; je maximum komt uit de instellingen, uit OpenAthlete of uit een schatting op leeftijd.',
  inputs: ['halfjaar', 'metingen'],
  fn: (halfjaar, metingen) => {
    const rust = halfjaar.map((r) => r.HR_REST).filter((v) => v != null), max = persoon.maxHart()?.v;
    if (!rust.length || !max) return [];
    const r = Math.round(rust.reduce((t, v) => t + v, 0) / rust.length);
    return [{matig: r + 0.4 * (max - r), zwaar: r + 0.6 * (max - r), top: r + 0.8 * (max - r)}];
  },
});
dash.calc('trainingsminuten', {
  title: 'Trainingsminuten per activiteit',
  description: 'Matig vanaf 40% en zwaar vanaf 60% van je hartslagreserve, per minuut geteld. Is alleen de gemiddelde hartslag bekend, dan telt de hele training op dat gemiddelde. Activiteiten die binnen 10 minuten van elkaar starten tellen één keer.',
  inputs: ['trainingenTot', 'grenzen'],
  fn: (trainingen, grenzen) => {
    if (!grenzen.length) return []; // zonder rusthartslag is niet te zeggen hoe zwaar een training was
    const {matig, zwaar, top} = grenzen[0], kept = [];
    const known = trainingen.filter((r) => r.avgHeartRate != null && r.movingMinutes > 0).sort((a, b) => b.movingMinutes - a.movingMinutes);
    for (const r of known) if (!kept.some((q) => Math.abs(Date.parse(q.start) - Date.parse(r.start)) <= 6e5)) kept.push(r);
    return kept.map((r) => {
      const z = window.zonetijd?.(r.eventId, grenzen[0]), h = r.avgHeartRate, m = r.movingMinutes, [a, b, t] = (z || [h >= matig && h < zwaar ? m : 0, h >= zwaar && h < top ? m : 0, h >= top ? m : 0]).map(Math.round);
      return {eventId: r.eventId, date: r.date, matig: a, zwaar: b + t, rustig: a + b, top: t, geschat: !z};
    }).sort((a, b) => (a.date < b.date ? -1 : 1));
  },
});
dash.calc('trainingstijd', {
  title: 'Trainingstijd per week',
  description: 'Gemiddelde minuten per week over 4 en 26 weken. Zware minuten tellen dubbel, zoals in de beweegrichtlijn, en een week telt voor hoogstens 300 minuten.',
  inputs: ['trainingsminuten', 'halfjaarTot', 'grenzen'],
  fn: (trainingsminuten, halfjaar, grenzen) => {
    const end = Date.parse(halfjaar[halfjaar.length - 1].date), n = Math.min(26, Math.floor((end - Date.parse(halfjaar[0].date)) / 864e5 / 7)), weeks = new Array(n).fill(0); // weken van voor je eerste meting tellen niet mee
    if (!grenzen.length || n < 13) return [{maand: null, half: null}];
    for (const r of trainingsminuten) { const w = Math.floor((end - Date.parse(r.date)) / 864e5 / 7); if (w >= 0 && w < n) weeks[w] += r.matig + 2 * r.zwaar; }
    const mean = (l) => Math.round(l.reduce((t, v) => t + Math.min(v, persoon.trainMax()), 0) / l.length);
    return [{maand: mean(weeks.slice(0, 4)), half: mean(weeks)}];
  },
});
dash.calc('normaal', {
  title: 'Je normale bereik',
  description: 'Gemiddelde van de laatste 7 dagen naast het half jaar ervoor. Normaal is het gemiddelde plus of min één standaardafwijking, met minstens 3 en 30 metingen.',
  inputs: ['halfjaarTot'],
  fn: (halfjaar) => [['HRV_LAST_NIGHT_AVG', 'lager'], ['HR_REST', 'hoger'], ['SLEEP_DURATION', 'lager'], ['SLEEP_SCORE', 'lager'], ['RESPIRATION_RATE_AVG', 'hoger']].map(([metric, slecht]) => {
    const end = Date.parse(halfjaar[halfjaar.length - 1].date);
    const rows = halfjaar.filter((r) => r[metric] != null).map((r) => ({v: r[metric], ago: (end - Date.parse(r.date)) / 864e5}));
    const week = rows.filter((r) => r.ago < 7).map((r) => r.v), base = rows.filter((r) => r.ago >= 7).map((r) => r.v);
    const mean = (l) => l.reduce((t, v) => t + v, 0) / l.length;
    if (week.length < 3 || base.length < 30) return {metric, nu: null, midden: null, laag: null, hoog: null, status: 'nog te weinig data', let_op: null, procent: null};
    const nu = mean(week), midden = mean(base), sd = Math.sqrt(mean(base.map((v) => (v - midden) ** 2)));
    const round = (n) => Math.round(n * 10) / 10;
    const status = nu < midden - sd ? 'lager' : nu > midden + sd ? 'hoger' : 'normaal';
    return {metric, nu: round(nu), midden: round(midden), laag: round(midden - sd), hoog: round(midden + sd), status, let_op: status === slecht ? 1 : 0, procent: Math.round((100 * nu) / midden)};
  }),
});
const inspanning = (load, stappen) => Math.min(21, Math.round((210 * Math.log(1 + ((load || 0) + (1.5 * (stappen || 0)) / 1000) / 8)) / Math.log(51)) / 10);
// Bij krachttraining blijft de hartslag laag. Daarom telt de duur (tot 90 minuten) keer hoe zwaar het voelde (1 tot 10, zonder antwoord 4), als dat hoger uitkomt
const isKracht = (r) => r.sport === 'STRENGTH' || r.sport === 'WEIGHT_TRAINING';
const telLoad = (r) => (isKracht(r) ? Math.max(r.load || 0, window.krachtlast?.(r) ?? 0.24 * Math.min(90, r.movingMinutes || 0) * (r.rpe || 4)) : r.load);
const krachtErbij = (dag) => {
  const d = dash.data('trainingen'), l = [];
  if (d.status === 'ok') for (const r of d.data) if (r.date === dag && isKracht(r) && !l.some((q) => Math.abs(Date.parse(q.start) - Date.parse(r.start)) <= 6e5)) l.push(r);
  return l.reduce((t, r) => t + telLoad(r) - (r.load || 0), window.krachtlos?.(dag) || 0);
};
// Kan OpenAthlete een training van die dag niet meetellen, of zijn er geen stappen en geen trainingen, dan is de dag niet bekend
const belastingVan = (dag, load, stappen) => {
  const heel = window.dagbelasting?.(dag); if (heel != null) return inspanning(Math.max(heel, load || 0) + krachtErbij(dag), 0);
  if (persoon.mistHartslag() && rows('trainingen').some((r) => r.date === dag && r.load == null && r.movingMinutes >= 10 && !isKracht(r))) return null;
  if (stappen == null && !load && !rows('halfjaar').slice(-14).some((r) => r.DAILY_STEPS != null)) return null;
  return inspanning((load || 0) + krachtErbij(dag), stappen);
};
// Bereik en streepje horen bij je herstel: groen 14 tot 17, geel 10 tot 13, daaronder 6 tot 9 (eigen keuze)
// Is je HRV al langer laag en je rusthartslag hoog (langLaag), dan één trede lager
const bereikVoor = (herstel, langLaag) => (herstel == null ? null : [[6, 9], [10, 13], [14, 17]][Math.max(0, (herstel >= 67 ? 2 : herstel >= 34 ? 1 : 0) - (langLaag ? 1 : 0))]);
// Herstel van één nacht, 1 tot 99: HRV 65%, rusthartslag 20% en slaap 15%, tegenover je eigen 30 dagen ervoor (minstens 14 nachten)
const herstelVan = (dagen, i) => {
  const r = dagen[i], t = r && Date.parse(r.date); if (!r || r.HRV_LAST_NIGHT_AVG == null || r.HR_REST == null) return null;
  const voor = []; for (let k = i - 1; k >= 0 && (t - Date.parse(dagen[k].date)) / 864e5 <= 30; k--) voor.push(dagen[k]);
  const stand = (l) => { const g = l.reduce((a, v) => a + v, 0) / l.length; return [g, Math.sqrt(l.reduce((a, v) => a + (v - g) ** 2, 0) / l.length)]; }, klem = (v, a, b) => Math.max(a, Math.min(b, v));
  const h = voor.map((q) => q.HRV_LAST_NIGHT_AVG).filter((v) => v > 0).map(Math.log), p = voor.map((q) => q.HR_REST).filter((v) => v != null); if (h.length < 14 || p.length < 14) return null;
  const [hg, hs] = stand(h), [pg, ps] = stand(p), z = 0.65 * klem((Math.log(r.HRV_LAST_NIGHT_AVG) - hg) / Math.max(0.08, hs), -2.5, 2.5) + 0.2 * klem((pg - r.HR_REST) / Math.max(1.5, ps), -2.5, 2.5) + 0.15 * klem((r.SLEEP_DURATION ?? persoon.slaapBasis()) - persoon.slaapBasis(), -2, 1);
  return Math.round(klem(100 / (1 + Math.exp(-1.7 * (0.95 * z + 0.2))), 1, 99));
};
dash.calc('ringen', {
  title: 'Drie ringen',
  description: 'Laatste slaapscore, herstel van de laatste nacht, en de belasting van de dag van 0 tot 21.',
  inputs: ['halfjaarTot', 'normaal', 'belastingTot'],
  fn: (halfjaar, normaal, belasting) => {
    const sleep = halfjaar.filter((r) => r.SLEEP_SCORE != null).pop();
    const hrv = normaal.find((r) => r.metric === 'HRV_LAST_NIGHT_AVG');
    const vandaag = halfjaar[halfjaar.length - 1], herstelNu = herstelVan(halfjaar, halfjaar.length - 1), rust = normaal.find((r) => r.metric === 'HR_REST'), langLaag = !!(hrv?.let_op && rust?.let_op), day = belasting.length && belasting[0].date <= vandaag.date ? belasting.find((r) => r.date === vandaag.date) || {load: 0} : null;
    return [
      {ring: 'slaap', waarde: sleep ? sleep.SLEEP_SCORE : null},
      {ring: 'herstel', waarde: herstelNu},
      {ring: 'belasting', waarde: day ? belastingVan(vandaag.date, day.load, vandaag.DAILY_STEPS) : null, bereik: bereikVoor(herstelNu, langLaag), begrensd: langLaag && herstelNu >= 34},
    ];
  },
});
dash.calc('bijdragen', {
  title: 'Bijdrage per meting aan het tempo',
  description: 'Leeftijdseffect = 10 × ln(risico), zoals in het onderzoeksdocument van WHOOP. Risico per meting: rusthartslag 1,09 per 10 slagen; VO2max 0,87 per 3,5 punten; stappen 0,88 per 1.000 tot 8.000 per dag; slaap 1,06 per uur onder 7 uur; training 0,77 bij 75 en 0,69 bij 150 minuten per week; regelmaat 1,53 bij 41, 1 bij 60 en 0,90 bij 75. Bijdrage = verschil tussen 30 dagen en een half jaar, gedeeld door 0,5 jaar. Rusthartslag, VO2max, stappen en training overlappen en tellen daarom voor 60%.',
  inputs: ['halfjaarTot', 'trainingstijd', 'regelmaat'],
  fn: (halfjaar, trainingstijd, regelmaat) => {
    const end = Date.parse(halfjaar[halfjaar.length - 1].date);
    const years = {
      HR_REST: (v) => 10 * Math.log(1.09) * (v / 10),
      VO2MAX: (v) => 10 * Math.log(0.87) * (v / 3.5),
      DAILY_STEPS: (v) => 10 * Math.log(0.88) * (Math.min(v, 8000) / 1000),
      SLEEP_DURATION: (v) => 10 * Math.log(1.06) * Math.max(0, 7 - v),
    };
    const names = {HR_REST: 'Rusthartslag', VO2MAX: 'VO2max', DAILY_STEPS: 'Stappen', SLEEP_DURATION: 'Slaap'};
    const mean = (l) => l.reduce((t, r) => t + r.v, 0) / l.length;
    // Rechte lijn in ln(risico) tussen de punten uit het onderzoek; buiten de uiterste punten vlak.
    const curve = (points) => (v) => {
      const x = Math.max(points[0][0], Math.min(points[points.length - 1][0], v));
      const i = Math.max(1, points.findIndex((p) => p[0] >= x)), [a, ha] = points[i - 1], [b, hb] = points[i];
      return 10 * (Math.log(ha) + ((Math.log(hb) - Math.log(ha)) * (x - a)) / (b - a));
    };
    const extra = [['TRAINING', 'Training', trainingstijd[0], curve([[0, 1], [75, 0.77], [150, 0.69]])], ['REGELMAAT', 'Slaapritme', regelmaat[0], curve([[41, 1.53], [60, 1], [75, 0.9]])]]
      .map(([metric, naam, v, f]) => ({metric, naam, halfjaar: v.half, maand: v.maand, effect: v.half == null || v.maand == null ? null : Math.round(((persoon.weging(metric) * (f(v.maand) - f(v.half))) / 0.5) * 100) / 100}));
    return Object.keys(years).map((metric) => {
      const rows = halfjaar.filter((r) => r[metric] != null && !persoon.loopt(r.date, metric)).map((r) => ({v: r[metric], ago: (end - Date.parse(r.date)) / 864e5}));
      const month = rows.filter((r) => r.ago < 30);
      if (metric === 'VO2MAX' ? rows.length < 3 : rows.length < 90 || month.length < 21) return {metric, naam: names[metric], halfjaar: null, maand: null, effect: null};
      // VO2max wordt zelden gemeten: elke waarde telt tot de volgende
      const duur = (dagen) => { let som = 0, n = 0; rows.forEach((r, i) => { const d = Math.min(r.ago + 1, dagen) - Math.min(i < rows.length - 1 ? rows[i + 1].ago + 1 : 0, dagen); som += d * r.v; n += d; }); return som / n; };
      const a = metric === 'VO2MAX' ? duur(Infinity) : mean(rows), b = metric === 'VO2MAX' ? duur(30) : mean(month);
      return {metric, naam: names[metric], halfjaar: Math.round(a * 10) / 10, maand: Math.round(b * 10) / 10, laatst: rows[rows.length - 1].v, effect: Math.round(((persoon.weging(metric) * (years[metric](b) - years[metric](a))) / 0.5) * 100) / 100};
    }).concat(extra);
  },
});
dash.calc('leeftijd', {
  title: 'Je leeftijd',
  description: 'Hele jaren sinds je geboortemaand, met de normen van WHOOP voor jouw leeftijd en geslacht.',
  inputs: ['halfjaarTot'],
  fn: (halfjaar) => { const jaren = persoon.leeftijd(halfjaar[halfjaar.length - 1].date), g = persoon.geslacht(); return [{jaren, precies: persoon.precies(halfjaar[halfjaar.length - 1].date), geslacht: g, vo2norm: persoon.vo2norm(jaren, g), rustnorm: persoon.rustgrens(g), stapnorm: persoon.stapDoel(jaren)}]; },
});
dash.calc('leeftijdseffect', {
  title: 'Jaren per meting tegenover de gezonde norm',
  description: 'Je gemiddelde van een half jaar tegenover de norm voor jouw leeftijd en geslacht: 10 × ln(risico). Rusthartslag, VO2max en slaapritme kunnen jaren aftrekken of toevoegen, vanaf 60 jaar ook stappen. Slaap en training voegen alleen jaren toe als je onder de norm zit. Rusthartslag, VO2max, stappen en training overlappen en tellen daarom voor 60%.',
  inputs: ['bijdragen', 'leeftijd'],
  fn: (bijdragen, leeftijd) => {
    const {vo2norm: vo2, rustnorm: rust, stapnorm: stap, geslacht, jaren} = leeftijd[0]; if (!geslacht || jaren < 18) return []; // WHOOP toont dit ook pas vanaf 18 jaar
    const ritme = (v) => { const x = Math.max(41, Math.min(75, v)); return x <= 60 ? (Math.log(1.53) * (60 - x)) / 19 : (Math.log(0.9) * (x - 60)) / 15; };
    const train = (v) => { const m = Math.min(v, 150); return m <= 75 ? (Math.log(0.77) * m) / 75 : Math.log(0.77) + ((Math.log(0.69) - Math.log(0.77)) * (m - 75)) / 75; };
    const norm = {
      HR_REST: [rust, (v) => (Math.log(1.09) * (v - rust)) / 10],
      VO2MAX: [vo2, (v) => (Math.log(0.87) * (v - vo2)) / 3.5],
      DAILY_STEPS: [stap, (v) => (Math.log(0.88) * (Math.min(v, 8000) - stap)) / 1000],
      SLEEP_DURATION: [7, (v) => Math.log(1.06) * Math.max(0, 7 - v)],
      TRAINING: [150, (v) => train(v) - train(150)],
      REGELMAAT: [70, (v) => ritme(v) - ritme(70)],
    };
    return bijdragen.map((r) => ({metric: r.metric, naam: r.naam, halfjaar: r.halfjaar, norm: norm[r.metric][0], jaren: r.halfjaar == null ? null : Math.round(100 * persoon.weging(r.metric) * norm[r.metric][1](r.halfjaar)) / 10 + 0}));
  },
});
dash.calc('lichaamsleeftijd', {
  title: 'Geschatte lichaamsleeftijd',
  description: 'Je leeftijd plus de jaren per meting, met 18 als ondergrens zoals bij WHOOP.',
  inputs: ['leeftijdseffect', 'leeftijd'],
  fn: (leeftijdseffect, leeftijd) => {
    const echt = leeftijd[0].jaren, known = leeftijdseffect.filter((r) => r.jaren != null);
    const reden = echt < 18 ? 'jong' : !leeftijd[0].geslacht ? 'kies' : known.length < 4 ? 'weinig' : null;
    if (reden) return [{leeftijd: null, echt, verschil: null, richting: null, ring: 0, reden}];
    const precies = leeftijd[0].precies, som = Math.round(10 * known.reduce((t, r) => t + r.jaren, 0)) / 10, ruw = Math.round(10 * (precies + som)) / 10, age = Math.max(18, ruw);
    return [{leeftijd: age, onder: ruw < 18, echt, verschil: Math.abs(som), richting: !som ? 'gelijk' : som < 0 ? 'jonger' : 'ouder', ring: Math.round(Math.min(100, (100 * age) / echt))}];
  },
});
dash.calc('tempo', {
  title: 'Verouderingstempo (eigen schatting)',
  description: '1 plus de bijdragen van de metingen met genoeg data (minstens vier), begrensd van -1 tot 3 zoals bij WHOOP.',
  inputs: ['bijdragen'],
  fn: (bijdragen) => {
    const known = bijdragen.filter((r) => r.effect != null); if (persoon.leeftijd() < 18) return [{tempo: null, oordeel: 'Vanaf 18 jaar', aantal: known.length}];
    if (known.length < 4) return [{tempo: null, oordeel: 'Nog te weinig data', aantal: known.length}];
    const t = Math.max(-1, Math.min(3, Math.round((1 + known.reduce((s, r) => s + r.effect, 0)) * 10) / 10));
    return [{tempo: t, aantal: known.length, oordeel: t > 1.1 ? 'Sneller dan de kalender' : t >= 0.9 ? 'Gelijk met de kalender' : t >= 0 ? 'Langzamer dan de kalender' : 'Je schatting wordt jonger'}];
  },
});
dash.calc('perWeek', {
  title: 'Weekgemiddelden',
  description: 'Gemiddelde per week vanaf maandag; de onvolledige eerste week valt weg.',
  inputs: ['halfjaarTot'],
  fn: (halfjaar) => {
    const keys = ['HRV_LAST_NIGHT_AVG', 'HR_REST', 'VO2MAX', 'SLEEP_DURATION', 'SLEEP_SCORE', 'DAILY_STEPS'], weeks = new Map();
    for (const r of halfjaar) {
      const d = new Date(r.date + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
      const week = d.toISOString().slice(0, 10);
      if (!weeks.has(week)) weeks.set(week, []);
      weeks.get(week).push(r);
    }
    return [...weeks].filter(([week]) => week >= halfjaar[0].date).map(([week, rows]) => Object.fromEntries([['week', week], ...keys.map((k) => { const l = rows.filter((r) => r[k] != null); return [k, l.length ? Math.round((l.reduce((t, r) => t + r[k], 0) / l.length) * 10) / 10 : null]; })]));
  },
});
dash.calc('nachten', {
  title: 'Slaapfasen per nacht',
  description: 'Diepe slaap, REM en lichte slaap in uren. Een ontbrekende fase telt als 0 als de nacht wel is gemeten.',
  inputs: ['halfjaarTot'],
  fn: (halfjaar) => !['LIGHT', 'DEEP', 'REM'].every((k) => halfjaar.some((r) => r['SLEEP_' + k + '_DURATION'] != null)) ? [] : halfjaar.filter((r) => r.SLEEP_LIGHT_DURATION != null || r.SLEEP_DEEP_DURATION != null).map((r) => ({date: r.date, diep: r.SLEEP_DEEP_DURATION ?? 0, rem: r.SLEEP_REM_DURATION ?? 0, licht: r.SLEEP_LIGHT_DURATION ?? 0})),
});
dash.calc('afwijking', {
  title: 'Afwijking van je normaal',
  description: 'Gemiddelde van 7 dagen als procentueel verschil met het half jaar ervoor.',
  inputs: ['normaal'],
  fn: (normaal) => normaal.map((r) => ({metric: r.metric, nu: r.nu, verschil: r.procent == null ? null : r.procent - 100})),
});
dash.calc('versnellers', {
  title: 'Wat je tempo het meest verlaagt',
  description: 'Per maatregel de daling van je tempo, met dezelfde formule als het tempo zelf. De winsten overlappen en zijn niet op te tellen.',
  inputs: ['bijdragen', 'normaal', 'grenzen'],
  fn: (bijdragen, normaal, grenzen) => {
    if (persoon.leeftijd() < 18) return [];
    const get = (m) => { const r = bijdragen.find((q) => q.metric === m); return r && r.maand != null && r.halfjaar != null ? r : null; };
    const winst = (delta) => Math.max(-4, Math.round((10 * delta) / 0.5) / 10); // de schaal loopt van -1 tot 3
    const n = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
    const hrvLaag = normaal.some((r) => r.metric === 'HRV_LAST_NIGHT_AVG' && r.let_op);
    const train = (v) => 10 * (v <= 75 ? (Math.log(0.77) * v) / 75 : Math.log(0.77) + ((Math.log(0.69) - Math.log(0.77)) * (Math.min(v, 150) - 75)) / 75);
    const rows = [], t = get('TRAINING'), p = get('HR_REST'), o = get('VO2MAX'), s = get('DAILY_STEPS'), z = get('SLEEP_DURATION');
    if (t && t.maand < 145) rows.push({id: 'training', actie: Math.ceil(150 - t.maand) + ' minuten per week erbij', hoe: 'Hartslag ' + Math.ceil(grenzen[0].matig) + ' tot ' + Math.floor(grenzen[0].zwaar) + ' is genoeg, daarboven telt een minuut dubbel.' + (hrvLaag ? ' Kies nu voor rustig, want je HRV is laag.' : ''), winst: winst(persoon.weging('TRAINING') * (train(150) - train(t.maand)))});
    if (o) rows.push({id: 'vo2max', actie: 'VO2max van ' + n(o.laatst) + ' naar ' + n(o.laatst + 1), hoe: hrvLaag ? 'Eén intervaltraining per week, zodra je HRV weer in je normale bereik zit.' : 'Eén intervaltraining per week, met de rest van je training rustig.', winst: winst((persoon.weging('VO2MAX') * 10 * Math.log(0.87)) / 3.5)});
    if (p && p.maand - p.halfjaar >= 1) rows.push({id: 'rust', actie: 'Rusthartslag van ' + n(p.maand) + ' terug naar ' + n(p.halfjaar), hoe: 'Zo laag was hij gemiddeld in je half jaar. ' + (hrvLaag ? 'Herstel eerst, daarna helpt rustig duurwerk het meest.' : 'Regelmatig rustig duurwerk helpt het meest.'), winst: winst(persoon.weging('HR_REST') * Math.log(1.09) * (p.halfjaar - p.maand))});
    const doel = persoon.stapDoel(); if (s && s.maand < doel - 200) rows.push({id: 'stappen', actie: Math.ceil((doel - s.maand) / 100) * 100 + ' stappen per dag erbij', hoe: 'Tot 8.000 per dag levert elke stap winst op.', winst: winst((persoon.weging('DAILY_STEPS') * 10 * Math.log(0.88) * (doel - s.maand)) / 1000)});
    if (z && z.maand < 6.9) rows.push({id: 'slaap', actie: Math.ceil(60 * (7 - z.maand)) + ' minuten langer slapen', hoe: 'Tot gemiddeld 7 uur per nacht levert dit winst op.', winst: winst(-10 * Math.log(1.06) * (7 - z.maand))});
    return rows.filter((q) => q.winst < 0).sort((a, b) => a.winst - b.winst);
  },
});
dash.calc('balans', {
  title: 'Oordeel over je belasting',
  description: 'OpenAthlete noemt een vorm van -20 tot +25 in balans; daaronder is de belasting hoog, daarboven laag.',
  inputs: ['vorm'],
  fn: (vorm) => (vorm.length ? [{oordeel: vorm[0].form < -20 ? 'hoog voor je fitheid' : vorm[0].form > 25 ? 'laag voor je fitheid' : 'in balans'}] : []),
});
dash.calc('oordeelVandaag', {
  title: 'Stand van je herstel',
  description: 'Op basis van het gemiddelde van 7 dagen. HRV en rusthartslag samen buiten je normale bereik wegen het zwaarst.',
  inputs: ['normaal', 'perWeek'],
  fn: (normaal, perWeek) => {
    const known = normaal.filter((r) => r.let_op != null), get = (m) => known.find((r) => r.metric === m);
    const hrv = get('HRV_LAST_NIGHT_AVG'), rust = get('HR_REST');
    if (!hrv || !rust) return [{kop: 'Nog te weinig data', feiten: 'Er zijn nog te weinig nachten gemeten.', zin: 'Er zijn nog te weinig nachten gemeten.'}];
    const streak = (r, bad) => { let n = 0; for (let i = perWeek.length - 1; i >= 0 && perWeek[i][r.metric] != null && bad(perWeek[i][r.metric]); i--) n++; return n; };
    const wh = hrv.let_op ? streak(hrv, (v) => v < hrv.laag) : 0, wr = rust.let_op ? streak(rust, (v) => v > rust.hoog) : 0, weken = Math.max(wh, wr);
    const slaap = known.some((r) => r.let_op && r.metric.startsWith('SLEEP_'));
    const stand = hrv.let_op && rust.let_op ? 'Deze week onder je normaal' : hrv.let_op || rust.let_op ? 'Deze week iets onder je normaal' : slaap ? 'Je slaap is deze week onder je normaal' : 'Deze week binnen je normaal';
    const d = hrv.procent - 100, slagen = Math.round(rust.nu - rust.midden);
    const zin = (d === 0 ? 'HRV precies op je normaal' : 'HRV ' + Math.abs(d) + '% ' + (d < 0 ? 'onder' : 'boven') + ' je normaal') + (wh >= 2 ? ', al\u00a0' + wh + '\u00a0weken.' : '.')
      + (rust.let_op ? ' Rusthartslag ' + slagen + (slagen === 1 ? ' slag' : ' slagen') + ' hoger.' : '');
    const pct = (m) => { const q = get(m); return q ? (q.procent > 100 ? '+' : q.procent < 100 ? '-' : '') + Math.abs(q.procent - 100) + '%' : null; };
    const feiten = [['HRV', 'HRV_LAST_NIGHT_AVG'], ['rusthartslag', 'HR_REST'], ['slaap', 'SLEEP_DURATION']].filter(([, m]) => get(m)).map(([n, m]) => n + ' ' + pct(m)).join(', ');
    return [{feiten, kop: weken >= 2 ? 'Al ' + weken + ' weken onder je normaal' : stand, zin}];
  },
});
dash.calc('fasen', {
  title: 'Aandeel per slaapfase',
  description: 'Gemiddelde van de laatste 7 nachten en het aandeel in de slaap, naast het aandeel in het half jaar.',
  inputs: ['nachten'],
  fn: (nachten) => {
    const week = nachten.slice(-7), sum = (l, k) => l.reduce((t, r) => t + r[k], 0);
    const share = (l, k) => Math.round((100 * sum(l, k)) / (sum(l, 'diep') + sum(l, 'rem') + sum(l, 'licht')));
    return week.length < 3 ? [] : ['diep', 'rem', 'licht'].map((fase) => ({fase, uren: Math.round((sum(week, fase) / week.length) * 10) / 10, aandeel: share(week, fase), half: share(nachten, fase)}));
  },
});
dash.calc('laatsteNacht', {
  title: 'Laatste gemeten nacht',
  description: 'Slaapduur, fases en bedtijden van de nieuwste nacht.',
  inputs: ['halfjaarTot', 'nachten', 'slaaptijden'],
  fn: (halfjaar, nachten, slaaptijden) => {
    const r = halfjaar.filter((q) => q.SLEEP_DURATION != null).pop();
    if (!r) return [];
    const hm = (h) => { const m = Math.round(h * 60); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
    const f = nachten.find((q) => q.date === r.date), t = slaaptijden.find((q) => q.date === r.date), m = Math.round(r.SLEEP_DURATION * 60);
    return [{
      date: r.date, score: r.SLEEP_SCORE, rem: f ? hm(f.rem) : null, licht: f ? hm(f.licht) : null, diep: f ? hm(f.diep) : null,
      kop: r.date === dash.params().end ? 'Afgelopen nacht' : 'Nacht naar ' + when(r.date, {weekday: 'short', day: 'numeric', month: 'short'}),
      tijden: t ? t.bedtime + ' tot ' + t.wakeTime : null,
      duur: hm(r.SLEEP_DURATION),
      zin: Math.floor(m / 60) + ' uur en ' + (m % 60) + ' minuten geslapen.' + (r.SCORE_EIGEN ? ' De score is een eigen schatting uit je slaapduur en fases, want er kwam geen score binnen.' : r.SLEEP_SCORE == null ? ' Voor deze nacht is er geen slaapscore.' : ''),
    }];
  },
});
dash.calc('bedtijd', {
  title: 'Gemiddelde bedtijd',
  description: 'Gemiddelde bed- en opstaantijd van de laatste 30 nachten.',
  inputs: ['slaaptijden'],
  fn: (slaaptijden) => {
    const l = slaaptijden.slice(-30); if (l.length < 14) return [{bed: null, op: null}];
    const min = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
    const klok = (m) => { const v = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(v / 60)).padStart(2, '0') + ':' + String(v % 60).padStart(2, '0'); };
    const rows = l.map((r) => { const e = min(r.wakeTime); let s = min(r.bedtime); if (s > e) s -= 1440; return [s, e]; });
    return [{bed: klok(rows.reduce((t, r) => t + r[0], 0) / l.length), op: klok(rows.reduce((t, r) => t + r[1], 0) / l.length)}];
  },
});
dash.calc('weekopbouw', {
  title: 'Trainingsminuten deze week',
  description: 'Opgeteld per dag vanaf maandag. Zware minuten tellen dubbel, zoals in de beweegrichtlijn.',
  inputs: ['trainingsminuten', 'halfjaarTot', 'grenzen'],
  fn: (trainingsminuten, halfjaar, grenzen) => {
    if (!grenzen.length) return [];
    const end = Date.parse(halfjaar[halfjaar.length - 1].date), dag = (new Date(end).getUTCDay() + 6) % 7, rows = [{dag: 0, minuten: 0}];
    for (let i = 0; i <= dag; i++) {
      const date = new Date(end - (dag - i) * 864e5).toISOString().slice(0, 10);
      rows.push({dag: i + 1, minuten: rows[i].minuten + trainingsminuten.filter((r) => r.date === date).reduce((t, r) => t + r.matig + 2 * r.zwaar, 0)});
    }
    return rows;
  },
});
dash.calc('dezeWeek', {
  title: 'Totaal deze week',
  description: 'Laatste stand van de trainingsminuten deze week.',
  inputs: ['weekopbouw'],
  fn: (weekopbouw) => [{minuten: weekopbouw[weekopbouw.length - 1]?.minuten ?? null}],
});
dash.calc('halfjaarTot', {
  title: 'Gezondheid tot de gekozen dag',
  description: 'Alles tot en met de dag die je bovenaan kiest.',
  inputs: ['halfjaar'],
  fn: (halfjaar) => { const dag = dash.params().dag, l = dag ? halfjaar.filter((r) => r.date <= dag) : halfjaar; return window.garminadem?.() ? l.map((r) => ({...r, RESPIRATION_RATE_AVG: garminnacht(r.date)?.a ?? null})) : l; },
});
dash.calc('metingenTot', {
  title: 'Stappen en stress tot de gekozen dag',
  description: 'Alles tot en met de dag die je bovenaan kiest.',
  inputs: ['metingen'],
  fn: (metingen) => { const dag = dash.params().dag; return dag ? metingen.filter((r) => r.date <= dag) : metingen; },
});
dash.calc('belastingTot', {
  title: 'Belasting tot de gekozen dag',
  description: 'Alles tot en met de dag die je bovenaan kiest.',
  inputs: ['belasting'],
  fn: (belasting) => { const dag = dash.params().dag; return dag ? belasting.filter((r) => r.date <= dag) : belasting; },
});
dash.calc('trainingenTot', {
  title: 'Trainingen tot de gekozen dag',
  description: 'Alles tot en met de dag die je bovenaan kiest.',
  inputs: ['trainingen'],
  fn: (trainingen) => { const dag = dash.params().dag; return dag ? trainingen.filter((r) => r.date <= dag) : trainingen; },
});
dash.calc('activiteitenLijst', {
  title: 'Activiteiten tot de gekozen dag',
  description: 'Nieuwste eerst. Activiteiten die binnen 10 minuten van elkaar starten zijn dezelfde training en staan er één keer in.',
  inputs: ['activiteiten'],
  fn: (activiteiten) => {
    const dag = dash.params().dag, kept = [];
    for (const r of [...activiteiten].sort((a, b) => b.movingMinutes - a.movingMinutes)) if ((!dag || r.date <= dag) && !kept.some((q) => Math.abs(Date.parse(q.start) - Date.parse(r.start)) <= 6e5)) kept.push(r);
    return kept.sort((a, b) => Date.parse(b.start) - Date.parse(a.start));
  },
});
dash.calc('monitor', {
  title: 'Health Monitor',
  description: 'Telt de metingen die ongunstig buiten je normale bereik liggen.',
  inputs: ['normaal'],
  fn: (normaal) => {
    const known = normaal.filter((r) => r.let_op != null), buiten = known.filter((r) => r.let_op).length;
    return [{buiten, binnen: known.length - buiten, totaal: known.length, stand: !known.length ? 'Nog geen normaal' : buiten ? buiten + ' buiten bereik' : 'Binnen bereik'}];
  },
});
dash.calc('herstelPerDag', {
  title: 'Herstel per dag',
  description: 'Per nacht een score van 1 tot 99: HRV, rusthartslag en slaap tegenover je eigen 30 dagen ervoor.',
  inputs: ['halfjaarTot'],
  fn: (halfjaarTot) => halfjaarTot.map((r, i) => ({date: r.date, herstel: herstelVan(halfjaarTot, i)})),
});
dash.calc('plan', {
  title: 'Weekdoelen',
  description: 'Vanaf maandag: trainingsminuten (zwaar telt dubbel), nachten met genoeg slaap en dagen met genoeg stappen, met de doelen voor jouw leeftijd.',
  inputs: ['dezeWeek', 'halfjaarTot'],
  fn: (dezeWeek, halfjaarTot) => {
    const end = Date.parse(halfjaarTot[halfjaarTot.length - 1].date), dagen = ((new Date(end).getUTCDay() + 6) % 7) + 1;
    const week = halfjaarTot.filter((r) => (end - Date.parse(r.date)) / 864e5 < dagen);
    const ooit = (m, n) => (halfjaarTot.some((r) => r[m] != null) ? n : null), min = persoon.slaapMin(), stap = persoon.stapDoel(); // nooit gemeten is niet hetzelfde als 0
    return [
      {id: 'training', nu: dezeWeek[0].minuten, doel: persoon.trainDoel()},
      {id: 'slaap', nu: ooit('SLEEP_DURATION', week.filter((r) => r.SLEEP_DURATION >= min).length), doel: dagen},
      {id: 'stappen', nu: ooit('DAILY_STEPS', week.filter((r) => r.DAILY_STEPS >= stap).length), doel: dagen},
    ];
  },
});
dash.calc('vanavond', {
  title: 'Bedtijd voor 8 uur slaap',
  description: 'Je gemiddelde opstaantijd van 30 nachten min 7,5 uur, afgerond op 5 minuten.',
  inputs: ['bedtijd'],
  fn: (bedtijd) => {
    if (!bedtijd[0].op) return [{bed: null, op: null}];
    const m = (((Math.round((Number(bedtijd[0].op.slice(0, 2)) * 60 + Number(bedtijd[0].op.slice(3)) - 60 * persoon.slaapBasis()) / 5) * 5) % 1440) + 1440) % 1440;
    return [{bed: String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'), op: bedtijd[0].op}];
  },
});
dash.calc('overzicht', {
  title: 'Mijn dashboard',
  description: 'Per meting de stand nu naast de vergelijking. De pijl kleurt pas als het verschil groter is dan normaal voor jou (of 5% bij metingen zonder normaal bereik).',
  inputs: ['normaal', 'gezondheid', 'bijdragen', 'vorm', 'lichaamsleeftijd', 'fasen'],
  fn: (normaal, gezondheid, bijdragen, vorm, lichaamsleeftijd, fasen) => {
    const n = (m) => normaal.find((r) => r.metric === m) || {}, b = (m) => bijdragen.find((r) => r.metric === m) || {}, g = (m) => gezondheid.find((r) => r.metric === m) || {}, f = (k) => fasen.find((r) => r.fase === k) || {};
    const row = (id, nu, basis, hoger, status) => {
      if (nu == null || basis == null) return {id, nu: nu ?? null, basis: basis ?? null, pijl: 'gelijk', stand: 'gelijk'};
      const d = nu - basis, buiten = status ? status !== 'normaal' : Math.abs(d) > Math.abs(basis) * 0.05;
      return {id, nu, basis, pijl: d > 0 ? 'op' : d < 0 ? 'neer' : 'gelijk', stand: !buiten || d === 0 ? 'gelijk' : (d > 0) === hoger ? 'goed' : 'letop'};
    };
    const v = vorm[0] || {}, l = lichaamsleeftijd[0] || {};
    return [
      row('HRV_LAST_NIGHT_AVG', n('HRV_LAST_NIGHT_AVG').nu, n('HRV_LAST_NIGHT_AVG').midden, true, n('HRV_LAST_NIGHT_AVG').status),
      row('HR_REST', n('HR_REST').nu, n('HR_REST').midden, false, n('HR_REST').status),
      row('SLEEP_DURATION', n('SLEEP_DURATION').nu, n('SLEEP_DURATION').midden, true, n('SLEEP_DURATION').status),
      row('SLEEP_SCORE', n('SLEEP_SCORE').nu, n('SLEEP_SCORE').midden, true, n('SLEEP_SCORE').status),
      row('rem', f('rem').aandeel, f('rem').half, true), row('diep', f('diep').aandeel, f('diep').half, true),
      row('DAILY_STEPS', g('DAILY_STEPS').avg7, b('DAILY_STEPS').halfjaar, true),
      row('TRAINING', b('TRAINING').maand, b('TRAINING').halfjaar, true),
      row('VO2MAX', b('VO2MAX').laatst, b('VO2MAX').halfjaar, true),
      row('fitness', v.fitness, v.fitness == null ? null : Math.round(10 * (v.richting28 === 'lager' ? v.fitness + v.verschil28 : v.fitness - v.verschil28)) / 10, true),
      row('REGELMAAT', b('REGELMAAT').maand, b('REGELMAAT').halfjaar, true),
      row('leeftijd', l.leeftijd, l.echt, false),
    ];
  },
});
dash.calc('dagreeks', {
  title: 'Alle metingen per dag',
  description: 'Metingen, slaapfases, herstel en belasting naast elkaar per dag. VO2max wordt zelden gemeten: de laatste waarde blijft gelden.',
  inputs: ['halfjaarTot', 'nachten', 'herstelPerDag', 'belastingTot'],
  fn: (halfjaarTot, nachten, herstelPerDag, belastingTot) => {
    const by = (l) => new Map(l.map((r) => [r.date, r])), n = by(nachten), h = by(herstelPerDag), b = by(belastingTot);
    const bij = (id) => { const d = dash.data(id); return d.status === 'ok' ? d.data : []; };
    const ritme = by(bij('regelmaatPerDag')), slaap = by(bij('metingenTot')), train = bij('trainingsminuten'), week = (dag) => { const t = Date.parse(dag); return train.filter((q) => { const g = (t - Date.parse(q.date)) / 864e5; return g >= 0 && g < 7; }).reduce((a, q) => a + q.matig + 2 * q.zwaar, 0); };
    const klok = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)), bed = by(bij('slaaptijden')), inbed = (d) => { const q = bed.get(d); return q ? ((klok(q.wakeTime) - klok(q.bedtime) + 1440) % 1440) / 60 : null; };
    let vo2 = null;
    const dagen = halfjaarTot.map((r, i) => {
      const wakker = slaap.get(r.date)?.SLEEP_AWAKE_DURATION;
      const f = n.get(r.date) || {}, l = b.get(r.date) || {}; vo2 = r.VO2MAX ?? vo2;
      return {date: r.date, HRV_LAST_NIGHT_AVG: r.HRV_LAST_NIGHT_AVG, HR_REST: r.HR_REST, SLEEP_DURATION: r.SLEEP_DURATION, SLEEP_SCORE: r.SLEEP_SCORE, DAILY_STEPS: r.DAILY_STEPS, VO2MAX: vo2,
        rem: f.rem ?? null, diep: f.diep ?? null, herstel: h.get(r.date)?.herstel ?? null, fitness: l.fitness ?? null, fatigue: l.fatigue ?? null, form: l.form ?? null, load: l.load ?? null,
        INSPANNING: belastingTot.length && belastingTot[0].date <= r.date ? belastingVan(r.date, l.load, r.DAILY_STEPS) : null, REGELMAAT: ritme.get(r.date)?.sri ?? null, TRAINMIN: train.length ? train.filter((q) => q.date === r.date).reduce((a, q) => a + q.matig + 2 * q.zwaar, 0) : null, TRAINING: i > 5 && train.length ? week(r.date) : null, EFFICIENTIE: wakker == null || !r.SLEEP_DURATION ? null : Math.round((1000 * r.SLEEP_DURATION) / (r.SLEEP_DURATION + wakker)) / 10, RESPIRATION_RATE_AVG: r.RESPIRATION_RATE_AVG ?? null,
        INBED: inbed(r.date) ?? (wakker == null || !r.SLEEP_DURATION ? null : r.SLEEP_DURATION + wakker), HR_NACHT: r.hrAvg ?? null, SLAAPSTRESS: window.garminnacht?.(r.date)?.s == null ? null : 0.03 * garminnacht(r.date).s, HR_EERSTE: r.hrFirstHourAvg ?? null, VOLUME: window.krachtvolume?.(r.date) ?? null, DAILY_CALORIES: slaap.get(r.date)?.DAILY_CALORIES ?? null, HR_AVG_DAILY: slaap.get(r.date)?.HR_AVG_DAILY ?? null};
    });
    const basis = persoon.slaapBasis();
    dagen.forEach((r, i) => {
      const vorige = dagen.slice(Math.max(0, i - 7), i).map((q) => q.SLEEP_DURATION).filter((v) => v != null), genoeg = vorige.length >= 4;
      r.NODIG_BELASTING = genoeg ? Math.min(30, 0.25 * (dagen[i - 1].load || 0)) / 60 : null; r.NODIG_SCHULD = genoeg ? Math.min(1, Math.max(0, (basis - vorige.reduce((a, v) => a + v, 0) / vorige.length) / 2)) : null;
      r.TEKORT = r.NODIG_SCHULD; r.BEHOEFTE = genoeg ? basis + r.NODIG_BELASTING + r.NODIG_SCHULD : null; r.GEHAALD = genoeg && r.SLEEP_DURATION != null ? Math.min(100, Math.round((100 * r.SLEEP_DURATION) / r.BEHOEFTE)) : null;
    });
    return dagen;
  },
});
dash.calc('weekreeks', {
  title: 'Alle metingen per week',
  description: 'Gemiddelde per week vanaf maandag; belasting is de som. De onvolledige eerste week valt weg.',
  inputs: ['dagreeks'],
  fn: (dagreeks) => {
    const weeks = new Map(), first = dagreeks[0].date;
    for (const r of dagreeks) { const d = new Date(r.date + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); const w = d.toISOString().slice(0, 10); if (!weeks.has(w)) weeks.set(w, []); weeks.get(w).push(r); }
    return [...weeks].filter(([w]) => w >= first).map(([w, l]) => Object.fromEntries([['date', w], ...Object.keys(l[0]).filter((k) => k !== 'date').map((k) => { const v = l.map((r) => r[k]).filter((x) => x != null), t = v.reduce((a, x) => a + x, 0); return [k, !v.length ? null : k === 'load' ? t : Math.round((100 * t) / v.length) / 100]; })]));
  },
});
dash.calc('trendcijfers', {
  title: 'Cijfers bij de trend',
  description: 'Gemiddelde, hoogste en laagste dagwaarde in de gekozen periode, en het gemiddelde van de periode ervoor.',
  inputs: ['dagreeks'],
  fn: (dagreeks) => {
    const {metric = 'HRV_LAST_NIGHT_AVG', periode = 30} = dash.params(), k = metric || 'HRV_LAST_NIGHT_AVG', p = Number(periode) || 30;
    const end = Date.parse(dagreeks[dagreeks.length - 1].date), ago = (r) => (end - Date.parse(r.date)) / 864e5;
    const pick = (a, b) => dagreeks.filter((r) => r[k] != null && ago(r) >= a && ago(r) < b), mean = (l) => (l.length ? Math.round((100 * l.reduce((t, r) => t + r[k], 0)) / l.length) / 100 : null);
    const now = pick(0, p), before = pick(p, 2 * p), v = now.map((r) => r[k]);
    return [{metric: k, van: now[0]?.date ?? null, tot: now[now.length - 1]?.date ?? null, gemiddeld: mean(now), hoogst: v.length ? Math.max(...v) : null, laagst: v.length ? Math.min(...v) : null, vorige: before.length >= p * 0.6 ? mean(before) : null}];
  },
});
dash.setParams({start: dagVan(-83), end: dagVan(0), half: dagVan(-183)});
