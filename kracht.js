// Extra, alleen met een eigen koppeling: krachttraining uit Cadence. Sets, herhalingen en gewicht tellen mee in je belasting.
(() => {
  const DAGEN = 90, klem = (v, a, b) => Math.max(a, Math.min(b, v)), $ = (id) => document.getElementById(id), F0 = (v) => F.d0.format(v);
  let bezig = false, wacht = 0, bak = null, fout = null;
  const aan = () => !!window.koppeling?.instelling(), bewaard = () => (aan() ? dash.bewaard('kracht') : null);
  window.krachtleeg = () => { bak = null; wacht = 0; fout = null; };

  /* ---------- ophalen ---------- */
  const haal = async () => {
    const k = window.koppeling?.instelling(); if (bezig || !k || document.hidden || Date.now() < wacht || !dash.params().end) return; bezig = true;
    try {
      const a = await koppeling.vraag(k, dagVan(0), 'kracht'); if (koppeling.instelling()?.code !== k.code) return;
      fout = null; wacht = Date.now() + 6e5; const l = a.trainingen; if (JSON.stringify(l) !== JSON.stringify(dash.bewaard('kracht') || [])) { dash.bewaar('kracht', l.length ? l : null); bak = null; dash.setParams({}); }
    } catch (e) { fout = e.message; wacht = Date.now() + (e.message === 'oud' || e.message === 'opslag' ? 36e5 : 6e5); console.warn('kracht', e.message); } finally { bezig = false; }
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (!fout) wacht = Math.min(wacht, Date.now() + 2000); setTimeout(haal, 2500); } });

  /* ---------- spierbelasting: eigen schatting ---------- */
  // Per set: herhalingen x deel van je maximum x hoe dicht je bij je maximum zat. Je maximum komt uit je beste set van 90 dagen (Epley).
  // Zonder gewicht, zoals bij pull-ups, telt je hoogste aantal herhalingen. Eigen ijking: 18 sets van 8 dicht bij je beste is ongeveer 125, net als een uur trainen dat als een 8 tot 9 voelt
  const epley = (kg, n) => (n <= 1 ? kg : kg * (1 + n / 30));
  const setlast = (kg, n, top) => { const i = klem(epley(kg, 1) / top, 0, 1), kan = i >= 1 ? 1 : 30 * (1 / i - 1); return n * i * (klem(10 - (kan - n), 1, 10) / 9); };
  const reken = () => {
    if (bak) return bak; bak = new Map(); const top = {}, l = [...(bewaard() || [])].sort((a, b) => (a.d < b.d ? -1 : 1));
    for (const t of l) {
      const oef = t.oef.map((o) => {
        const sets = o.s.map(([kg, n]) => [kg > 0 ? kg : 0, Math.min(30, n)]).filter((q) => q[1] > 0), naam = o.n.toLowerCase().trim();
        const maxVan = (los) => { const h = (top[naam + los] ??= []), nu = Math.max(0, ...sets.filter((q) => (q[0] === 0) === los).map(([kg, n]) => epley(kg || 1, n))); if (nu) h.push([t.d, nu]); return Math.max(0, ...h.filter((q) => Date.parse(t.d) - Date.parse(q[0]) <= DAGEN * 864e5).map((q) => q[1])); };
        const gewicht = maxVan(false), los = maxVan(true);
        return {naam: o.n, sets: o.s, last: sets.reduce((a, [kg, n]) => a + setlast(kg || 1, n, kg ? gewicht : los), 0)};
      });
      const s = oef.flatMap((o) => o.sets); bak.set(t.d, {dag: t.d, min: t.min ?? null, oef, last: Math.min(220, oef.reduce((a, o) => a + o.last, 0)), volume: s.reduce((a, [kg, n]) => a + kg * n, 0), sets: s.length, reps: s.reduce((a, q) => a + q[1], 0)});
    }
    return bak;
  };
  const vanDag = (d) => (aan() ? reken().get(d) || null : null);
  // Krachttrainingen van je horloge op die dag, elke training één keer
  const gemeten = (d) => { const l = [], q = dash.data('trainingen'); if (q.status !== 'ok') return null; q.data.filter((r) => r.date === d && isKracht(r)).forEach((r) => { if (!l.some((e) => Math.abs(Date.parse(e.start) - Date.parse(r.start)) <= 6e5)) l.push(r); }); return l; };
  // Wat je logde wordt verdeeld over de trainingen van die dag, naar duur
  window.krachtlast = (r) => { const k = vanDag(r.date), l = k && gemeten(r.date); if (!l?.length) return null; const som = l.reduce((a, q) => a + (q.movingMinutes || 0), 0), zelf = l.find((q) => Math.abs(Date.parse(q.start) - Date.parse(r.start)) <= 6e5); return k.last * (som ? (zelf?.movingMinutes || 0) / som : 1 / l.length); };
  window.krachtlos = (d) => { const k = vanDag(d), l = k && gemeten(d); return l && !l.length ? k.last : 0; }; // wel gelogd, niet gemeten
  window.krachtvolume = (d) => vanDag(d)?.volume || null;

  /* ---------- tekenen ---------- */
  const setzin = (l) => { const delen = []; l.forEach(([kg, n]) => { const v = delen[delen.length - 1]; if (v && v.kg === kg && v.n === n) v.x++; else delen.push({kg, n, x: 1}); }); return delen.map((q) => `${q.x} × ${q.n}` + (q.kg ? ` met ${F.d1.format(q.kg).replace(/,0$/, '')} kg` : '')).join(', '); };
  const blok = (el, k, hart) => {
    const feiten = [['Volume', k.volume ? F0(k.volume) : null, 'kg'], ['Sets', k.sets, ''], ['Herhalingen', F0(k.reps), ''], ['Trainingstijd', k.min, 'min']].filter((q) => q[1] != null), eerder = [...reken().values()].filter((q) => q.dag < k.dag && Date.parse(k.dag) - Date.parse(q.dag) <= 42 * 864e5 && q.volume), gem = eerder.length >= 3 ? eerder.reduce((a, q) => a + q.volume, 0) / eerder.length : null;
    const kind = [h('div', 'feiten', ...feiten.map(([n, v, e]) => h('div', '', h('span', 'muted', n), number(String(v), e))))];
    if (gem && k.volume) { const p = Math.round(100 * (k.volume / gem - 1)); kind.push(h('p', 'muted', Math.abs(p) < 5 ? 'Ongeveer je normale volume van de laatste zes weken.' : `${Math.abs(p)}% ${p > 0 ? 'meer' : 'minder'} volume dan je gemiddelde training van de laatste zes weken.`)); }
    if (hart != null) { const tot = Math.max(hart, k.last), spier = Math.round((100 * (tot - Math.min(hart, tot))) / (tot || 1)); [['Hart', 100 - spier, 'var(--strain)'], ['Spieren', spier, 'var(--rem)']].forEach(([n, p, c]) => { const b = h('span', 'zonebalk', h('i')); b.firstChild.style.cssText = `width: ${p}%; background: ${c}`; kind.push(h('div', 'zone', h('span', 'label', n), h('span', 'number', String(p), h('small', '', '%')), b)); }); }
    k.oef.forEach((o) => kind.push(h('div', 'oefening', h('span', '', o.naam), h('span', 'muted', setzin(o.sets)))));
    el.replaceChildren(...kind);
  };
  const NOOT = 'Uit je logboek in Cadence. De spierbelasting is een eigen schatting: herhalingen, gewicht en hoe dicht je bij je maximum zat.';
  const gekozen = () => rows('activiteiten').find((r) => r.eventId === dash.params().training);
  const laatste = () => { const d = dash.params().dag || dash.params().end; return [...reken().values()].filter((q) => q.dag <= d && Date.parse(d) - Date.parse(q.dag) < 14 * 864e5).pop() || null; };
  dash.draw('krachttraining', (el) => { const r = gekozen(), k = r && isKracht(r) && vanDag(r.date); if (!k) return; const l = gemeten(r.date) || []; blok(el, k, l.length === 1 ? r.load || 0 : null); el.append(h('p', 'muted', NOOT + (l.length > 1 ? ' Je deed deze dag meer krachttrainingen; dit is alles samen.' : ''))); });
  dash.draw('krachtdag', (el) => { const k = aan() && laatste(); if (!k) return; const l = gemeten(k.dag); blok(el, k, l?.length ? l.reduce((a, r) => a + (r.load || 0), 0) : null); el.append(h('p', 'muted', NOOT + (l && !l.length ? ' Je horloge heeft op deze dag geen krachttraining gemeten; daarom telt alleen wat je logde.' : ''))); });
  dash.draw('krachtdatum', (el) => { const k = aan() && laatste(); el.textContent = k ? when(k.dag, {weekday: 'long', day: 'numeric', month: 'long'}) : ''; });
  dash.onData(() => {
    const r = gekozen(); [[$('krachttrainingkaart'), !(r && isKracht(r) && vanDag(r.date))], [$('krachtdagkaart'), !(aan() && laatste())], [$('w-volume'), !(aan() && reken().size)]].forEach(([el, v]) => { if (el && el.hidden !== v) el.hidden = v; });
    setTimeout(haal, 0);
  });

  /* ---------- instellingen: Cadence koppelen ---------- */
  $('k-cadence').addEventListener('click', async () => {
    const k = window.koppeling?.instelling(), zeg = (t) => { $('k-stand').textContent = t; }; if (!k) { zeg('Sla eerst je koppeling op.'); return; }
    try { await navigator.clipboard.writeText(`cadence:${k.adres}#${k.code}`); zeg('De koppelcode staat op je klembord. Plak hem in Cadence bij Info, Gezondheidsapp. Deel hem met niemand.'); } catch { zeg('Kopiëren lukt niet op dit toestel.'); }
  });
})();
