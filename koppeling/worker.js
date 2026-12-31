// Geeft één nacht of één dag uit Garmin door aan de app Cadence Gezondheid. Uit Garmin alleen lezen. Bewaart alleen krachttrainingen uit Cadence, als je opslag met de naam KRACHT koppelt.
// Geheimen in Cloudflare (Settings, Variables and Secrets): GARMIN_SLEUTEL en TOEGANG (code uit de app, minstens 32 tekens).
const GARMIN = 'https://personal.connectapi.garmin.com';
const APP = 'https://bryanschulz02-web.github.io';
let pas = null; // toegangsbewijs van Garmin, hoogstens een dag geldig, alleen in het geheugen

class Fout extends Error { constructor(code, status) { super(code); this.status = status; } }
const kop = {'Access-Control-Allow-Origin': APP, 'Vary': 'Origin', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'};
const antwoord = (o, status = 200) => new Response(JSON.stringify(o), {status, headers: {...kop, 'Content-Type': 'application/json'}});

// Vergelijkt via een hash, zodat de duur niets over de code verraadt
const hash = async (t) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const gelijk = async (a, b) => { const [x, y] = await Promise.all([hash(a), hash(b)]); let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i]; return d === 0; };

const haal = async (pad, opties) => {
  let r; try { r = await fetch(GARMIN + pad, {...opties, redirect: 'manual', signal: AbortSignal.timeout(20000)}); } catch { throw new Fout('garmin', 502); }
  if (r.status === 429) throw new Fout('druk', 429);
  if (r.status === 401) { pas = null; throw new Fout('sleutel', 424); }
  return r;
};
const nieuwePas = async (sleutel) => {
  if (pas && pas.tot > Date.now()) return pas.token;
  const r = await haal('/personalapitoken-service/personal-api/personal-api-key/token', {method: 'POST', headers: {Authorization: 'ApiKey ' + sleutel}});
  if (r.status === 403) throw new Fout('sleutel', 424);
  const token = r.ok ? (await r.text()).trim().replace(/^"|"$/g, '') : '';
  if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) throw new Fout('garmin', 502);
  pas = {token, tot: Date.now() + 6 * 36e5}; return token;
};
const lees = async (token, pad) => {
  const r = await haal(pad, {headers: {Authorization: 'Bearer ' + token, Accept: 'application/json'}});
  if (r.status === 204 || r.status === 404) return null;
  if (!r.ok) throw new Fout('garmin', 502);
  const t = await r.text(); if (!t) return null;
  try { return JSON.parse(t); } catch { throw new Fout('garmin', 502); }
};

// Tijden van Garmin zijn milliseconden, tekst in GMT zonder Z, of volgens hun documentatie een object met date
const tijd = (v) => (v && typeof v === 'object' ? tijd(v.date) : typeof v === 'number' ? v : typeof v === 'string' ? Date.parse(/Z$|[+-]\d\d:\d\d$/.test(v) ? v : v + 'Z') : NaN);
// Mist één onderdeel, dan komt de rest wel. Te vaak gevraagd of een foute sleutel stopt alles
const deel = (p) => p.catch((e) => { if (e.status === 429 || e.status === 424) throw e; return undefined; });
const getal = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
// Body Battery per kwartier. Welke kolom de tijd en de stand is, zegt Garmin er zelf bij
const batterijLijst = (d) => { const k = d?.bodyBatteryValueDescriptorDTOList || [], w = (n, anders) => k.find((q) => String(q.bodyBatteryValueDescriptorKey).toLowerCase() === n)?.bodyBatteryValueDescriptorIndex ?? anders, a = w('timestamp', 0), b = w('bodybatterylevel', 1); return (d?.bodyBatteryValuesArray || []).map((q) => [tijd(q[a]), q[b]]); };
const dagErvoor = (d) => new Date(Date.parse(d) - 864e5).toISOString().slice(0, 10);

const nacht = async (sleutel, datum) => {
  const token = await nieuwePas(sleutel), slaap = await lees(token, '/sleep-service/sleep/dailySleep?date=' + datum), s = slaap?.dailySleepDTO || slaap;
  const van = tijd(s?.sleepStartTimestampGMT), tot = tijd(s?.sleepEndTimestampGMT);
  if (!(tot > van) || tot - van > 864e5) return {datum, leeg: true};
  // Punten binnen de nacht, als [minuten na het inslapen, waarde]
  const punten = (l, laag, hoog) => { const m = new Map(); for (const [t, v] of l) if (t >= van && t <= tot && typeof v === 'number' && v >= laag && v <= hoog) m.set(Math.round((t - van) / 6e4), v); return [...m].sort((a, b) => a[0] - b[0]); };
  const hartdag = async (d) => { const r = await lees(token, '/wellness-service/wellness/dailyHeartRate?date=' + d), k = r?.heartRateValueDescriptors || [], w = (n, anders) => k.find((q) => String(q.key).toLowerCase() === n)?.index ?? anders, a = w('timestamp', 0), b = w('heartrate', 1); return (r?.heartRateValues || []).map((q) => [tijd(q[a]), q[b]]); };
  const [h1, h2, hrv, bb] = await Promise.all([deel(hartdag(dagErvoor(datum))), deel(hartdag(datum)), deel(lees(token, '/hrv-service/hrv/' + datum)), deel(lees(token, `/wellness-service/wellness/bodyBattery/reports/daily?startDate=${dagErvoor(datum)}&endDate=${datum}&chunks=96`))]), hs = hrv?.hrvSummary;
  return {
    datum, van, tot, verschil: Math.round((tijd(s.sleepStartTimestampLocal) - van) / 6e4) || 0,
    hart: punten([...(h1 || []), ...(h2 || [])], 25, 230),
    hrv: punten((hrv?.hrvReadings || []).map((q) => [tijd(q.readingTimeGMT), q.hrvValue]), 1, 400),
    batterij: punten((Array.isArray(bb) ? bb : []).flatMap(batterijLijst), 0, 100),
    fasen: ['deep', 'light', 'rem', 'awake'].map((f) => (getal(s[f + 'SleepSeconds']) == null ? null : s[f + 'SleepSeconds'] / 60)), // minuten diep, licht, REM en wakker
    adem: [s.averageRespirationValue, s.lowestRespirationValue, s.highestRespirationValue].map(getal), stress: getal(s.avgSleepStress), nodig: [s.sleepNeed?.baseline, s.sleepNeed?.actual].map(getal),
    hrvNormaal: hs ? {gemiddeld: getal(hs.lastNightAvg), week: getal(hs.weeklyAvg), van: getal(hs.baseline?.balancedLow), tot: getal(hs.baseline?.balancedUpper), stand: typeof hs.status === 'string' ? hs.status : null} : null,
    compleet: !!(h1 && h2 && hrv && bb),
  };
};

// Eén dag: hartslag en Body Battery als [minuten na middernacht, waarde], en wat je Body Battery veranderde
const dag = async (sleutel, datum) => {
  const token = await nieuwePas(sleutel), [h, bb] = await Promise.all([lees(token, '/wellness-service/wellness/dailyHeartRate?date=' + datum), deel(lees(token, `/wellness-service/wellness/bodyBattery/reports/daily?startDate=${datum}&endDate=${datum}&chunks=96`))]), b = Array.isArray(bb) ? bb[0] : null;
  const van = [tijd(h?.startTimestampGMT), tijd(b?.startTimestampGMT)].find((v) => v > 0), lokaal = [tijd(h?.startTimestampLocal), tijd(b?.startTimestampLocal)].find((v) => v > 0); if (!van) return {datum, leeg: true};
  const punten = (l, laag, hoog) => { const m = new Map(); for (const q of l || []) { const t = Math.round((tijd(q[0]) - van) / 6e4), v = q[1]; if (t >= 0 && t <= 1500 && typeof v === 'number' && v >= laag && v <= hoog) m.set(t, v); } return [...m].sort((x, y) => x[0] - y[0]); };
  const k = h?.heartRateValueDescriptors || [], w = (n, anders) => k.find((q) => String(q.key).toLowerCase() === n)?.index ?? anders, a = w('timestamp', 0), c = w('heartrate', 1);
  return {datum, van, compleet: bb !== undefined, verschil: Math.round((lokaal - van) / 6e4) || 0, rust: h?.restingHeartRate ?? null, hart: punten((h?.heartRateValues || []).map((q) => [q[a], q[c]]), 25, 230), batterij: punten(batterijLijst(b), 0, 100),
    momenten: (b?.bodyBatteryActivityEvent || []).map((e) => ({soort: String(e.eventType), van: Math.round((tijd(e.eventStartTimeGmt) - van) / 6e4), duur: Math.round((e.durationInMilliseconds || 0) / 6e4), effect: e.bodyBatteryImpact ?? null})).filter((e) => Number.isFinite(e.van))};
};

// Een maand aan nachten tot en met datum: ademhaling (gemiddeld, laagste, hoogste), stress in je slaap en slaapbehoefte in minuten (basis en die nacht)
const nachten = async (sleutel, datum) => {
  const van = new Date(Date.parse(datum) - 30 * 864e5).toISOString().slice(0, 10), l = await lees(await nieuwePas(sleutel), `/sleep-service/sleep/dailySleepSummariesByDate?startDate=${van}&endDate=${datum}`);
  return {van, tot: datum, nachten: (Array.isArray(l) ? l : []).filter((n) => /^\d{4}-\d\d-\d\d$/.test(n?.calendarDate) && n.sleepTimeSeconds > 0).map((n) => ({datum: n.calendarDate, adem: [n.averageRespirationValue, n.lowestRespirationValue, n.highestRespirationValue].map(getal), stress: getal(n.avgSleepStress), nodig: [n.sleepNeed?.baseline, n.sleepNeed?.actual].map(getal)}))};
};

// Krachttrainingen uit Cadence, per maand bewaard. Cadence stuurt altijd de hele maand, dus opnieuw sturen kan geen kwaad
const maanden = (datum) => Array.from({length: 7}, (_, i) => { const d = new Date(datum.slice(0, 7) + '-01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() - i); return d.toISOString().slice(0, 7); });
const kracht = async (opslag, datum) => ({trainingen: (await Promise.all(maanden(datum).map((m) => opslag.get('kracht:' + m, 'json')))).flatMap((l) => l || []).sort((a, b) => (a.d < b.d ? -1 : 1))});
const tussen = (v, a, b) => typeof v === 'number' && v >= a && v <= b;
const bewaar = async (opslag, vraag, maand) => {
  if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(maand)) throw new Fout('datum', 400);
  const t = await vraag.text(); if (t.length > 2e5) throw new Fout('vorm', 413); let l; try { l = JSON.parse(t).trainingen; } catch { throw new Fout('vorm', 400); }
  const goed = Array.isArray(l) && l.length <= 31 && new Set(l.map((q) => q?.d)).size === l.length && l.every((q) => typeof q?.d === 'string' && /^\d{4}-\d\d-\d\d$/.test(q.d) && q.d.startsWith(maand) && (q.min == null || tussen(q.min, 0, 1440)) && Array.isArray(q.oef) && q.oef.length <= 60 && q.oef.every((o) => typeof o?.n === 'string' && o.n.length <= 120 && Array.isArray(o.s) && o.s.length <= 40 && o.s.every((s) => Array.isArray(s) && s.length === 2 && tussen(s[0], 0, 2000) && tussen(s[1], 1, 1000))));
  if (!goed) throw new Fout('vorm', 400);
  await opslag.put('kracht:' + maand, JSON.stringify(l.map((q) => ({d: q.d, min: q.min ?? null, oef: q.oef.map((o) => ({n: o.n, s: o.s}))})))); return {goed: true, aantal: l.length};
};

const WAT = {__proto__: null, '/nacht': nacht, '/dag': dag, '/nachten': nachten};
export default {
  async fetch(vraag, env) {
    const url = new URL(vraag.url);
    if (vraag.method === 'OPTIONS') return new Response(null, {status: 204, headers: {...kop, 'Access-Control-Allow-Methods': 'GET, PUT', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400'}});
    const spier = url.pathname === '/kracht', put = spier && vraag.method === 'PUT';
    if (!put && (vraag.method !== 'GET' || !(spier || WAT[url.pathname]))) return antwoord({fout: 'onbekend'}, 404);
    try {
      if (typeof env.TOEGANG !== 'string' || env.TOEGANG.trim().length < 32) throw new Fout('instellen', 503);
      const code = (vraag.headers.get('Authorization') || '').replace(/^Bearer /, '');
      if (!(await gelijk(code, env.TOEGANG.trim()))) throw new Fout('toegang', 401);
      if (spier && !env.KRACHT) throw new Fout('opslag', 503);
      if (put) return antwoord(await bewaar(env.KRACHT, vraag, url.searchParams.get('maand') || ''));
      if (!spier && !env.GARMIN_SLEUTEL?.trim()) throw new Fout('instellen', 503);
      const datum = url.searchParams.get('datum') || '', t = /^\d{4}-\d\d-\d\d$/.test(datum) ? Date.parse(datum) : NaN;
      if (!(t <= Date.now() + 864e5 && t > Date.now() - 400 * 864e5) || new Date(t).toISOString().slice(0, 10) !== datum) throw new Fout('datum', 400);
      if (spier) return antwoord(await kracht(env.KRACHT, datum));
      return antwoord(await WAT[url.pathname](env.GARMIN_SLEUTEL.trim(), datum));
    } catch (e) { return e instanceof Fout ? antwoord({fout: e.message}, e.status) : antwoord({fout: 'intern'}, 500); }
  },
};
