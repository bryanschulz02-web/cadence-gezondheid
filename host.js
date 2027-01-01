// Motor van de app: haalt gegevens op bij OpenAthlete, bewaart ze op dit toestel en voedt de schermen.
(() => {
  const API = 'https://api.openathlete.org/mcp', KEY = 'cadence-gezondheid:';
  const VAST = new Set(['nachten', 'kracht', 'koppeling']), ontleed = new Map();
  const store = {
    // Grote of vaak gevraagde stukken niet telkens opnieuw ontleden; alleen lezen, nooit aanpassen
    get(k) { try { const t = localStorage.getItem(KEY + k); if (!VAST.has(k)) return JSON.parse(t); let v = ontleed.get(k); if (!v || v[0] !== t) ontleed.set(k, v = [t, JSON.parse(t)]); return v[1]; } catch { return null; } },
    set(k, v) { try { v == null ? localStorage.removeItem(KEY + k) : localStorage.setItem(KEY + k, JSON.stringify(v)); return true; } catch { return false; } },
  };
  const $ = (id) => document.getElementById(id);
  const L = {}, C = {}, D = {}, P = {}, F = [], raw = {}, busy = {}, failed = {}, gevraagd = {};
  let cache = {}, ready = false, queued = false;

  /* ---------- OpenAthlete ---------- */
  const SOURCES = {
    halfjaar: () => ['get_metrics', {from: P.half, types: ['HRV_LAST_NIGHT_AVG', 'HR_REST', 'VO2MAX', 'SLEEP_DURATION', 'SLEEP_SCORE', 'DAILY_STEPS', 'SLEEP_DEEP_DURATION', 'SLEEP_REM_DURATION', 'SLEEP_LIGHT_DURATION', 'RESPIRATION_RATE_AVG']}], // OpenAthlete neemt hoogstens 10 soorten per keer aan
    metingen: () => ['get_metrics', {types: ['SLEEP_DURATION', 'SLEEP_SCORE', 'HRV_LAST_NIGHT_AVG', 'HR_REST', 'DAILY_STEPS', 'STRESS_AVERAGE', 'HR_MAX', 'SLEEP_AWAKE_DURATION', 'DAILY_CALORIES', 'HR_AVG_DAILY']}],
    stresszones: () => ['get_metrics', {types: ['STRESS_REST_DURATION', 'STRESS_LOW_DURATION', 'STRESS_MEDIUM_DURATION', 'STRESS_HIGH_DURATION']}],
    belasting: () => ['get_training_load', {daily: true, to: P.end}],
    trainingen: () => ['get_activities', {from: P.half, to: P.end, limit: 300}],
    activiteiten: () => ['get_activities', {from: P.start, to: P.end}],
    atleet: () => ['get_athlete_context', {}],
  };
  // Pas ophalen als een scherm ze nodig heeft, en dan hoogstens één keer per dag
  const LATER = {
    jaar: () => ['get_metrics', {from: day(-367), types: ['HR_REST', 'VO2MAX', 'DAILY_STEPS', 'SLEEP_DURATION', 'BODY_FAT']}],
    jaartrainingen: () => ['get_activities', {from: day(-364), to: P.end, limit: 300}],
    vet: () => ['get_metrics', {from: day(-190), types: ['BODY_FAT']}],
    looprecent: () => ['get_records', {sport: 'RUNNING', since: day(-119)}],
    looprecords: () => ['get_records', {sport: 'RUNNING'}],
    looptrainingen: () => ['get_activities', {from: day(-364), to: P.end, sport: 'RUNNING', limit: 300}],
    loopouder: () => ['get_activities', {from: day(-483), to: day(-365), sport: 'RUNNING', limit: 150}],
  };
  // Van het profiel alleen bewaren wat de app gebruikt: geen naam, gewicht of blessures
  const looptijden = (a) => ({records: (a.records || []).filter((r) => r.type === 'best_time').map(({type, distanceKm, value, date}) => ({type, distanceKm, value, date}))});
  const KRIMP = {looprecent: looptijden, looprecords: looptijden, atleet: (a) => ({athlete: {gender: a.athlete?.gender ?? null, timeZone: a.athlete?.timeZone ?? null}, metrics: (a.metrics || []).filter((m) => ['HR_MAX', 'HR_REST', 'BODY_FAT'].includes(m.type)).map(({type, value}) => ({type, value})), zones: (a.zones || []).filter((z) => z.type === 'HEARTRATE').map(({type, index, name, ranges}) => ({type, index, name, ranges}))})};
  let nr = 0;
  const call = async (method, params, token = store.get('sleutel')) => {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 30000);
    try {
      const r = await fetch(API, {method: 'POST', signal: stop.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
        headers: {'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: 'Bearer ' + token, 'MCP-Protocol-Version': '2025-06-18'},
        body: JSON.stringify({jsonrpc: '2.0', id: ++nr, method, params})});
      if (r.status === 401) throw Object.assign(new Error('sleutel'), {code: 'sleutel'});
      if (!r.ok) throw new Error('Antwoord ' + r.status);
      const a = await r.json();
      if (a.error) throw new Error(a.error.message || 'Fout van OpenAthlete');
      return a.result;
    } finally { clearTimeout(timer); }
  };
  const tool = async (name, args) => {
    const r = await call('tools/call', {name, arguments: args}), text = r.content?.find((c) => c.type === 'text')?.text;
    if (r.isError) throw new Error(text || 'Fout van OpenAthlete');
    return r.structuredContent ?? JSON.parse(text);
  };
  const refresh = async (id) => {
    const vraag = SOURCES[id] || LATER[id]; if (busy[id] || !vraag || !store.get('sleutel')) return;
    busy[id] = true; update();
    try {
      const uit = await tool(...vraag()), answer = KRIMP[id] ? KRIMP[id](uit) : uit;
      L[id].fn({answer}); // klopt de vorm niet, dan blijven de vorige gegevens staan
      if (!store.get('sleutel')) return;
      raw[id] = answer; failed[id] = null; store.set('bron:' + id, answer); if (LATER[id]) { store.set('dag:' + id, P.end); return true; } store.set('tijd', Date.now()); if (id === 'atleet') nieuweDag(true); return true;
    } catch (e) { failed[id] = e.code || 'fout'; console.warn(id, e.message); }
    finally { busy[id] = false; update(); }
  };
  const refreshAll = () => { for (const id in gevraagd) if (failed[id]) delete gevraagd[id]; return Promise.all(Object.keys(SOURCES).map(refresh)); };

  /* ---------- gegevens, berekeningen en tekenen ---------- */
  // Heeft iemand nog geen enkele meting, dan is een berekening leeg en niet kapot
  const bereken = (id, into) => { try { return C[id].fn(...into); } catch (e) { const d = id !== 'halfjaar' && L.halfjaar && data('halfjaar'); if (d && d.status === 'ok' && !d.data.length) return []; throw e; } };
  // Komt er voor een nacht geen slaapscore binnen, dan een eigen schatting uit slaapduur en fases. Gemaakt op nachten met een score van Garmin; geen formule van Garmin of WHOOP
  const schatScore = (r) => {
    const u = r.SLEEP_DURATION, d = r.SLEEP_DEEP_DURATION, m = r.SLEEP_REM_DURATION, deel = (v, vol) => Math.min(1, Math.max(0, v / vol)); if (!(u > 0) || d == null || m == null || r.SLEEP_LIGHT_DURATION == null || d + m + r.SLEEP_LIGHT_DURATION <= 0) return null;
    return Math.round(Math.min(100, Math.max(1, -10 + 75 * deel(u, (window.persoon?.slaapBasis() ?? 7.5) + 0.5) + 15 * deel(d / u, 0.2) + 20 * deel(m / u, 0.25))));
  };
  const metScore = (id, l) => {
    if (id !== 'halfjaar' && id !== 'metingen') return l; const vul = (r, bron) => { const s = r.SLEEP_SCORE == null && bron ? schatScore(bron) : null; return s == null ? r : {...r, SLEEP_SCORE: s, SCORE_EIGEN: true}; };
    if (id === 'halfjaar') return l.map((r) => vul(r, r)); if (!raw.halfjaar || l.every((r) => r.SLEEP_SCORE != null)) return l; const per = new Map(L.halfjaar.fn({answer: raw.halfjaar}).rows.map((r) => [r.date, r])); return l.map((r) => vul(r, per.get(r.date)));
  };
  const compute = (id) => {
    if (id === 'bedtijden') return {status: 'ok', data: store.get('bedtijden') || []};
    if (L[id]) {
      const refreshing = !!busy[id];
      if (!raw[id]) return {status: failed[id] && !refreshing ? 'error' : 'loading', data: null, refreshing};
      return {status: 'ok', data: metScore(id, L[id].fn({answer: raw[id]}).rows), refreshing};
    }
    if (!C[id]) return {status: 'error', data: null};
    const into = C[id].inputs.map(data), bad = into.find((d) => d.status === 'error') || into.find((d) => d.status === 'loading');
    return bad ? {status: bad.status, data: null} : {status: 'ok', data: bereken(id, into.map((d) => d.data))};
  };
  const data = (id) => {
    if (cache[id]) return cache[id];
    try { return (cache[id] = compute(id)); } catch (e) { console.warn(id, e.message); return (cache[id] = {status: 'error', data: null}); }
  };
  const run = (n) => document.querySelectorAll(`[data-draw="${n}"]`).forEach((el) => { if (!el.closest('[hidden]')) try { D[n](el); } catch (e) { console.error('tekenen ' + n, e); } });
  // Alle grafieken eerst opmeten en dan pas tekenen, zodat de browser de indeling maar één keer hoeft uit te rekenen
  const meet = () => { const m = new Map(); document.querySelectorAll('#app > .page:not([hidden]) .plot').forEach((el) => { if (el.firstElementChild?.matches('svg.chart') && el.clientWidth) m.set(el, [el.clientWidth, el.clientHeight]); }); return m; };
  const paint = () => { queued = false; if (!ready) return; window.tekenbeurten = (window.tekenbeurten || 0) + 1; F.forEach((f) => f()); window.dash.maten = meet(); try { Object.keys(D).forEach(run); } finally { window.dash.maten = null; } notice(); };
  // Kiezen wat je bekijkt verandert de cijfers zelf niet: dan alleen de trendcijfers opnieuw. Een andere dag laat de opgehaalde gegevens staan
  const KIJK = ['metric', 'periode', 'training', 'gewoonte', 'blik', 'verslag', 'afstand', 'sport', 'verga', 'vergb'];
  const vergeet = (p) => { const k = Object.keys(p); if (!k.length || k.some((q) => q !== 'dag' && !KIJK.includes(q))) cache = {}; else if (k.includes('dag')) cache = Object.fromEntries(Object.entries(cache).filter(([id]) => L[id])); else delete cache.trendcijfers; };
  const update = () => { cache = {}; if (!queued) { queued = true; setTimeout(paint, 0); } };
  window.dash = {
    loader: (id, o) => { L[id] = o; }, calc: (id, o) => { C[id] = o; }, data, refresh, params: () => P,
    setParams(p) { Object.assign(P, p); vergeet(p); paint(); }, onData(f) { F.push(f); if (ready) f(); },
    draw(n, f) { if (f) D[n] = f; if (ready) run(n); },
    haal: (naam, wat) => (naam.startsWith('get_') ? tool(naam, wat) : Promise.reject(new Error('alleen lezen'))), profiel: () => store.get('profiel') || {}, bewaard: store.get, bewaar: store.set,
    ruw: (id) => (id === 'bedtijden' ? localStorage.getItem(KEY + id) : raw[id]), // verandert alleen als er echt iets nieuws is
    lader: (id, answer) => L[id].fn({answer}).rows, bereken: (id, ...into) => C[id].fn(...into), eens(id) { if (!busy[id] && !gevraagd[id] && (!raw[id] || store.get('dag:' + id) !== P.end)) { gevraagd[id] = true; refresh(id); } },
  };

  /* ---------- melding als de cijfers niet vers zijn ---------- */
  const notice = () => {
    const el = $('melding'), codes = Object.keys(SOURCES).map((id) => failed[id]).filter(Boolean), t = store.get('tijd');
    const since = t ? ' Je ziet de cijfers van ' + new Intl.DateTimeFormat('nl-NL', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}).format(t) + '.' : '';
    const text = !store.get('sleutel') || !codes.length || Object.values(busy).some(Boolean) ? '' : codes.includes('sleutel') ? 'Je leessleutel werkt niet meer. Vul een nieuwe in bij Uitleg.' + since : (navigator.onLine ? 'OpenAthlete antwoordt niet goed.' : 'Geen internet.') + since;
    el.textContent = text; el.hidden = !text;
  };

  /* ---------- instellingen ---------- */
  const naamVan = {man: 'man', vrouw: 'vrouw'};
  const show = (on) => (window.wissel || ((_, doe) => doe()))(on, () => toon(on));
  const toon = (on) => {
    const p = store.get('profiel') || {}, has = !!store.get('sleutel');
    $('instellingen').hidden = !on; $('app').hidden = on;
    if (!on) { update(); return; }
    $('v-maand').value = p.maand || ''; $('v-jaar').value = p.jaar || ''; $('v-max').value = p.maxHartslag || ''; $('v-sleutel').value = '';
    const jaar = Number(day(0).slice(0, 4)), oa = persoon.uitOpenAthlete(), hart = p.maxHartslag ? null : has && p.jaar ? persoon.maxHart() : null; $('v-jaar').max = jaar - 14; $('v-jaar').min = jaar - 101;
    $('v-geslacht').options[0].textContent = oa ? `Volgens OpenAthlete: ${naamVan[oa]}` : has && persoon.atleet() ? 'Maak een keuze' : 'Volgens OpenAthlete'; $('v-geslacht').value = p.geslacht || '';
    $('v-maxnu').textContent = hart ? `Nu ${hart.v}, uit ${hart.bron}.`.replace('uit schatting', 'een schatting') : 'Leeg: dan geldt de waarde uit OpenAthlete of je hoogste gemeten hartslag, en anders een schatting op je leeftijd.';
    $('v-sleutel').placeholder = has ? 'Opgeslagen, leeg laten om te houden' : 'oa_pat_…';
    const n = store.get('bedtijden'); $('v-stand').textContent = n?.length ? `${n.length} nachten, tot en met ${n[n.length - 1].date}` : 'Nog geen bestand';
    $('v-stappen').open = !has; $('v-terug').hidden = !(has && p.jaar); $('v-wis').hidden = !has; $('v-fout').textContent = ''; window.koppeling?.toon(); scrollTo(0, 0);
  };
  const save = async (e) => {
    e.preventDefault();
    const err = $('v-fout'), go = $('v-opslaan'), token = $('v-sleutel').value.trim(), max = Number($('v-max').value) || null, file = $('v-bestand').files[0];
    err.textContent = ''; go.disabled = true;
    try {
      let nights = null;
      if (file) {
        try { const j = JSON.parse(await file.text()); nights = (Array.isArray(j) ? j : j.rows).filter((r) => /^\d{4}-\d\d-\d\d$/.test(r.date) && /^\d\d:\d\d$/.test(r.bedtime) && /^\d\d:\d\d$/.test(r.wakeTime)).map(({date, bedtime, wakeTime}) => ({date, bedtime, wakeTime})).sort((a, b) => (a.date < b.date ? -1 : 1)); } catch { nights = []; }
        if (!nights.length) throw new Error('In dit bestand staan geen bedtijden.');
      }
      if (!token && !store.get('sleutel')) throw new Error('Vul je leessleutel in.');
      const maand = Number($('v-maand').value), jaar = Number($('v-jaar').value), [nuJ, nuM] = day(0).split('-').map(Number), oud = nuJ - jaar - (nuM < maand ? 1 : 0), keuze = $('v-geslacht').value || null;
      if (oud < 14 || oud > 100) throw new Error('De app werkt voor mensen van 14 tot en met 100 jaar. Controleer je geboortejaar.');
      const extra = window.koppeling?.lees() ?? null;
      if (token) {
        let list;
        try { list = await call('tools/list', {}, token); } catch (x) { throw new Error(x.code === 'sleutel' ? 'OpenAthlete kent deze sleutel niet. Kopieer hem opnieuw.' : 'Geen verbinding met OpenAthlete. Probeer het straks opnieuw.'); }
        if (list.tools.some((t) => t.annotations ? t.annotations.readOnlyHint === false : /^(plan|update|delete|create|log|set|move|send)_/.test(t.name))) throw new Error('Met deze sleutel kan ook iets worden veranderd. Maak er een die alleen mag lezen.');
        if (!keuze) { let a = null; try { const r = await call('tools/call', {name: 'get_athlete_context', arguments: {}}, token); a = r.structuredContent ?? JSON.parse(r.content[0].text); } catch { /* dan vraagt de app het later */ } if (a && !['MALE', 'FEMALE'].includes(a.athlete?.gender)) throw new Error('In OpenAthlete staat niet of je man of vrouw bent. Kies hierboven welke normen voor jou gelden.'); }
        if (!store.set('sleutel', token)) throw new Error('Opslaan lukt niet op dit toestel. Staat privémodus aan?');
      }
      if (!token && !keuze && persoon.atleet() && !persoon.uitOpenAthlete()) throw new Error('Kies hierboven welke normen voor jou gelden.');
      store.set('profiel', {...(store.get('profiel') || {}), maand, jaar, maxHartslag: max, geslacht: keuze});
      if (nights) store.set('bedtijden', nights);
      $('v-bestand').value = ''; await window.koppeling?.bewaar(extra); show(false); refreshAll();
    } catch (x) { err.textContent = x.message; } finally { go.disabled = false; }
  };
  const wipe = () => {
    if (!confirm('Je sleutel, instellingen, dagboek en alle bewaarde cijfers van dit toestel wissen? Maak eerst een reservekopie van je dagboek als je dat wilt houden.')) return;
    Object.keys(localStorage).filter((k) => k.startsWith(KEY)).forEach((k) => localStorage.removeItem(k)); location.reload();
  };

  /* ---------- starten ---------- */
  // Welke dag het is, volgt de tijdzone uit OpenAthlete en anders die van dit toestel
  const day = (shift) => { const f = (timeZone) => new Intl.DateTimeFormat('en-CA', {timeZone, year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(Date.now() + shift * 864e5)); try { return f(raw.atleet?.athlete?.timeZone || undefined); } catch { return f(undefined); } };
  window.dagVan = day;
  const nieuweDag = (haal) => { if (day(0) === P.end) return false; for (const id in gevraagd) delete gevraagd[id]; dash.setParams({start: day(-83), end: day(0), half: day(-183), dag: null, boekdag: null}); if (haal) refreshAll(); return true; };
  addEventListener('DOMContentLoaded', () => {
    for (const id of [...Object.keys(SOURCES), ...Object.keys(LATER)]) raw[id] = store.get('bron:' + id);
    ready = true; nieuweDag();
    // Alleen als er echt iets verschijnt of verdwijnt: nog eens dezelfde waarde zetten telt niet, anders tekent de app eindeloos door
    new MutationObserver((l) => { if (l.some((m) => m.oldValue !== m.target.getAttribute('hidden'))) update(); }).observe($('app'), {attributes: true, attributeOldValue: true, attributeFilter: ['hidden'], subtree: true});
    let w = innerWidth; addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; update(); } });
    $('instelformulier').addEventListener('submit', save); $('v-terug').addEventListener('click', () => show(false)); $('v-wis').addEventListener('click', wipe);
    document.querySelectorAll('[data-instellen]').forEach((b) => b.addEventListener('click', () => show(true)));
    show(!store.get('sleutel') || !dash.profiel().jaar); update(); refreshAll();
    // Weer openen: opnieuw ophalen als het 5 minuten geleden is of als er een nieuwe dag is
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      const nieuw = nieuweDag();
      if (nieuw || Date.now() - (store.get('tijd') || 0) > 3e5) refreshAll();
    });
    addEventListener('online', refreshAll);
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch((e) => console.warn(e.message));
  });
})();
