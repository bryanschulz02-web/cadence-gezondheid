// Extra, alleen voor wie een eigen Garmin-koppeling heeft: hartslag en HRV door de nacht. Zonder koppeling blijft dit onzichtbaar.
(() => {
  const BASIS = (k) => k.adres, $ = (id) => document.getElementById(id), bak = new Map();
  const FOUT = {toegang: 'De toegangscode in de app is anders dan die in Cloudflare.', instellen: 'In Cloudflare ontbreekt nog een sleutel: GARMIN_SLEUTEL of TOEGANG.', sleutel: 'Garmin weigert je sleutel. Misschien is hij verlopen of gewist.', oud: 'Het programma in Cloudflare is nog een oude versie. Zet de nieuwste code uit GitHub erin.', druk: 'Garmin is even te druk. Probeer het over een paar minuten opnieuw.', garmin: 'Garmin antwoordt niet goed. Probeer het later opnieuw.', opslag: 'In Cloudflare ontbreekt nog de opslag met de naam KRACHT.', net: 'Je koppeling is niet bereikbaar. Klopt het adres, en heb je internet?'};
  const instelling = () => { const k = dash.bewaard('koppeling'); return k?.adres && k.code ? k : null; };
  const vraag = async (k, datum, wat = 'nacht') => {
    let r, a; try { r = await fetch(`${BASIS(k)}/${wat}?datum=${datum}`, {headers: {Authorization: 'Bearer ' + k.code}, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(40000)}); a = await r.json(); } catch { throw new Error('net'); }
    if (!r.ok) throw new Error(FOUT[a?.fout] ? a.fout : a?.fout === 'onbekend' && wat !== 'nacht' ? 'oud' : 'garmin');
    if (wat === 'kracht') { if (!Array.isArray(a.trainingen)) throw new Error('garmin'); return a; }
    if (wat === 'nachten') { if (!Array.isArray(a.nachten)) throw new Error('garmin'); return a; }
    if (wat === 'dag') { if (!a.leeg && !['hart', 'batterij', 'momenten'].every((d) => Array.isArray(a[d]))) throw new Error('garmin'); return a; }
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
    instelling, vraag, FOUT,
    toon() { const k = instelling(); weg = false; $('k-adres').value = k?.adres || ''; $('k-code').value = ''; $('k-code').type = 'password'; $('k-code').placeholder = k ? 'Opgeslagen, leeg laten om te houden' : 'Maak een code, of plak die van je andere toestel'; $('k-stand').textContent = k ? 'Er is een koppeling ingesteld.' : ''; $('k-weg').hidden = !k; $('k-cadence').hidden = !k; $('k-deel').open = !!k; },
    // Geeft de nieuwe instelling, of null als er geen koppeling is
    lees() {
      const oud = instelling(), adres = $('k-adres').value.trim().replace(/\/+$/, '').toLowerCase(), code = $('k-code').value.trim() || (weg ? '' : oud?.code || ''); if (!adres && (weg || !$('k-code').value.trim())) return null;
      if (!/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(adres)) throw new Error('Het adres van je Garmin-koppeling klopt niet. Het ziet eruit als https://naam.account.workers.dev.');
      if (!/^[\w-]{32,200}$/.test(code)) throw new Error('Maak een toegangscode voor je Garmin-koppeling, of plak de code van je andere toestel.');
      return {adres, code};
    },
    async bewaar(k) {
      const oud = instelling(); if (JSON.stringify(k) === JSON.stringify(oud)) return; bak.clear(); dash.bewaar('nachten', null); dash.bewaar('dagen', null); dash.bewaar('dagruw', null); dash.bewaar('garminnachten', null); window.dagleeg?.(); dash.bewaar('kracht', null); window.krachtleeg?.(); dash.bewaar('koppeling', k); if (!k) return;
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
    const oud = dash.bewaard('nachten')?.[d]; if (oud && (oud.batterij.length || current !== 'slaap')) { const v = {n: oud, op: Date.now()}; bak.set(d, v); return v; }
    if (current !== 'slaap') return b || null; haal(k, d); return bak.get(d);
  };
  // Buiten de kaart, want een verborgen kaart tekent zichzelf niet
  dash.onData(() => { const uit = !instelling() || !datum(); const b = !uit && current === 'slaap' ? stand() : bak.get(datum()), mis = uit || !!(b && (b.fout || b.n?.leeg)); [[$('nachthartdeel'), uit], [$('nachtlijnen'), mis]].forEach(([el, v]) => { if (el.hidden !== v) el.hidden = v; }); });

  /* ---------- tekenen ---------- */
  let nr = 0;
  const lijn = (el, n, punten, {naam, eenheid, kleur, span, laagste, licht}) => {
    if (punten.length < 5) { el.replaceChildren(h('p', 'muted', `Van deze nacht is geen ${naam} bekend.`)); return; }
    el.replaceChildren(); const v = punten.map((q) => q[1]), sc = scale(v, span), f = frame(el, `${naam} door de nacht: van ${Math.min(...v)} tot ${Math.max(...v)} ${eenheid}`, sc.guides, String), eind = Math.round((n.tot - n.van) / 6e4), x = (t) => f.left + (t / eind) * (f.right - f.left), y = (q) => f.bottom - ((q - sc.min) / (sc.max - sc.min)) * (f.bottom - f.top);
    const klok = (t) => new Date(n.van + (t + n.verschil) * 6e4).toISOString().slice(11, 16);
    sc.guides.forEach((g) => f.svg.append(s('path', {class: 'grid', d: `M${f.left} ${y(g)}H${f.right}`}), s('text', {class: 'axis', x: 0, y: y(g) + 3.5}, String(g))));
    let d = '', begin = 0, vlak = ''; punten.forEach(([t, q], i) => { const los = !i || t - punten[i - 1][0] > 16; if (los && i) vlak += `L${x(punten[i - 1][0]).toFixed(1)} ${f.bottom}L${x(punten[begin][0]).toFixed(1)} ${f.bottom}Z`; if (los) begin = i; const p = (los ? 'M' : 'L') + x(t).toFixed(1) + ' ' + y(q).toFixed(1); d += p; vlak += p; }); vlak += `L${x(punten[punten.length - 1][0]).toFixed(1)} ${f.bottom}L${x(punten[begin][0]).toFixed(1)} ${f.bottom}Z`;
    f.svg.append(s('path', {class: 'streep', d: `M${f.left} ${f.top}V${f.bottom}M${f.right} ${f.top}V${f.bottom}`}));
    if (licht) { // alleen de gekozen fase in kleur, de rest gedimd
      const wv = 'nachtknip' + ++nr, knip = s('clipPath', {id: wv}); licht.l.forEach((q) => { const w = Math.max(1.5, x(q.tot) - x(q.van)); f.svg.append(s('rect', {x: x(q.van), y: f.top, width: w, height: f.bottom - f.top, style: `fill: ${licht.kleur}; fill-opacity: .16`})); knip.append(s('rect', {x: x(q.van), y: 0, width: w, height: f.H})); });
      f.svg.append(knip, s('path', {class: 'lijn', d, style: 'stroke: var(--muted); opacity: .45'})); const g = s('g', {'clip-path': `url(#${wv})`}); g.append(s('path', {class: 'lijn', d, style: `stroke: ${licht.kleur}`})); f.svg.append(g);
    } else f.svg.append(s('path', {class: 'onderlijn', d: vlak, style: `fill: ${kleur}`}), s('path', {class: 'lijn', d, style: `stroke: ${kleur}`}));
    if (laagste) { const [t, q] = punten.reduce((a, b) => (b[1] < a[1] ? b : a)), kant = x(t) > f.right - 60 ? 'end' : x(t) < f.left + 60 ? 'start' : 'middle'; f.svg.append(s('circle', {class: 'punt', cx: x(t), cy: y(q), r: 3.6, style: `stroke: ${kleur}`}), s('text', {class: 'value klein omlijnd', x: x(t) + ({start: 8, end: -8}[kant] || 0), y: Math.min(f.bottom - 3, y(q) + 17), 'text-anchor': kant}, `${q} om ${klok(t)}`)); }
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
  // Slaapfases: eigen schatting, met de totalen per fase van je horloge
  const KLEUR = ['var(--deep)', 'var(--light)', 'var(--rem)', 'var(--awake)']; let fasebak = [], laadt = false;
  const aanNacht = () => !!instelling() && !!datum();
  const fasen = (n) => {
    const r = rows('halfjaar').find((q) => q.date === n.datum), w = rows('metingen').find((q) => q.date === n.datum)?.SLEEP_AWAKE_DURATION, som = r && [r.SLEEP_DEEP_DURATION, r.SLEEP_LIGHT_DURATION, r.SLEEP_REM_DURATION, w ?? 0].map((v) => (v == null ? null : v * 60)), sleutel = JSON.stringify([n.datum, n.van, n.hart.length, n.hrv.length, som]);
    if (fasebak[0] !== sleutel) { let y = null; try { y = som ? schatFasen(n, som) : null; } catch (e) { console.warn('fasen', e.message); } fasebak = [sleutel, y]; } return fasebak[1];
  };
  // Zoals bij WHOOP: tik op een fase en je ziet hem terug in de tijdlijn en in je hartslag. fase null: alles in kleur
  const keuze = {fase: null, tijden: true}, opnieuw = () => { dash.draw('slaapfasen'); dash.draw('nachthart'); dash.draw('fasekies'); dash.draw('fasenoot'); };
  window.nachtkeuze = {
    get fase() { return keuze.fase; }, get tijden() { return keuze.tijden; }, kies(k) { keuze.fase = keuze.fase === k ? null : k; keuze.tijden = true; opnieuw(); },
    // De stukken van de nacht die op het scherm staat, of null zonder koppeling of schatting
    stukken() {
      const b = stand(), n = b?.n && !b.n.leeg ? b.n : null; if (!n) return null;
      if (!fasenKlaar()) { if (!laadt) { laadt = true; laadFasen().then(() => { laadt = false; fasebak = []; opnieuw(); }).catch((e) => { console.warn('fasen', e.message); setTimeout(() => { laadt = false; }, 3e4); }); } return null; }
      const y = fasen(n); if (!y) return null; const eind = Math.round((n.tot - n.van) / 6e4), l = []; y.forEach((k, i) => { const q = l[l.length - 1]; if (q && q.k === k) q.tot = Math.min(eind, 2 * i + 2); else l.push({k, van: 2 * i, tot: Math.min(eind, 2 * i + 2)}); });
      return {eind, l, klok: (m) => new Date(n.van + (m + n.verschil) * 6e4).toISOString().slice(11, 16)};
    },
  };
  dash.draw('fasekies', (el) => {
    const s_ = nachtkeuze.stukken(); el.replaceChildren(); if (!s_) return;
    const groep = h('div', 'segment'); groep.setAttribute('role', 'group'); groep.setAttribute('aria-label', 'Weergave van je fases');
    [['Tijden', true], ['Totalen', false]].forEach(([t_, v]) => { const b = h('button', '', t_); b.type = 'button'; b.setAttribute('aria-pressed', String(keuze.tijden === v)); b.addEventListener('click', () => { keuze.tijden = v; if (!v) keuze.fase = null; opnieuw(); }); groep.append(b); }); el.append(groep);
  });
  // Lukt de schatting niet, dan staat erbij waarom
  const reden = () => {
    const b = stand(), n = b?.n && !b.n.leeg ? b.n : null; if (!n) return ''; if (!fasenKlaar()) return laadt ? '' : 'De berekening van je fases kon niet laden. Heb je internet?';
    const r = rows('halfjaar').find((q) => q.date === n.datum), som = r && [r.SLEEP_DEEP_DURATION, r.SLEEP_LIGHT_DURATION, r.SLEEP_REM_DURATION], duur = (n.tot - n.van) / 6e4, w = (rows('metingen').find((q) => q.date === n.datum)?.SLEEP_AWAKE_DURATION ?? 0) * 60;
    const t = !som || som.some((v) => v == null) ? 'de duur per fase van deze nacht ontbreekt nog in OpenAthlete' : Math.abs(som.reduce((a, v) => a + v * 60, w) - duur) > 20 ? 'de slaaptijden van Garmin en OpenAthlete verschillen te veel' : n.hart.length < duur / 5 ? 'er zijn te weinig hartslagmetingen' : n.hrv.length < duur / 12 ? 'er zijn te weinig HRV-metingen' : 'er ging iets mis in de berekening';
    return `Wanneer je in welke fase zat, kon de app voor deze nacht niet schatten: ${t}.`;
  };
  dash.draw('fasenoot', (el) => { el.textContent = nachtkeuze.stukken() ? 'De tijden zijn een eigen schatting uit je hartslag en HRV. In onze test was dit 81% van de tijd gelijk aan Garmin. Korte momenten wakker mist hij vaak.' : aanNacht() ? reden() : ''; });
  dash.draw('nachthart', (el) => vul(el, true, (n) => { const s_ = nachtkeuze.stukken(), k = s_ ? keuze.fase : null; lijn(el, n, n.hart, {naam: 'hartslag', eenheid: 'bpm', kleur: 'var(--sleep)', span: 20, laagste: k == null, licht: k == null ? null : {kleur: KLEUR[k], l: s_.l.filter((q) => q.k === k)}}); }));
  dash.draw('nachthrv', (el) => vul(el, false, (n) => lijn(el, n, n.hrv, {naam: 'HRV', eenheid: 'ms', kleur: 'var(--recovery)', span: 40})));
  dash.draw('nachtkop', (el) => { const n = goed(), l = n?.[el.dataset.wat] || []; el.textContent = l.length ? `Gemiddeld ${gem(l)} ${el.dataset.wat === 'hrv' ? 'ms' : 'bpm'}` : ''; });
  dash.draw('nachtbatterij', (el) => { const l = goed()?.batterij || [], a = l[0]?.[1], b = l[l.length - 1]?.[1]; el.textContent = l.length > 1 ? `Je Body Battery van Garmin ging van ${a} naar ${b}.` : ''; });
})();
