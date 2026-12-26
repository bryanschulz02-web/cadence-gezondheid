// Motor van de app: haalt gegevens op bij OpenAthlete, bewaart ze op dit toestel en voedt de schermen.
(() => {
  const API = 'https://api.openathlete.org/mcp', KEY = 'cadence-gezondheid:';
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(KEY + k)); } catch { return null; } },
    set(k, v) { try { v == null ? localStorage.removeItem(KEY + k) : localStorage.setItem(KEY + k, JSON.stringify(v)); return true; } catch { return false; } },
  };
  const $ = (id) => document.getElementById(id);
  const L = {}, C = {}, D = {}, P = {}, F = [], raw = {}, busy = {}, failed = {};
  let cache = {}, ready = false, queued = false;

  /* ---------- OpenAthlete ---------- */
  const SOURCES = {
    halfjaar: () => ['get_metrics', {from: P.half, types: ['HRV_LAST_NIGHT_AVG', 'HR_REST', 'VO2MAX', 'SLEEP_DURATION', 'SLEEP_SCORE', 'DAILY_STEPS', 'SLEEP_DEEP_DURATION', 'SLEEP_REM_DURATION', 'SLEEP_LIGHT_DURATION', 'RESPIRATION_RATE_AVG']}],
    metingen: () => ['get_metrics', {types: ['SLEEP_DURATION', 'SLEEP_SCORE', 'HRV_LAST_NIGHT_AVG', 'HR_REST', 'DAILY_STEPS', 'STRESS_AVERAGE', 'HR_MAX', 'SLEEP_AWAKE_DURATION']}],
    stresszones: () => ['get_metrics', {types: ['STRESS_REST_DURATION', 'STRESS_LOW_DURATION', 'STRESS_MEDIUM_DURATION', 'STRESS_HIGH_DURATION']}],
    belasting: () => ['get_training_load', {daily: true, to: P.end}],
    trainingen: () => ['get_activities', {from: P.half, to: P.end, limit: 300}],
    activiteiten: () => ['get_activities', {from: P.start, to: P.end}],
  };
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
    if (busy[id] || !SOURCES[id] || !store.get('sleutel')) return;
    busy[id] = true; update();
    try {
      const answer = await tool(...SOURCES[id]());
      L[id].fn({answer}); // klopt de vorm niet, dan blijven de vorige gegevens staan
      if (!store.get('sleutel')) return;
      raw[id] = answer; failed[id] = null; store.set('bron:' + id, answer); store.set('tijd', Date.now());
    } catch (e) { failed[id] = e.code || 'fout'; console.warn(id, e.message); }
    finally { busy[id] = false; update(); }
  };
  const refreshAll = () => Promise.all(Object.keys(SOURCES).map(refresh));

  /* ---------- gegevens, berekeningen en tekenen ---------- */
  const compute = (id) => {
    if (id === 'bedtijden') return {status: 'ok', data: store.get('bedtijden') || []};
    if (L[id]) {
      const refreshing = !!busy[id];
      if (!raw[id]) return {status: failed[id] && !refreshing ? 'error' : 'loading', data: null, refreshing};
      return {status: 'ok', data: L[id].fn({answer: raw[id]}).rows, refreshing};
    }
    if (!C[id]) return {status: 'error', data: null};
    const into = C[id].inputs.map(data), bad = into.find((d) => d.status === 'error') || into.find((d) => d.status === 'loading');
    return bad ? {status: bad.status, data: null} : {status: 'ok', data: C[id].fn(...into.map((d) => d.data))};
  };
  const data = (id) => {
    if (cache[id]) return cache[id];
    try { return (cache[id] = compute(id)); } catch (e) { console.warn(id, e.message); return (cache[id] = {status: 'error', data: null}); }
  };
  const run = (n) => document.querySelectorAll(`[data-draw="${n}"]`).forEach((el) => { if (!el.closest('[hidden]')) try { D[n](el); } catch (e) { console.error('tekenen ' + n, e); } });
  const paint = () => { queued = false; if (!ready) return; F.forEach((f) => f()); Object.keys(D).forEach(run); notice(); };
  const update = () => { cache = {}; if (!queued) { queued = true; setTimeout(paint, 0); } };
  window.dash = {
    loader: (id, o) => { L[id] = o; }, calc: (id, o) => { C[id] = o; }, data, refresh, params: () => P,
    setParams(p) { Object.assign(P, p); cache = {}; paint(); }, onData(f) { F.push(f); if (ready) f(); },
    draw(n, f) { if (f) D[n] = f; if (ready) run(n); },
    haal: (naam, wat) => (naam.startsWith('get_') ? tool(naam, wat) : Promise.reject(new Error('alleen lezen'))), profiel: () => store.get('profiel') || {},
  };

  /* ---------- melding als de cijfers niet vers zijn ---------- */
  const notice = () => {
    const el = $('melding'), codes = Object.values(failed).filter(Boolean), t = store.get('tijd');
    const since = t ? ' Je ziet de cijfers van ' + new Intl.DateTimeFormat('nl-NL', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}).format(t) + '.' : '';
    const text = !store.get('sleutel') || !codes.length || Object.values(busy).some(Boolean) ? '' : codes.includes('sleutel') ? 'Je leessleutel werkt niet meer. Vul een nieuwe in bij Uitleg.' + since : (navigator.onLine ? 'OpenAthlete antwoordt niet goed.' : 'Geen internet.') + since;
    el.textContent = text; el.hidden = !text;
  };

  /* ---------- instellingen ---------- */
  const show = (on) => (window.wissel || ((_, doe) => doe()))(on, () => toon(on));
  const toon = (on) => {
    const p = store.get('profiel') || {}, has = !!store.get('sleutel');
    $('instellingen').hidden = !on; $('app').hidden = on;
    if (!on) { update(); return; }
    $('v-maand').value = p.maand || ''; $('v-jaar').value = p.jaar || ''; $('v-max').value = p.maxHartslag || ''; $('v-sleutel').value = '';
    $('v-sleutel').placeholder = has ? 'Opgeslagen, leeg laten om te houden' : 'oa_pat_…';
    const n = store.get('bedtijden'); $('v-stand').textContent = n?.length ? `${n.length} nachten, tot en met ${n[n.length - 1].date}` : 'Nog geen bestand';
    $('v-terug').hidden = !(has && p.jaar); $('v-wis').hidden = !has; $('v-fout').textContent = ''; scrollTo(0, 0);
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
      if (token) {
        let list;
        try { list = await call('tools/list', {}, token); } catch (x) { throw new Error(x.code === 'sleutel' ? 'OpenAthlete kent deze sleutel niet. Kopieer hem opnieuw.' : 'Geen verbinding met OpenAthlete. Probeer het straks opnieuw.'); }
        if (list.tools.some((t) => t.annotations ? t.annotations.readOnlyHint === false : /^(plan|update|delete|create|log|set|move|send)_/.test(t.name))) throw new Error('Met deze sleutel kan ook iets worden veranderd. Maak er een die alleen mag lezen.');
        if (!store.set('sleutel', token)) throw new Error('Opslaan lukt niet op dit toestel. Staat privémodus aan?');
      }
      store.set('profiel', {maand: Number($('v-maand').value), jaar: Number($('v-jaar').value), maxHartslag: max});
      if (nights) store.set('bedtijden', nights);
      $('v-bestand').value = ''; show(false); refreshAll();
    } catch (x) { err.textContent = x.message; } finally { go.disabled = false; }
  };
  const wipe = () => {
    if (!confirm('Je sleutel, instellingen en alle bewaarde cijfers van dit toestel wissen?')) return;
    Object.keys(localStorage).filter((k) => k.startsWith(KEY)).forEach((k) => localStorage.removeItem(k)); location.reload();
  };

  /* ---------- starten ---------- */
  const day = (shift) => new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Amsterdam', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(Date.now() + shift * 864e5));
  addEventListener('DOMContentLoaded', () => {
    for (const id in SOURCES) raw[id] = store.get('bron:' + id);
    ready = true;
    new MutationObserver(update).observe($('app'), {attributes: true, attributeFilter: ['hidden'], subtree: true});
    let w = innerWidth; addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; update(); } });
    $('instelformulier').addEventListener('submit', save); $('v-terug').addEventListener('click', () => show(false)); $('v-wis').addEventListener('click', wipe);
    document.querySelectorAll('[data-instellen]').forEach((b) => b.addEventListener('click', () => show(true)));
    show(!store.get('sleutel') || !dash.profiel().jaar); update(); refreshAll();
    // Weer openen: opnieuw ophalen als het 5 minuten geleden is of als er een nieuwe dag is
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      const nieuw = day(0) !== P.end;
      if (nieuw) dash.setParams({start: day(-83), end: day(0), half: day(-183), dag: null});
      if (nieuw || Date.now() - (store.get('tijd') || 0) > 3e5) refreshAll();
    });
    addEventListener('online', refreshAll);
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch((e) => console.warn(e.message));
  });
})();
