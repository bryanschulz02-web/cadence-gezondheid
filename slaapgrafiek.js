// Leest slaapfases met tijden uit Apple Gezondheid, via een opdracht op de iPhone die ze naar het klembord kopieert.
// Eén regel per fase: waarde ; begin ; eind   bijvoorbeeld   Diep ; 2026-12-25T01:12:00+01:00 ; 2026-12-25T01:40:00+01:00
(() => {
  const SLEUTEL = 'cadence-gezondheid:', lees = (k) => { try { return JSON.parse(localStorage.getItem(SLEUTEL + k)); } catch { return null; } };
  const NAAM = [[/rem/i, 'rem'], [/core|kern|light|licht/i, 'light'], [/deep|diep/i, 'deep'], [/awake|wakker/i, 'awake']];
  const MAAND = {jan: 0, feb: 1, mrt: 2, maa: 2, mar: 2, apr: 3, mei: 4, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, okt: 9, oct: 9, nov: 10, dec: 11};
  const tijd = (t) => {
    t = t.trim(); let m = /^(\d{4}-\d\d-\d\d)[T ](\d\d:\d\d(?::\d\d)?)\s*(Z|[+-]\d\d:?\d\d)?$/.exec(t);
    if (m) return Date.parse(m[1] + 'T' + m[2] + (m[3] ? m[3].replace(/^([+-]\d\d)(\d\d)$/, '$1:$2') : ''));
    m = /(\d{1,2})\s+([a-z]{3})[a-z]*\.?,?\s+(\d{4})\D+(\d{1,2})[:.](\d\d)(?:[:.](\d\d))?\s*$/i.exec(t);
    return m && m[2].toLowerCase() in MAAND ? new Date(+m[3], MAAND[m[2].toLowerCase()], +m[1], +m[4], +m[5], +(m[6] || 0)).getTime() : NaN;
  };
  const twee = (n) => String(n).padStart(2, '0'), klok = (ms) => { const d = new Date(ms); return twee(d.getHours()) + ':' + twee(d.getMinutes()); };
  const dagVan = (ms) => { const d = new Date(ms); return d.getFullYear() + '-' + twee(d.getMonth() + 1) + '-' + twee(d.getDate()); };
  // Tekst naar nachten: {date: [[fase, begin, eind], ...]}, tijden in milliseconden
  const ontleed = (tekst) => {
    let zonderFase = 0; const stuk = [];
    for (const regel of tekst.split(/\r?\n/)) {
      const d = regel.split(/[;|\t]/); if (d.length < 3) continue;
      const a = tijd(d[1]), b = tijd(d[2]), f = NAAM.find(([r]) => r.test(d[0]))?.[1];
      if (!(b > a) || b - a > 864e5) continue;
      f ? stuk.push([f, a, b]) : zonderFase++;
    }
    stuk.sort((x, y) => x[1] - y[1] || y[2] - x[2]);
    const groepen = []; let eind = -Infinity;
    for (const [f, a, b] of stuk) {
      if (a - eind > 2 * 36e5) { groepen.push([]); eind = -Infinity; }
      const g = groepen[groepen.length - 1], van = Math.max(a, eind); if (b <= van) continue; // twee bronnen over dezelfde tijd: één keer tellen
      const v = g[g.length - 1];
      if (v && van - v[2] > 0 && van - v[2] < 18e4) v[2] = van; else if (v && van > v[2]) g.push(['awake', v[2], van]);
      v && v[0] === f && v[2] === van ? (v[2] = b) : g.push([f, van, b]); eind = b;
    }
    const nachten = {}, duur = (g) => g[g.length - 1][2] - g[0][1];
    for (const g of groepen) { if (!g.length || duur(g) < 2 * 36e5) continue; const d = dagVan(g[g.length - 1][2]); if (!nachten[d] || duur(g) > duur(nachten[d])) nachten[d] = g; }
    return {nachten, zonderFase, fases: stuk.length};
  };
  const bewaar = (nachten) => {
    const alles = {...(lees('fasen') || {}), ...nachten}, houd = Object.keys(alles).sort().slice(-60);
    localStorage.setItem(SLEUTEL + 'fasen', JSON.stringify(Object.fromEntries(houd.map((d) => [d, alles[d]]))));
    const bed = new Map((lees('bedtijden') || []).map((r) => [r.date, r]));
    for (const [date, g] of Object.entries(nachten)) { const s = g.filter((q) => q[0] !== 'awake'); if (s.length) bed.set(date, {date, bedtime: klok(s[0][1]), wakeTime: klok(s[s.length - 1][2])}); }
    localStorage.setItem(SLEUTEL + 'bedtijden', JSON.stringify([...bed.values()].sort((a, b) => (a.date < b.date ? -1 : 1))));
  };
  const nacht = () => { const d = rows('laatsteNacht')[0]?.date; return {date: d, g: d && lees('fasen')?.[d]}; };
  const TAAL = {awake: 'wakker', rem: 'REM', light: 'licht', deep: 'diep'}, som = (g, f) => g.filter((q) => q[0] === f).reduce((t, q) => t + (q[2] - q[1]) / 6e4, 0);
  const uur = (m) => Math.floor(Math.round(m) / 60) + ':' + twee(Math.round(m) % 60);
  dash.draw('slaapgrafiek', (el) => {
    const {g} = nacht(); if (!g) { el.replaceChildren(); return; }
    Charts.stages(el, {label: 'Slaapfases door de nacht: ' + ['awake', 'rem', 'light', 'deep'].map((f) => TAAL[f] + ' ' + uur(som(g, f))).join(', '), segments: g.map(([f, a, b]) => [f, (b - a) / 6e4])});
    const assen = h('div', 'nachtas', h('span', 'muted', klok(g[0][1])), h('span', 'muted', klok((g[0][1] + g[g.length - 1][2]) / 2)), h('span', 'muted', klok(g[g.length - 1][2]))); el.append(assen);
  });
  // Klopt Gezondheid met de totalen van Garmin? Zo niet, dan zeggen we dat
  dash.draw('slaapcheck', (el) => {
    const {date, g} = nacht(), r = rows('halfjaar').find((q) => q.date === date); if (!g || !r) { el.textContent = ''; return; }
    const anders = [['rem', r.SLEEP_REM_DURATION], ['light', r.SLEEP_LIGHT_DURATION], ['deep', r.SLEEP_DEEP_DURATION]].filter(([f, v]) => v != null && Math.abs(som(g, f) - v * 60) > 12);
    el.textContent = anders.length ? 'Gezondheid wijkt af van Garmin bij ' + anders.map(([f, v]) => `${TAAL[f]} (${uur(som(g, f))} tegen ${uur(v * 60)})`).join(', ') + '.' : '';
  });
  let uitkomst = '';
  dash.draw('plakstand', (el) => { const {date, g} = nacht(); el.textContent = uitkomst || (g || !date ? '' : 'Van deze nacht zijn de fases nog niet geplakt.'); });
  const verwerk = (tekst) => {
    const {nachten, zonderFase, fases} = ontleed(tekst || ''), n = Object.keys(nachten).sort();
    if (n.length) { bewaar(nachten); uitkomst = n.length === 1 ? `Nacht van ${when(n[0])} toegevoegd.` : `${n.length} nachten toegevoegd, tot en met ${when(n[n.length - 1])}.`; }
    else uitkomst = zonderFase ? 'Je slaap staat erin, maar zonder fases. Garmin geeft ze dan niet door aan Gezondheid.' : fases ? 'Er staat geen hele nacht in.' : 'Dit is geen slaapdata. Draai eerst de opdracht op je iPhone.';
    dash.setParams({}); return n.length > 0;
  };
  window.plakNacht = verwerk;
  addEventListener('DOMContentLoaded', () => {
    const vak = document.getElementById('plakvak'), veld = document.getElementById('plakveld');
    document.getElementById('plakknop').addEventListener('click', async () => {
      try { verwerk(await navigator.clipboard.readText()); } catch { vak.classList.add('open'); veld.focus(); }
    });
    veld.addEventListener('input', () => { if (veld.value.trim()) { if (verwerk(veld.value)) vak.classList.remove('open'); veld.value = ''; } });
  });
})();
