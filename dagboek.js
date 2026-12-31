// Dagboek: per dag korte ja/nee-vragen, en wat die met je herstel van de nacht erna doen. Antwoorden staan alleen op dit toestel.
(() => {
  /* ---------- vragen ---------- */
  // id: [naam, vraag, woorden om op te zoeken, extra]. aantal: vervolgvraag met een getal; tijd: vervolgvraag met een tijdstip; los: niet iets wat je zelf kiest
  const SOORTEN = {
    'Eten en drinken': {
      alcohol: ['Alcohol', 'Heb je alcohol gedronken?', 'bier wijn drank borrel', {aantal: ['Hoeveel glazen?', 20]}],
      cafeine: ['Cafeïne na 14:00', 'Had je na 14:00 nog cafeïne?', 'koffie cola energy thee pre-workout', {tijd: 'Hoe laat de laatste?'}],
      laateten: ['Laat gegeten', 'Heb je in de 2 uur voor het slapen gegeten?', 'snack avondeten late maaltijd', {}],
      water: ['Genoeg gedronken', 'Heb je genoeg water gedronken?', 'hydratatie vocht', {}],
      eiwit: ['Genoeg eiwit', 'Heb je je eiwitdoel gehaald?', 'proteine shake kwark', {}],
      genoeg: ['Genoeg gegeten', 'Heb je genoeg gegeten voor je dag?', 'calorieen kcal honger tekort', {}],
      groente: ['Groente en fruit', 'Heb je genoeg groente en fruit gegeten?', 'gezond vezels', {}],
      suiker: ['Veel suiker', 'Heb je veel zoets gegeten?', 'snoep chocola koek', {}],
      buitendeur: ['Buiten de deur gegeten', 'Heb je buiten de deur gegeten of iets besteld?', 'restaurant afhaal takeaway', {}],
    },
    'Slaap en avond': {
      scherm: ['Scherm in bed', 'Heb je in bed nog op een scherm gekeken?', 'telefoon tv laptop tiktok blauw licht', {}],
      lezen: ['Gelezen in bed', 'Heb je in bed gelezen?', 'boek', {}],
      donker: ['Donkere kamer', 'Was je slaapkamer helemaal donker?', 'licht gordijn slaapmasker', {}],
      koel: ['Koele kamer', 'Was je slaapkamer koel?', 'raam warm temperatuur', {}],
      oordoppen: ['Oordoppen', 'Sliep je met oordoppen?', 'geluid', {}],
      samen: ['Bed gedeeld', 'Deelde je je bed?', 'partner', {}],
      eigenbed: ['Eigen bed', 'Sliep je in je eigen bed?', 'hotel logeren', {}],
      dutje: ['Dutje', 'Heb je overdag geslapen?', 'powernap middagslaap', {}],
      zonlicht: ['Ochtendlicht', 'Was je in het eerste uur na het opstaan buiten?', 'zon daglicht wandelen', {}],
    },
    'Leven en werk': {
      stress: ['Veel stress', 'Had je een stressvolle dag?', 'spanning druk', {los: 1}],
      laatwerk: ['Laat gewerkt', 'Heb je \'s avonds nog gewerkt of gestudeerd?', 'school leren overwerk', {}],
      vrienden: ['Tijd met anderen', 'Was je met vrienden of familie?', 'sociaal', {}],
      uit: ['Uitgegaan', 'Ben je uitgegaan?', 'feest stappen kroeg', {}],
      buiten: ['Buiten geweest', 'Was je minstens een uur buiten?', 'natuur wandelen', {}],
      reizen: ['Lang gereisd', 'Heb je lang gereisd?', 'auto trein vliegen jetlag', {los: 1}],
      seks: ['Seks', 'Had je seks?', 'intiem', {}],
      roken: ['Nicotine', 'Heb je nicotine gebruikt?', 'roken vape sigaret snus', {}],
    },
    'Herstel': {
      rekken: ['Rekken', 'Heb je gerekt of mobiliteit gedaan?', 'stretchen foamroller yoga', {}],
      sauna: ['Sauna', 'Ben je in de sauna geweest?', 'warmte', {aantal: ['Hoeveel minuten?', 90, 5]}],
      ijsbad: ['IJsbad', 'Heb je een ijsbad genomen?', 'kou koud water', {}],
      kouddouche: ['Koude douche', 'Heb je koud gedoucht?', 'kou', {}],
      warmdouche: ['Warm bad of douche', 'Nam je voor het slapen een warm bad of warme douche?', 'avond', {}],
      massage: ['Massage', 'Heb je een massage gehad?', 'massagegun fysio', {}],
      ademen: ['Ademoefening', 'Heb je een ademoefening gedaan?', 'ademhaling breathwork', {}],
      meditatie: ['Meditatie', 'Heb je gemediteerd?', 'mindfulness rust', {aantal: ['Hoeveel minuten?', 90, 5]}],
    },
    'Hoe je je voelde': {
      ziek: ['Ziek of niet lekker', 'Voelde je je ziek of niet lekker?', 'verkouden griep koorts', {los: 1}],
      energie: ['Veel energie', 'Had je veel energie?', 'fit', {los: 1}],
      spierpijn: ['Spierpijn', 'Had je flinke spierpijn?', 'doms', {los: 1}],
      hoofdpijn: ['Hoofdpijn', 'Had je hoofdpijn?', 'migraine', {los: 1}],
      somber: ['Somber', 'Voelde je je somber?', 'stemming verdrietig', {los: 1}],
      blessure: ['Last van een blessure', 'Had je last van een blessure?', 'pijn pijntje', {los: 1}],
    },
    'Supplementen en medicijnen': {
      creatine: ['Creatine', 'Heb je creatine genomen?', '', {}],
      magnesium: ['Magnesium', 'Heb je magnesium genomen?', '', {}],
      melatonine: ['Melatonine', 'Heb je melatonine genomen?', '', {los: 1}],
      vitamined: ['Vitamine D', 'Heb je vitamine D genomen?', '', {}],
      omega: ['Omega 3', 'Heb je omega 3 genomen?', 'visolie', {}],
      medicijn: ['Medicijn', 'Heb je een medicijn genomen?', 'pijnstiller ibuprofen paracetamol', {los: 1}],
    },
  };
  const VAST = new Map(Object.entries(SOORTEN).flatMap(([soort, l]) => Object.entries(l).map(([id, [naam, vraag, zoek, x]]) => [id, {id, naam, vraag, zoek, soort, ...x}])));
  const BEGIN = ['alcohol', 'cafeine', 'laateten', 'scherm', 'stress', 'ziek'], NODIG = 5, VENSTER = 90, TERUG = 14;

  /* ---------- bewaren ---------- */
  const isDag = (d) => /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d)), kort = (t, n) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
  // Alleen wat klopt komt binnen, ook uit een reservekopie
  const schoon = (b) => {
    const eigen = (Array.isArray(b?.eigen) ? b.eigen : []).filter((q) => /^e\d{1,15}$/.test(q?.id) && kort(q.naam, 40)).slice(0, 60).map((q) => ({id: q.id, naam: kort(q.naam, 40), aantal: !!q.aantal})), kan = new Set([...VAST.keys(), ...eigen.map((q) => q.id)]), dagen = {};
    for (const [d, l] of Object.entries(b?.dagen || {})) {
      if (!isDag(d) || !l || typeof l !== 'object') continue; const r = {};
      for (const [id, q] of Object.entries(l)) if (kan.has(id) && typeof q?.a === 'boolean') { r[id] = {a: q.a}; if (q.a && Number.isFinite(q.n) && q.n > 0 && q.n < 1000) r[id].n = q.n; if (q.a && /^([01]\d|2[0-3]):[0-5]\d$/.test(q.t)) r[id].t = q.t; }
      if (Object.keys(r).length) dagen[d] = r;
    }
    return {v: 1, vragen: Array.isArray(b?.vragen) ? [...new Set(b.vragen)].filter((id) => kan.has(id)) : [...BEGIN], eigen, dagen, vanzelf: b?.vanzelf !== false};
  };
  let boek = schoon(dash.bewaard('dagboek')), versie = 0, fout = '';
  const bewaar = () => { versie++; fout = dash.bewaar('dagboek', boek) ? '' : 'Bewaren lukt niet op dit toestel. Er is te weinig ruimte of privémodus staat aan.'; teken(); };
  const vraag = (id) => { const e = boek.eigen.find((q) => q.id === id); return e ? {id, naam: e.naam, vraag: e.naam + '?', zoek: '', soort: 'Eigen vragen', ...(e.aantal ? {aantal: ['Hoeveel?', 99]} : {})} : VAST.get(id); };
  const gekozen = () => boek.vragen.map(vraag).filter(Boolean);

  /* ---------- dagen ---------- */
  const plus = (d, n) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10), nu = () => dash.params().end, dag = () => { const d = dash.params().boekdag; return d && d <= nu() && d > plus(nu(), -TERUG) ? d : nu(); };
  const geteld = (d) => { const l = boek.dagen[d] || {}; return boek.vragen.filter((id) => l[id]).length; }, ingevuld = (d) => Object.keys(boek.dagen[d] || {}).length > 0;
  const naam = (d) => (d === nu() ? 'Vandaag' : d === plus(nu(), -1) ? 'Gisteren' : when(d, {weekday: 'long', day: 'numeric', month: 'long'}));
  const vrag = (n) => n + (n === 1 ? ' vraag' : ' vragen');

  /* ---------- invloed op je herstel ---------- */
  // Uit je metingen, zonder dat je iets invult. Sleutel is de dag waarop het gebeurde; het herstel is dat van de ochtend erna.
  const METING = {
    slaap7: {get naam() { return `Minstens ${persoon.slaapMin()} uur geslapen`; }, uitleg: 'Nachten met genoeg uren tegenover kortere nachten. Slaap telt zelf voor 15% mee in je herstel, dus een deel van dit verschil zit al in de score.'},
    laatbed: {naam: 'Later naar bed', uitleg: 'Nachten waarin je minstens 45 minuten later naar bed ging dan je middelste bedtijd van deze periode.'},
    zwaar: {naam: 'Zware dag', uitleg: 'Dagen met een belasting van 14 of hoger tegenover lichtere dagen.'},
    avond: {naam: 'Training na 20:00', uitleg: 'Trainingsdagen met een start na 20:00 tegenover dagen waarop je eerder trainde. Rustdagen tellen niet mee.'},
    stappen: {get naam() { return F.d0.format(persoon.stapDoel()) + ' stappen of meer'; }, uitleg: 'Dagen waarop je je stappendoel haalde tegenover dagen met minder.'},
    hoogstress: {naam: 'Meer dan een uur hoge stress', uitleg: 'Dagen met samen meer dan 60 minuten in de hoge stresszone van je horloge.'},
  };
  const uitMeting = (nacht) => {
    const u = Object.fromEntries(Object.keys(METING).map((k) => [k, {}])), min = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)), bed = new Map();
    for (const r of rows('bedtijden')) bed.set(r.date, r.bedtime);
    const stappen = new Map(), last = new Map(rows('belasting').map((r) => [r.date, r.load])), vanaf = plus(nu(), -VENSTER);
    for (const [d, r] of nacht) { if (r.SLEEP_DURATION != null) u.slaap7[plus(d, -1)] = {a: r.SLEEP_DURATION >= persoon.slaapMin()}; if (r.bedtime) bed.set(d, r.bedtime); if (r.DAILY_STEPS != null) stappen.set(d, r.DAILY_STEPS); }
    const laat = [...bed].filter(([d, t]) => t && d > vanaf).map(([d, t]) => [d, (min(t) + 720) % 1440]), op = laat.map((q) => q[1]).sort((a, b) => a - b), midden = op[Math.floor(op.length / 2)];
    laat.forEach(([d, m]) => { u.laatbed[plus(d, -1)] = {a: m >= midden + 45}; });
    for (const [d, load] of last) if (d > vanaf && stappen.has(d)) { const v = belastingVan(d, load, stappen.get(d)); if (v != null) u.zwaar[d] = {a: v >= 14}; }
    for (const [d, n] of stappen) u.stappen[d] = {a: n >= persoon.stapDoel()};
    for (const r of rows('trainingen')) if (r.start) u.avond[r.date] = {a: !!u.avond[r.date]?.a || Number(r.start.slice(11, 13)) >= 20};
    for (const r of rows('stresszones')) u.hoogstress[r.date] = {a: r.hoog > 60};
    return u;
  };
  const gem = (l) => l.reduce((a, v) => a + v, 0) / l.length;
  // Verschil tussen twee groepen, met de marge waarbinnen het toeval kan zijn (95%, Welch)
  const verschil = (x, y) => {
    const v = (l) => { const g = gem(l); return l.reduce((a, q) => a + (q - g) ** 2, 0) / (l.length - 1) / l.length; }, a = v(x), b = v(y), se = Math.sqrt(a + b), df = se ? (a + b) ** 2 / (a ** 2 / (x.length - 1) + b ** 2 / (y.length - 1)) : 1e9;
    return {d: gem(x) - gem(y), marge: (1.96 + 3.3 / df) * se};
  };
  const reken = (id, log, nacht, wie) => {
    const vanaf = plus(nu(), -VENSTER), p = [];
    for (const [d, q] of Object.entries(log)) { const r = d >= vanaf && nacht.get(plus(d, 1)); if (r && r.herstel != null) p.push({...q, dag: d, r}); }
    const ja = p.filter((q) => q.a), nee = p.filter((q) => !q.a), u = {id, ...wie, log, paren: p, ja: ja.length, nee: nee.length, stand: 'weinig'};
    if (ja.length < NODIG || nee.length < NODIG) return u;
    const van = (l, k) => l.map((q) => q.r[k]).filter((v) => v != null), h = verschil(van(ja, 'herstel'), van(nee, 'herstel'));
    Object.assign(u, h, {stand: Math.abs(h.d) < 3 || Math.abs(h.d) < h.marge ? 'gelijk' : h.d > 0 ? 'helpt' : 'remt'});
    u.meer = [['herstel', 'Herstel', 'd0', '%'], ['HRV_LAST_NIGHT_AVG', 'HRV', 'd0', 'ms'], ['HR_REST', 'Rusthartslag', 'd1', 'bpm'], ['SLEEP_DURATION', 'Slaap', 'uur', 'uur']].map(([k, n, fmt, e]) => { const x = van(ja, k), y = van(nee, k); return x.length && y.length ? [n, fmt, e, gem(x), gem(y)] : null; }).filter(Boolean);
    // Vervolgvraag: weinig tegenover veel, of vroeg tegenover laat, als er van allebei genoeg dagen zijn
    const g = (q) => (q.t ? Number(q.t.slice(0, 2)) * 60 + Number(q.t.slice(3)) : q.n), l = ja.filter((q) => g(q) != null).sort((a, b) => g(a) - g(b)), grens = l.length && g(l[Math.floor(l.length / 2)]), laag = l.filter((q) => g(q) < grens), hoog = l.filter((q) => g(q) >= grens);
    if (laag.length >= NODIG && hoog.length >= NODIG) { const t = hoog[0].t; u.deel = [[t ? 'Voor ' + t : 'Minder dan ' + grens, laag.length, gem(van(laag, 'herstel'))], [t ? 'Vanaf ' + t : grens + ' of meer', hoog.length, gem(van(hoog, 'herstel'))]]; }
    return u;
  };
  let geheugen = [];
  const invloed = () => {
    const bron = ['halfjaar', 'belasting', 'trainingen', 'stresszones', 'bedtijden'].map((id) => dash.ruw(id)), sleutel = [versie, nu(), JSON.stringify(dash.profiel()), ...bron];
    if (geheugen.length && sleutel.every((v, i) => v === geheugen[0][i])) return geheugen[1];
    const half = rows('halfjaar'), nacht = new Map(half.map((r, i) => [r.date, {...r, herstel: herstelVan(half, i)}])), uit = [];
    if (half.length) {
      const ids = new Set([...boek.vragen, ...Object.values(boek.dagen).flatMap((l) => Object.keys(l))]);
      for (const id of ids) { const v = vraag(id); if (v) uit.push(reken(id, Object.fromEntries(Object.entries(boek.dagen).filter(([, l]) => l[id]).map(([d, l]) => [d, l[id]])), nacht, {naam: v.naam, los: v.los, dagboek: true})); }
      // Bijna altijd hetzelfde antwoord op twee vragen: dan is niet te zeggen welke van de twee het doet
      const klaar = uit.filter((u) => u.stand !== 'weinig');
      klaar.forEach((u, i) => klaar.slice(i + 1).forEach((v) => { const s = u.paren.filter((q) => v.log[q.dag]), n = s.filter((q) => v.log[q.dag].a === q.a).length; if (s.length >= 10 && n / s.length >= 0.9) { (u.samen ||= []).push(v.naam); (v.samen ||= []).push(u.naam); } }));
      const m = uitMeting(nacht); for (const id in METING) { const u = reken(id, m[id], nacht, {...METING[id], los: true}); if (u.paren.length) uit.push(u); }
    }
    uit.forEach((u) => { if (u.samen) u.stand = 'gelijk'; }); uit.sort((a, b) => Math.abs(b.d || 0) - Math.abs(a.d || 0));
    geheugen = [sleutel, uit]; return uit;
  };
  const KLEUR = {helpt: 'var(--action)', remt: 'var(--oranje)', gelijk: 'var(--muted)', weinig: 'var(--muted)'};
  const punten = (u) => { const n = Math.abs(Math.round(u.d)); return n + (n === 1 ? ' punt ' : ' punten ') + (u.d > 0 ? 'hoger' : 'lager'); };
  const keer = (u) => (u.dagboek ? `${u.ja} keer ja, ${u.nee} keer nee` : `${u.ja} van ${u.ja + u.nee} dagen, uit je metingen`);

  /* ---------- schermen ---------- */
  const knop = (cls, naamvan, f, ...in_) => { const b = h('button', cls, ...in_); b.type = 'button'; if (naamvan) b.setAttribute('aria-label', naamvan); b.addEventListener('click', f); return b; };
  const antwoord = (d, id, q) => { const l = {...(boek.dagen[d] || {})}; if (q) l[id] = q; else delete l[id]; if (Object.keys(l).length) boek.dagen[d] = l; else delete boek.dagen[d]; bewaar(); };
  const cel = (d, link) => {
    const a = h('a', 'dagcel' + (ingevuld(d) ? ' vol' : '') + (d === nu() ? ' nu' : ''), h('span', 'muted', weekday(d).slice(0, 2)), h('span', 'stip', ingevuld(d) ? icon('vink') : String(Number(d.slice(8))))); naar(a, 'dagboek', {boekdag: d});
    a.setAttribute('aria-label', naam(d) + (ingevuld(d) ? ', ingevuld' : ', nog leeg')); if (!link && d === dag()) a.setAttribute('aria-current', 'date'); return a;
  };
  const week = (eind) => Array.from({length: 7}, (_, i) => plus(eind, i - 6));

  dash.draw('boekkop', (el) => {
    const d = dag(), terug = Math.round((Date.parse(nu()) - Date.parse(d)) / DAY), stap = (n, w, i, uit) => { const b = knop('tap', w, () => { dash.params().boekdag = plus(d, n); teken(); }, icon(i)); b.disabled = uit; return b; };
    const had = document.activeElement?.closest?.('[data-draw=boekkop]') === el && document.activeElement.getAttribute('aria-label');
    el.replaceChildren(h('div', 'blik', stap(-1, 'Dag eerder', 'links', terug >= TERUG - 1), h('h2', 'card-title', naam(d)), stap(1, 'Dag later', 'rechts', !terug)), h('div', 'dagrij', ...week(plus(nu(), -7 * Math.floor(terug / 7))).map((q) => cel(q))));
    if (had) [...el.querySelectorAll('button, a')].find((b) => b.getAttribute('aria-label') === had)?.focus();
  });
  // Rijen blijven staan en krijgen alleen een nieuwe stand, zodat een knop onder je vinger niet wordt vervangen
  dash.draw('boekvragen', (el) => {
    const d = dag(), l = gekozen(), sleutel = d + l.map((v) => v.id + v.naam).join();
    if (el.dataset.sleutel !== sleutel) {
      el.dataset.sleutel = sleutel;
      el.replaceChildren(...l.map((v) => {
        const nu_ = () => boek.dagen[d]?.[v.id], kies = (a) => knop('', null, () => antwoord(d, v.id, nu_()?.a === a ? null : {a}), a ? 'Ja' : 'Nee'), nee = kies(false), ja = kies(true), r = h('div', 'vraag', h('span', 'vtekst', v.vraag), h('div', 'janee', nee, ja)); r.setAttribute('role', 'group'); r.setAttribute('aria-label', v.vraag);
        let zet = () => {}, extra = null;
        if (v.aantal) {
          const [t, max, per = 1] = v.aantal, getal = h('span', 'number', ''), doe = (n) => () => { const w = Math.max(0, Math.min(max, (nu_()?.n || 0) + n)); antwoord(d, v.id, w ? {a: true, n: w} : {a: true}); }, min = knop('tap', 'Minder', doe(-per), icon('min')), meer = knop('tap', 'Meer', doe(per), icon('plus')); getal.setAttribute('aria-live', 'polite');
          extra = h('div', 'vervolg', h('span', 'muted', t), h('div', 'teller', min, getal, meer)); zet = (q) => { getal.textContent = q?.n || '–'; min.disabled = !q?.n; meer.disabled = q?.n >= max; };
        } else if (v.tijd) {
          const i = h('input', 'tijd'); i.type = 'time'; i.setAttribute('aria-label', v.tijd); i.addEventListener('change', () => { if (nu_()?.a) antwoord(d, v.id, i.value ? {a: true, t: i.value} : {a: true}); });
          extra = h('div', 'vervolg', h('span', 'muted', v.tijd), i); zet = (q) => { if (document.activeElement !== i) i.value = q?.t || ''; };
        }
        if (extra) r.append(extra);
        r.stand = () => { const q = nu_(); nee.setAttribute('aria-pressed', q?.a === false); ja.setAttribute('aria-pressed', q?.a === true); if (extra) extra.hidden = !q?.a; zet(q); };
        return r;
      }));
      if (!l.length) el.replaceChildren(h('p', 'muted', 'Je hebt nog geen vragen gekozen. Kies ze hieronder.'));
    }
    [...el.children].forEach((r) => r.stand?.());
  });
  dash.draw('boekvoet', (el) => {
    const d = dag(), n = geteld(d), m = gekozen().length, open_ = m - n; if (!m) { el.replaceChildren(); return; }
    const tekst = fout || (open_ ? `${n} van ${vrag(m)} beantwoord. Wat je tikt, is meteen bewaard.` : `Alles ingevuld. ${d === nu() ? 'Dit telt mee zodra je herstel van morgen bekend is.' : 'Dit telt mee bij je herstel van de ochtend erna.'}`);
    let p = el.querySelector('p'), b = el.querySelector('button');
    if (!p) { p = h('p', 'muted'); p.setAttribute('role', 'status'); b = knop('knop', null, () => { const q = dag(), l = {...(boek.dagen[q] || {})}; gekozen().forEach((v) => { l[v.id] ||= {a: false}; }); boek.dagen[q] = l; bewaar(); }, 'De rest was nee'); el.replaceChildren(b, p); }
    if (p.textContent !== tekst) p.textContent = tekst; p.classList.toggle('fout', !!fout); b.hidden = !open_ || d === nu(); // vandaag kan er nog van alles gebeuren
  });

  /* vragen kiezen */
  const zoek = document.getElementById('boekzoek'), plat = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  dash.draw('vragenlijst', (el) => {
    const t = plat(zoek.value.trim()), alles = [...boek.eigen.map((q) => vraag(q.id)), ...VAST.values()], hit = alles.filter((v) => !t || t.split(' ').every((w) => plat([v.naam, v.vraag, v.zoek, v.soort].join(' ')).includes(w))), sleutel = t + '|' + alles.length;
    if (el.dataset.sleutel !== sleutel) {
      el.dataset.sleutel = sleutel;
      el.replaceChildren(...[...new Set(hit.map((v) => v.soort))].map((soort) => h('section', 'card list', h('h2', 'label lijstkop', soort), ...hit.filter((v) => v.soort === soort).map((v) => {
        const i = h('input'); i.type = 'checkbox'; i.value = v.id; i.addEventListener('change', () => { boek.vragen = i.checked ? [...boek.vragen, v.id] : boek.vragen.filter((q) => q !== v.id); bewaar(); });
        return h('label', 'row keuze', h('span', '', v.naam, h('span', 'muted', v.vraag)), i);
      }))));
      if (!hit.length) el.replaceChildren(h('p', 'muted leegzoek', 'Niets gevonden. Voeg hieronder je eigen vraag toe.'));
    }
    all('input', el).forEach((i) => { i.checked = boek.vragen.includes(i.value); });
  });
  dash.draw('vragental', (el) => { const n = gekozen().length; el.textContent = fout || vrag(n) + ' gekozen.' + (n > 10 ? ' Meer dan 10 is veel: dan houd je het minder makkelijk vol.' : ' Houd het op hoogstens 10.') + ' Antwoorden op een vraag die je uitzet, blijven bewaard.'; });
  dash.draw('vanzelf', (el) => { el.checked = boek.vanzelf; });
  zoek.addEventListener('input', () => dash.draw('vragenlijst'));
  document.querySelector('[data-draw=vanzelf]').addEventListener('change', (e) => { boek.vanzelf = e.target.checked; bewaar(); });
  document.getElementById('eigenvraag').addEventListener('submit', (e) => {
    e.preventDefault(); const i = document.getElementById('eigennaam'), n = kort(i.value, 40).replace(/\?+$/, ''), m = document.getElementById('eigenmelding'), g = document.getElementById('eigenaantal');
    const er = n && [...VAST.values(), ...boek.eigen].find((q) => plat(q.naam) === plat(n));
    if (!n || er) { m.textContent = er ? '"' + er.naam + '" staat al in de lijst.' : 'Vul eerst een naam in.'; return; }
    const id = 'e' + Date.now(); boek.eigen.push({id, naam: n, aantal: g.checked}); boek.vragen.push(id); i.value = ''; g.checked = false; i.blur(); zoek.value = ''; bewaar(); if (!fout) m.textContent = '"' + n + '" staat bij je vragen.';
  });
  /* reservekopie */
  const kopie = document.getElementById('kopiemelding');
  document.getElementById('kopiebewaar').addEventListener('click', async () => {
    const f = new File([JSON.stringify({soort: 'cadence-dagboek', ...boek})], 'dagboek-' + nu() + '.json', {type: 'application/json'});
    try { if (telefoonDeelt(f)) { await navigator.share({files: [f]}); kopie.textContent = 'Klaar.'; return; } } catch (x) { if (x.name === 'AbortError') return; }
    const a = h('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); kopie.textContent = 'De reservekopie staat bij je downloads.';
  });
  const telefoonDeelt = (f) => matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({files: [f]});
  document.getElementById('kopieterug').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const j = JSON.parse(await f.text()); if (j?.soort !== 'cadence-dagboek') throw 0; const b = schoon(j), n = Object.keys(b.dagen).length;
      // Samenvoegen: wat al op dit toestel staat, gaat voor
      const eigen = [...boek.eigen, ...b.eigen.filter((q) => !boek.eigen.some((r) => r.id === q.id))], dagen = {...b.dagen}; for (const d in boek.dagen) dagen[d] = {...(b.dagen[d] || {}), ...boek.dagen[d]};
      boek = schoon({...boek, eigen, dagen, vragen: [...boek.vragen, ...b.vragen]}); bewaar(); if (!fout) kopie.textContent = `${n} ${n === 1 ? 'dag' : 'dagen'} teruggezet. Wat hier al stond, is niet veranderd.`;
    } catch { kopie.textContent = 'Dit is geen reservekopie van je dagboek.'; }
    e.target.value = '';
  });

  /* invloed */
  const balk = (u) => { const b = h('span', 'ibalk'), i = h('i'), w = Math.min(50, (Math.abs(u.d) / 30) * 50); i.style.cssText = `width: ${w}%; ${u.d > 0 ? 'left: 50%' : 'right: 50%'}; background: ${KLEUR[u.stand]}`; b.append(i); return b; };
  const rij = (u) => {
    const a = naar(h('a', 'row invloedrij ' + u.stand, h('span', '', u.naam, h('span', 'muted', u.samen ? 'Valt bijna altijd samen met ' + u.samen.join(' en ') : u.stand === 'weinig' ? `Ja ${Math.min(NODIG, u.ja)} van ${NODIG}, nee ${Math.min(NODIG, u.nee)} van ${NODIG}` : keer(u)))), 'gewoonte', {gewoonte: u.id});
    if (u.d != null && !u.samen) { const n = h('span', 'number', F.s0.format(Math.round(u.d))); n.style.color = KLEUR[u.stand]; a.append(n, icon('rechts'), balk(u)); } else a.append(icon('rechts'));
    return a;
  };
  const klaarvoor = (el) => { const st = dash.data('halfjaar').status; if (st === 'ok') return true; if (st === 'error') el.replaceChildren(h('p', 'muted', 'Je herstel kon niet laden.')); return false; };
  dash.draw('invloed', (el) => {
    if (!klaarvoor(el)) return; const l = invloed(), blok = (kop, uitleg, q) => (q.length ? h('section', 'card list', h('h2', 'label lijstkop', kop), uitleg ? h('p', 'muted lijstuitleg', uitleg) : '', ...q.map(rij)) : ''), van = (s) => l.filter((u) => u.stand === s);
    el.replaceChildren(...[blok('Helpt je herstel', '', van('helpt')), blok('Remt je herstel', '', van('remt')), blok('Geen duidelijk verschil', 'Het verschil is te klein, of het kan nog toeval zijn.', van('gelijk')), blok('Nog te weinig dagen', `Vanaf ${NODIG} keer ja en ${NODIG} keer nee in ${VENSTER} dagen.`, van('weinig'))].filter(Boolean));
    if (!l.length) el.replaceChildren(h('section', 'card', h('p', 'muted', 'Nog te weinig data.')));
  });
  const kop = () => { const l = invloed().filter((u) => u.stand === 'helpt' || u.stand === 'remt'), eigen = l.filter((u) => u.dagboek); return eigen[0] || l[0]; };
  dash.draw('invloedtop', (el) => { if (!klaarvoor(el)) return; const l = invloed().filter((u) => u.stand === 'helpt' || u.stand === 'remt').slice(0, 3); el.replaceChildren(h('div', 'card-head lijsthoofd', h('h2', 'label', 'Wat je herstel beïnvloedt'), naar(h('a', 'more', 'Alles ', icon('rechts')), 'invloed')), ...(l.length ? l.map(rij) : [h('p', 'muted lijstuitleg', 'Nog geen duidelijk verschil gevonden. Vul je dagboek in, dan komt er meer om te vergelijken.')])); });

  /* één gewoonte */
  const kies = () => invloed().find((u) => u.id === dash.params().gewoonte);
  dash.draw('gewoontekop', (el) => {
    if (!klaarvoor(el)) return; const u = kies(), toon = (n, aan) => { document.querySelector(`[data-draw=${n}]`).closest('.card').hidden = !aan; };
    toon('gewoontecijfers', u?.meer); toon('gewoontetip', u && u.stand !== 'weinig'); // hier, want in een verborgen kaart wordt niet getekend
    if (!u) { el.replaceChildren(h('p', 'muted', 'Hier is nog niets over bekend.')); return; }
    const uit = [h('h2', 'card-title', u.naam)];
    if (u.stand === 'weinig') {
      const mist = [u.ja < NODIG ? `${NODIG - u.ja} keer ${u.dagboek ? 'ja' : 'wel'}` : '', u.nee < NODIG ? `${NODIG - u.nee} keer ${u.dagboek ? 'nee' : 'niet'}` : ''].filter(Boolean).join(' en ');
      uit.push(h('p', 'izin', `Nog ${mist} nodig.`), h('div', 'nodigtel', ...[['Ja', u.ja], ['Nee', u.nee]].map(([n, v]) => { const m = h('div', '', h('span', 'muted', n), h('span', 'vakjes', ...Array.from({length: NODIG}, (_, i) => h('i', i < v ? 'vol' : '')))); return m; })), h('p', 'muted', `Alleen dagen waarvan je herstel de ochtend erna bekend is tellen mee, over de laatste ${VENSTER} dagen.`));
    } else {
      const g = h('p', 'number big', F.s0.format(Math.round(u.d)), h('small', '', Math.abs(Math.round(u.d)) === 1 ? ' punt' : ' punten')); g.style.color = KLEUR[u.stand]; const [, , , ja, nee] = u.meer[0], maat = Math.abs(u.d) >= 10 ? 'Groot' : Math.abs(u.d) >= 6 ? 'Duidelijk' : 'Klein', s = h('div', 'ischaal'), m = h('i'); m.style.left = Math.max(3, Math.min(97, 50 + (u.d / 30) * 50)) + '%'; s.append(m);
      uit.push(g, h('p', 'izin', u.stand === 'gelijk' ? (u.samen ? `Je antwoord is bijna altijd hetzelfde als bij ${u.samen.join(' en ')}. Daarom is niet te zeggen wat van de twee het doet.` : `Je herstel was gemiddeld ${punten(u)}, maar dat kan toeval zijn.`) : `${maat} verschil: je herstel was de ochtend erna gemiddeld ${punten(u)}.`), s, h('div', 'ischaalnamen', h('span', 'muted', 'Remt'), h('span', 'muted', 'Geen verschil'), h('span', 'muted', 'Helpt')),
        h('p', 'muted', `Gemiddeld ${F.d0.format(ja)} bij ja (${u.ja} ${u.ja === 1 ? 'dag' : 'dagen'}) en ${F.d0.format(nee)} bij nee (${u.nee} dagen).`));
    }
    if (u.uitleg) uit.push(h('p', 'muted', u.uitleg)); el.replaceChildren(...uit);
  });
  dash.draw('gewoontecijfers', (el) => {
    const u = kies(); if (!u?.meer) return;
    el.replaceChildren(h('div', 'vgl kop', h('span', ''), h('span', 'muted', 'Ja'), h('span', 'muted', 'Nee')), ...u.meer.map(([n, fmt, e, a, b]) => h('div', 'vgl', h('span', '', n, h('span', 'muted', e === '%' ? 'van 100' : e)), h('span', 'number', F[fmt].format(a)), h('span', 'number', F[fmt].format(b)))),
      ...(u.deel ? [h('p', 'label deelkop', 'Herstel per hoeveelheid'), ...u.deel.map(([n, k, v]) => h('div', 'vgl', h('span', '', n, h('span', 'muted', k + ' dagen')), h('span', ''), h('span', 'number', F.d0.format(v))))] : []));
    const dk = el.querySelector('.deelkop'); if (dk && u.deel[0][0].startsWith('Voor')) dk.textContent = 'Herstel per tijdstip';
  });
  let blad = 0, bladvan = null;
  dash.draw('gewoontedagen', (el) => {
    const u = kies(); if (!u) { el.replaceChildren(); return; } if (bladvan !== u.id) { blad = 0; bladvan = u.id; }
    const e = new Date(nu() + 'T00:00:00Z'), maand = (n) => { const d = new Date(Date.UTC(e.getUTCFullYear(), e.getUTCMonth() - n, 1)), j = d.getUTCFullYear(), m = d.getUTCMonth(), dagen = new Date(Date.UTC(j, m + 1, 0)).getUTCDate(), begin = (d.getUTCDay() + 6) % 7; let ja = 0, nee = 0;
      const v = Array.from({length: dagen}, (_, i) => { const q = u.log[new Date(Date.UTC(j, m, i + 1)).toISOString().slice(0, 10)]; if (q) q.a ? ja++ : nee++; return h('i', q ? (q.a ? 'ja' : 'nee') : ''); }); if (v[0]) v[0].style.gridColumnStart = begin + 1;
      const r = h('div', 'mdagen', ...v); r.setAttribute('role', 'img'); r.setAttribute('aria-label', `${when(d.toISOString().slice(0, 10), {month: 'long', year: 'numeric'})}: ${ja} keer ja, ${nee} keer nee`); return h('div', 'maand', h('span', 'muted', when(d.toISOString().slice(0, 10), {month: 'short'})), r); };
    const stap = (n, w, i, uit) => { const b = knop('tap', w, () => { blad += n; dash.draw('gewoontedagen'); }, icon(i)); b.disabled = uit; return b; };
    el.replaceChildren(h('div', 'blik', stap(1, 'Eerdere maanden', 'links', blad >= 3), h('span', 'label', blad ? `${blad * 3} maanden terug` : 'Laatste 3 maanden'), stap(-1, 'Latere maanden', 'rechts', !blad)), h('div', 'maanden', ...[2, 1, 0].map((n) => maand(blad * 3 + n))), h('p', 'muted zoneuitleg mleg', h('span', '', h('i', 'ja'), 'Ja'), h('span', '', h('i', 'nee'), 'Nee'), h('span', '', h('i', ''), 'Niet bekend')));
  });
  dash.draw('gewoontetip', (el) => {
    const u = kies(); if (!u) return;
    el.replaceChildren(h('p', 'muted', 'Dit is een verband en geen bewijs. Op zulke dagen kan ook iets anders spelen, zoals een korte nacht of een zware training.'), ...(u.los || u.stand === 'gelijk' ? [] : [h('p', 'muted', u.stand === 'remt' ? 'Wil je het beter weten? Laat het twee weken weg en kijk of je herstel verandert.' : 'Wil je het beter weten? Wissel dagen met en zonder af, dan wordt de vergelijking eerlijker.')]));
  });

  /* Home */
  dash.draw('boekkaart', (el) => {
    const gisteren = plus(nu(), -1), d = ingevuld(gisteren) ? nu() : gisteren, n = geteld(d), m = gekozen().length, k = dash.data('halfjaar').status === 'ok' ? kop() : null;
    const invul = naar(h('a', 'row boekvraag', h('span', '', d === nu() ? 'Vandaag bijhouden' : 'Hoe was gisteren?', h('span', 'muted', n ? `${n} van ${vrag(m)} beantwoord` : vrag(m) + (d === nu() ? '' : ', zo klaar'))), icon('rechts')), 'dagboek', {boekdag: d}); if (d !== nu()) invul.classList.add('open');
    el.replaceChildren(h('div', 'dagrij', ...week(nu()).map((q) => cel(q, true))), invul, naar(h('a', 'row', h('span', '', 'Invloed op je herstel', h('span', 'muted', k ? `${k.naam}: ${punten(k)}` : 'Zie wat je herstel helpt of remt')), icon('rechts')), 'invloed'));
  });
  const teken = () => ['boekkop', 'boekvragen', 'boekvoet', 'vragenlijst', 'vragental', 'vanzelf', 'boekkaart', 'invloed', 'invloedtop', 'gewoontekop', 'gewoontecijfers', 'gewoontedagen', 'gewoontetip'].forEach((n) => dash.draw(n));

  // 's Ochtends één keer vanzelf open voor gisteren: pas als je nacht binnen is, je het dagboek al gebruikt en je nog niets anders doet
  let sinds = Date.now(), geraakt = false;
  addEventListener('pointerdown', () => { geraakt = true; }, true);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { sinds = Date.now(); geraakt = false; } });
  dash.onData(() => {
    const g = plus(nu(), -1); if (!boek.vanzelf || geraakt || document.hidden || Date.now() - sinds > 1e4 || current !== 'home' || document.getElementById('app').hidden || !Object.keys(boek.dagen).length || ingevuld(g) || dash.bewaard('dagboekgevraagd') === nu()) return;
    const half = rows('halfjaar'), l = half[half.length - 1]; if (l?.date !== nu() || herstelVan(half, half.length - 1) == null) return;
    dash.bewaar('dagboekgevraagd', nu()); setTimeout(() => { if (!geraakt && current === 'home') document.querySelector('.boekvraag.open')?.click(); }, 700);
  });
  window.dagboek = {invloed, schoon}; // voor de proef
})();
