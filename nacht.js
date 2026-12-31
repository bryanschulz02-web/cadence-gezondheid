// Extra, alleen voor wie een eigen Garmin-koppeling heeft: hartslag en HRV door de nacht. Zonder koppeling blijft dit onzichtbaar.
(() => {
  const BASIS = (k) => k.adres, $ = (id) => document.getElementById(id), bak = new Map();
  const FOUT = {toegang: 'De toegangscode in de app is anders dan die in Cloudflare.', instellen: 'In Cloudflare ontbreekt nog een sleutel: GARMIN_SLEUTEL of TOEGANG.', sleutel: 'Garmin weigert je sleutel. Misschien is hij verlopen of gewist.', druk: 'Garmin is even te druk. Probeer het over een paar minuten opnieuw.', garmin: 'Garmin antwoordt niet goed. Probeer het later opnieuw.', net: 'Je koppeling is niet bereikbaar. Klopt het adres, en heb je internet?'};
  const instelling = () => { const k = dash.bewaard('koppeling'); return k?.adres && k.code ? k : null; };
  const vraag = async (k, datum) => {
    let r, a; try { r = await fetch(`${BASIS(k)}/nacht?datum=${datum}`, {headers: {Authorization: 'Bearer ' + k.code}, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(40000)}); a = await r.json(); } catch { throw new Error('net'); }
    if (!r.ok) throw new Error(FOUT[a?.fout] ? a.fout : 'garmin');
    if (!a.leeg && !['hart', 'hrv', 'batterij'].every((d) => Array.isArray(a[d]))) throw new Error('garmin'); return a;
  };

  /* ---------- instellingen ---------- */
  let weg = false;
  const nieuweCode = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
  const kopieer = async () => {
    const v = $('k-code').value || dash.bewaard('koppeling')?.code; if (!v) { $('k-stand').textContent = 'Er is nog geen code. Maak er eerst een.'; return; }
    try { await navigator.clipboard.writeText(v); $('k-stand').textContent = 'De code staat op je klembord. Plak hem in Cloudflare als geheim met de naam TOEGANG.'; } catch { $('k-code').value = v; $('k-code').type = 'text'; $('k-code').select(); $('k-stand').textContent = 'Kopieer de code hierboven zelf.'; }
  };
  window.koppeling = {
    toon() { const k = instelling(); weg = false; $('k-adres').value = k?.adres || ''; $('k-code').value = ''; $('k-code').type = 'password'; $('k-code').placeholder = k ? 'Opgeslagen, leeg laten om te houden' : 'Maak een code, of plak die van je andere toestel'; $('k-stand').textContent = k ? 'Er is een koppeling ingesteld.' : ''; $('k-weg').hidden = !k; $('k-deel').open = !!k; },
    // Geeft de nieuwe instelling, of null als er geen koppeling is
    lees() {
      const oud = instelling(), adres = $('k-adres').value.trim().replace(/\/+$/, '').toLowerCase(), code = $('k-code').value.trim() || (weg ? '' : oud?.code || ''); if (!adres && (weg || !$('k-code').value.trim())) return null;
      if (!/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(adres)) throw new Error('Het adres van je Garmin-koppeling klopt niet. Het ziet eruit als https://naam.account.workers.dev.');
      if (!/^[\w-]{32,200}$/.test(code)) throw new Error('Maak een toegangscode voor je Garmin-koppeling, of plak de code van je andere toestel.');
      return {adres, code};
    },
    async bewaar(k) {
      const oud = instelling(); if (JSON.stringify(k) === JSON.stringify(oud)) return; bak.clear(); dash.bewaar('nachten', null); dash.bewaar('koppeling', k); if (!k) return;
      try { await vraag(k, dagVan(0)); } catch (e) { throw new Error('Opgeslagen, maar de Garmin-koppeling werkt nog niet. ' + FOUT[e.message]); }
    },
  };
  $('k-maak').addEventListener('click', () => { const h_ = instelling() || $('k-code').value; if (h_ && !confirm('Een nieuwe code maken? De oude werkt dan niet meer zodra je de nieuwe in Cloudflare zet, ook niet op je andere toestellen.')) return; $('k-code').value = nieuweCode(); kopieer(); });
  $('k-kopieer').addEventListener('click', kopieer);
  $('k-weg').addEventListener('click', () => { weg = true; $('k-adres').value = ''; $('k-code').value = ''; $('k-code').placeholder = ''; $('k-stand').textContent = 'De koppeling wordt weggehaald als je op Opslaan drukt.'; });

  /* ---------- ophalen: één nacht, en alleen als je hem bekijkt ---------- */
  const datum = () => rows('laatsteNacht')[0]?.date;
  const haal = async (k, d) => {
    bak.set(d, {laadt: true});
    try {
      const n = await vraag(k, d); bak.set(d, {n, op: Date.now()});
      // Een volledige nacht verandert niet meer. De laatste veertien blijven op dit toestel
      if (!n.leeg && n.compleet) dash.bewaar('nachten', Object.fromEntries(Object.entries({...(dash.bewaard('nachten') || {}), [d]: n}).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, 14)));
    } catch (e) { console.warn('nacht', e.message); bak.set(d, {fout: e.message, op: Date.now()}); }
    dash.setParams({});
  };
  const stand = () => {
    const k = instelling(), d = datum(); if (!k || !d) return null; const b = bak.get(d); if (b && (b.laadt || b.fout || !b.n.leeg && b.n.compleet || Date.now() - b.op < 6e5)) return b;
    const oud = dash.bewaard('nachten')?.[d]; if (oud) { const v = {n: oud, op: Date.now()}; bak.set(d, v); return v; }
    if (current !== 'slaap') return b || null; haal(k, d); return bak.get(d);
  };
  // Buiten de kaart, want een verborgen kaart tekent zichzelf niet
  dash.onData(() => { const el = $('nachtlijnen'), uit = !instelling() || !datum(); if (el.hidden !== uit) el.hidden = uit; if (!uit && current === 'slaap') stand(); });

  /* ---------- tekenen ---------- */
  const lijn = (el, n, punten, {naam, eenheid, kleur, span, laagste}) => {
    if (punten.length < 5) { el.replaceChildren(h('p', 'muted', `Van deze nacht is geen ${naam} bekend.`)); return; }
    el.replaceChildren(); const v = punten.map((q) => q[1]), sc = scale(v, span), f = frame(el, `${naam} door de nacht: van ${Math.min(...v)} tot ${Math.max(...v)} ${eenheid}`, sc.guides, String), eind = Math.round((n.tot - n.van) / 6e4), x = (t) => f.left + (t / eind) * (f.right - f.left), y = (q) => f.bottom - ((q - sc.min) / (sc.max - sc.min)) * (f.bottom - f.top);
    const klok = (t) => new Date(n.van + (t + n.verschil) * 6e4).toISOString().slice(11, 16);
    sc.guides.forEach((g) => f.svg.append(s('path', {class: 'grid', d: `M${f.left} ${y(g)}H${f.right}`}), s('text', {class: 'axis', x: 0, y: y(g) + 3.5}, String(g))));
    let d = '', begin = 0, vlak = ''; punten.forEach(([t, q], i) => { const los = !i || t - punten[i - 1][0] > 16; if (los && i) vlak += `L${x(punten[i - 1][0]).toFixed(1)} ${f.bottom}L${x(punten[begin][0]).toFixed(1)} ${f.bottom}Z`; if (los) begin = i; const p = (los ? 'M' : 'L') + x(t).toFixed(1) + ' ' + y(q).toFixed(1); d += p; vlak += p; }); vlak += `L${x(punten[punten.length - 1][0]).toFixed(1)} ${f.bottom}L${x(punten[begin][0]).toFixed(1)} ${f.bottom}Z`;
    f.svg.append(s('path', {class: 'onderlijn', d: vlak, style: `fill: ${kleur}`}), s('path', {class: 'lijn', d, style: `stroke: ${kleur}`}));
    if (laagste) { const [t, q] = punten.reduce((a, b) => (b[1] < a[1] ? b : a)), kant = x(t) > f.right - 60 ? 'end' : x(t) < f.left + 60 ? 'start' : 'middle'; f.svg.append(s('circle', {class: 'punt', cx: x(t), cy: y(q), r: 3.6, style: `stroke: ${kleur}`}), s('text', {class: 'value klein omlijnd', x: x(t), y: Math.min(f.bottom - 3, y(q) + 17), 'text-anchor': kant}, `${q} om ${klok(t)}`)); }
    // Hele uren die niet tegen begin of eind aan staan
    f.svg.append(s('text', {x: f.left, y: f.H - 6}, klok(0)), s('text', {x: f.right, y: f.H - 6, 'text-anchor': 'end'}, klok(eind)));
    const stap = eind / 60 > 5 ? 120 : 60, eerste = 60 - (Number(klok(0).slice(3)) % 60); for (let t = eerste; t < eind; t += 60) { if (Number(klok(t).slice(0, 2)) % (stap / 60) || x(t) - f.left < 52 || f.right - x(t) < 52) continue; f.svg.append(s('text', {x: x(t), y: f.H - 6, 'text-anchor': 'middle'}, klok(t))); }
    probe(el, f, punten.map((q) => x(q[0])), (i) => [klok(punten[i][0]), `${punten[i][1]} ${eenheid}`]);
  };
  const vul = (el, eerste, doe) => {
    const b = stand(); el.closest('.nachtdeel').classList.toggle('leeg', !eerste && !!b && !b.laadt && !!(b.fout || b.n.leeg)); if (!b || b.laadt) { el.replaceChildren(h('p', 'muted', 'Laden…')); return; }
    if (b.fout || b.n.leeg) { if (!eerste) { el.replaceChildren(); return; } const knop = h('button', 'knop', 'Opnieuw proberen'); knop.type = 'button'; knop.addEventListener('click', () => { bak.delete(datum()); dash.setParams({}); }); el.replaceChildren(h('p', 'muted', b.fout ? FOUT[b.fout] : 'Garmin heeft deze nacht nog niet.'), knop); return; }
    doe(b.n);
  };
  const goed = () => { const b = stand(); return b?.n && !b.n.leeg ? b.n : null; }, gem = (l) => Math.round(l.reduce((a, q) => a + q[1], 0) / l.length);
  dash.draw('nachthart', (el) => vul(el, true, (n) => lijn(el, n, n.hart, {naam: 'hartslag', eenheid: 'bpm', kleur: 'var(--sleep)', span: 20, laagste: true})));
  dash.draw('nachthrv', (el) => vul(el, false, (n) => lijn(el, n, n.hrv, {naam: 'HRV', eenheid: 'ms', kleur: 'var(--recovery)', span: 40})));
  dash.draw('nachtkop', (el) => { const n = goed(), l = n?.[el.dataset.wat] || []; el.textContent = l.length ? `Gemiddeld ${gem(l)} ${el.dataset.wat === 'hrv' ? 'ms' : 'bpm'}` : ''; });
  dash.draw('nachtbatterij', (el) => { const l = goed()?.batterij || [], a = l[0]?.[1], b = l[l.length - 1]?.[1]; el.textContent = l.length > 1 ? `Je Body Battery van Garmin ging van ${a} naar ${b}.` : ''; });
})();
