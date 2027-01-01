// Beweging zoals in iOS: alles volgt je vinger, veert uit met de snelheid die je meegaf en is altijd te onderbreken.
// Gebruikt open, current, parent, place, TABS, days, chosen, LIVE en all uit dashboard.js.
(() => {
  const root = document.getElementById('dash-root'), app = document.getElementById('app'), nav = app.querySelector('.tabs');
  const rustig = matchMedia('(prefers-reduced-motion: reduce)'), W = () => innerWidth, klem = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const pagina = (id) => document.getElementById(id), melding = document.getElementById('melding');
  const telefoon = () => W() < 760 && !rustig.matches && melding.hidden; // anders alleen een korte vervaging
  const el = (cls, ...kids) => { const d = document.createElement('div'); d.className = cls; d.append(...kids.filter(Boolean)); return d; };

  /* ---------- veer: respons in seconden, demping 1 is zonder doorschieten ---------- */
  const veer = (van, naar, v = 0, respons = 0.4, demping = 1) => {
    const w = (2 * Math.PI) / respons, a = van - naar, uit = [];
    const x = demping >= 1 ? (t) => naar + (a + (v + w * a) * t) * Math.exp(-w * t)
      : (t) => { const d = w * Math.sqrt(1 - demping * demping); return naar + Math.exp(-demping * w * t) * (a * Math.cos(d * t) + ((v + demping * w * a) / d) * Math.sin(d * t)); };
    const ruim = 0.001 * Math.max(1, Math.abs(naar), Math.abs(van)); let stil = 0;
    for (let i = 0; i < 90 && stil < 4; i++) { const q = x(i / 60); uit.push(q); stil = Math.abs(q - naar) < ruim ? stil + 1 : 0; }
    uit.push(naar); return uit;
  };
  // Lagen: [element, (p) => stijl]. Eén veer stuurt ze samen aan, buiten de rekendraad om.
  let bezig = null;
  const zet = (lagen, p) => lagen.forEach(([e, f]) => Object.assign(e.style, f(p)));
  const speel = (lagen, van, naar, {v = 0, respons, demping, klaar} = {}) => {
    const punten = veer(van, naar, v, respons, demping), duration = (punten.length - 1) * (1000 / 60);
    const anims = lagen.map(([e, f]) => e.animate(punten.map(f), {duration, fill: 'both'}));
    let af = false;
    const taak = {stop() {
      if (af) return; af = true; if (bezig === taak) bezig = null;
      klaar?.(); lagen.forEach(([e, f]) => Object.keys(f(naar)).forEach((k) => { e.style[k] = ''; })); anims.forEach((a) => a.cancel());
    }};
    bezig = taak; anims[0].onfinish = taak.stop; setTimeout(taak.stop, duration + 120); // ook klaar als de app even op de achtergrond ging
    return taak;
  };
  const rondAf = () => bezig?.stop();

  /* ---------- stilstaand beeld van een scherm ---------- */
  const kaal = (n) => { [n, ...n.querySelectorAll('*')].forEach((e) => { ['data-draw', 'data-ring', 'data-goal', 'data-badge', 'data-state', 'data-step', 'data-metric', 'data-period'].forEach((k) => e.removeAttribute(k)); e.classList.remove('druk', 'wacht'); }); return n; };
  // Kaarten buiten beeld worden lege vakken van dezelfde hoogte: dat scheelt de browser bij elke wissel veel werk
  const snoei = (van, naar) => { const a = van.querySelectorAll('.card'), b = naar.querySelectorAll('.card'), h = [...a].map((k) => { const r = k.getBoundingClientRect(); return r.height && (r.bottom < -200 || r.top > innerHeight + 200) ? r.height : 0; }); h.forEach((v, i) => { if (!v || a[i].querySelector('canvas') || a[i].matches('[data-ring]')) return; b[i].replaceChildren(); Object.assign(b[i].style, {height: v + 'px', minHeight: '0', boxSizing: 'border-box'}); }); };
  const beeld = (id, scroll, balk = true) => {
    const p = pagina(id).cloneNode(true), echt = pagina(id); if (echt.offsetWidth) snoei(echt, p); kaal(p); p.hidden = false; p.removeAttribute('style'); window.kopieerDoek?.(echt, p);
    const b = el('app' + (TABS.includes(id) ? '' : ' in-detail'), balk && TABS.includes(id) && kaal(app.querySelector('.bar').cloneNode(true)), p);
    if (id === 'home') { const d = p.querySelector('.dials'); d.style.position = 'relative'; d.style.top = Math.max(0, scroll + (balk ? 0 : app.querySelector('.bar').offsetHeight)) + 'px'; if (id === current && ingeklapt()) b.classList.add('ingeklapt'); } // de ringen staan vast, ook in het stilstaande beeld
    b.style.top = -scroll + 'px'; return b;
  };
  const toneel = (...kids) => { const t = el('toneel', ...kids); t.inert = true; t.setAttribute('aria-hidden', 'true'); root.append(t); return t; };
  // Na het tekenen, en anders na een korte wachttijd: op de achtergrond staat requestAnimationFrame stil
  const naVerf = (f) => { let af = false; const een = () => { if (!af) { af = true; f(); } }; setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(een)), 0); setTimeout(een, 160); };

  /* ---------- naar een detailscherm en terug ---------- */
  // p = 0: het detailscherm staat rechts buiten beeld, p = 1: het ligt er helemaal over
  const stapel = (onder, detail, dicht = false) => {
    const waas = el('waas'), t = toneel(onder, waas), oudeBalk = onder.querySelector('.bar') || onder.querySelector('header.sub'), oud = kaal(oudeBalk.cloneNode(true)), nieuw = kaal(detail.querySelector('header.sub').cloneNode(true)), balk = el('app in-detail kopbalk', el(oudeBalk.matches('.bar') ? 'kop' : 'kop page', oud), el('kop page', nieuw));
    if (!oudeBalk.matches('.bar')) { // twee detailschermen: Terug blijft staan, alleen de titel wisselt
      const vast = kaal(oudeBalk.cloneNode(true)); [...vast.children].forEach((k) => { if (!k.matches('.terug')) k.style.visibility = 'hidden'; });
      [oud, nieuw].forEach((b) => { b.querySelector('.terug').style.visibility = 'hidden'; }); balk.append(el('kop page', vast));
    }
    if (dicht) oud.style.visibility = 'hidden'; // de balk was weg: laat hem meekomen in plaats van verspringen
    balk.inert = true; root.append(balk); detail.classList.add('laag');
    return {
      lagen: [
        ...(dicht ? [[balk, (p) => ({transform: `translate3d(0,${-52 * (1 - klem(p))}px,0)`})]] : []),
        [detail, (p) => ({transform: `translate3d(${(1 - p) * 100}%,0,0)`})],
        [onder, (p) => ({transform: `translate3d(${-28 * p}%,0,0)`})],
        [waas, (p) => ({opacity: klem(p) * 0.4})],
        [balk.children[0], (p) => ({opacity: klem(1 - p * 1.7), transform: `translate3d(${-16 * p}%,0,0)`})],
        [balk.children[1], (p) => ({opacity: klem((p - 0.35) / 0.65), transform: `translate3d(${(1 - p) * 30}%,0,0)`})],
      ],
      weg() { detail.classList.remove('laag'); t.remove(); balk.remove(); },
    };
  };
  // Eerst het nieuwe scherm laten tekenen, dan pas bewegen: anders hapert de start
  const erin = (onder, dicht) => {
    const s = stapel(onder, pagina(current), dicht); zet(s.lagen, 0); let af = false;
    const taak = {stop() { if (af) return; af = true; if (bezig === taak) bezig = null; s.weg(); s.lagen.forEach(([e]) => { e.style.transform = e.style.opacity = ''; }); }}; bezig = taak;
    setTimeout(() => setTimeout(() => { if (af) return; af = true; speel(s.lagen, 0, 1, {klaar: s.weg}); }, 0), 0);
  };
  const terugklaar = (s, onthoud) => () => { const d = pagina(current); open(parent, true, onthoud); d.classList.remove('laag'); schuif(); naVerf(s.weg); };
  const menuKomt = () => { if (TABS.includes(parent)) app.classList.add('menu-komt'); }; // het menu schuift mee terug
  const eruit = (onthoud = true) => { menuKomt(); const s = stapel(beeld(parent, onthoud ? place[parent] || 0 : 0), pagina(current)); speel(s.lagen, 1, 0, {klaar: terugklaar(s, onthoud)}); };
  const vervaag = (p) => { if (p.animate) p.animate(rustig.matches ? [{opacity: 0}, {opacity: 1}] : [{opacity: 0, transform: 'scale(.985)'}, {opacity: 1, transform: 'none'}], {duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)'}); };

  /* ---------- dag wisselen ---------- */
  const mag = (stap) => { const b = app.querySelector(`[data-step="${stap}"]`); return b && !b.disabled; };
  const daglagen = (oud, stap) => { const r = W() + 16, p = pagina('home'), t = toneel(oud); return {lagen: [[p, (q) => ({transform: `translate3d(${stap * r * (1 - q)}px,0,0)`})], [oud, (q) => ({transform: `translate3d(${-stap * r * q}px,0,0)`})]], weg: () => t.remove()}; };
  const dagbeeld = () => beeld('home', -pagina('home').getBoundingClientRect().top, false);
  const naarDag = (stap) => { toonBalk(); const l = days(), i = chosen() + stap; dash.setParams({dag: i === l.length - 1 ? null : l[i]}); };

  /* ---------- tikken ---------- */
  let voor = null;
  document.addEventListener('click', (e) => {
    voor = null; if (app.hidden || !app.contains(e.target)) return;
    const a = e.target.closest('a[href^="#"]'), stap = e.target.closest('[data-step]');
    if (stap && !stap.disabled) { rondAf(); if (current === 'home' && telefoon()) voor = {dag: Number(stap.dataset.step), beeld: dagbeeld()}; return; }
    if (!a || !SCREENS.includes(doel(a))) return;
    rondAf();
    const back = 'back' in a.dataset, id = doel(a);
    if (id === current && a.dataset.boekdag) return; // andere dag in het dagboek
    if (id === current && !a.dataset.trend) { e.preventDefault(); e.stopPropagation(); scrollTo({top: 0, behavior: rustig.matches ? 'auto' : 'smooth'}); return; }
    if (!TABS.includes(current) && id === parent && !a.dataset.trend && !a.dataset.vergelijk && telefoon()) { e.preventDefault(); e.stopPropagation(); eruit(back); return; }
    voor = {id: current, dicht: ingeklapt(), beeld: telefoon() && !TABS.includes(id) ? beeld(current, scrollY) : null};
  }, true);
  document.addEventListener('click', (e) => {
    if (e.target.closest?.('button[data-metric], [data-period], [data-blik]') && (current === 'trends' || current === 'trend')) { nieuwCijfer(); schuif(); e.target.closest('.chips button')?.scrollIntoView({behavior: rustig.matches ? 'auto' : 'smooth', inline: 'center', block: 'nearest'}); }
    if (!voor) return;
    const v = voor; voor = null;
    if (v.dag) { const d = daglagen(v.beeld, v.dag); speel(d.lagen, 0, 1, {klaar: d.weg}); return; }
    if (v.id === current) return;
    v.beeld ? erin(v.beeld, v.dicht) : vervaag(pagina(current));
    schuif(); eersteKeer(current);
  });
  // Tijdens een beweging meteen weer kunnen tikken: de beweging springt dan naar het eind
  addEventListener('pointerdown', () => { if (!sleep) rondAf(); }, true);

  /* ---------- indrukken ---------- */
  const KNOP = 'a.card, .dial, a.metric, a.row, a.kwal, a.vital, a.pill, a.dagcel, .janee button, .tap, .chips button, .segment button, .tabs a, .knop, .terug, .more, summary';
  let druk = null, wacht = 0;
  const los = () => { clearTimeout(wacht); druk?.classList.remove('druk'); druk = null; };
  root.addEventListener('pointerdown', (e) => { los(); const k = e.target.closest?.(KNOP); if (!k || k.disabled) return; druk = k; wacht = setTimeout(() => k.classList.add('druk'), e.pointerType === 'touch' ? 45 : 0); });
  addEventListener('pointerup', () => { const k = druk; if (!k) return; clearTimeout(wacht); k.classList.add('druk'); druk = null; setTimeout(() => k.classList.remove('druk'), 90); });
  addEventListener('pointercancel', los);

  /* ---------- vegen ---------- */
  const rek = (d, max) => Math.sign(d) * (1 - 1 / ((Math.abs(d) * 0.55) / max + 1)) * max; // zelfde weerstand als de rand van een lijst in iOS
  let sleep = null;
  const snelheid = (s, as) => { const l = s.spoor, b = l[l.length - 1], a = l.find((q) => b.t - q.t < 90) || l[0]; return performance.now() - b.t > 80 || b.t === a.t ? 0 : ((b[as] - a[as]) / (b.t - a.t)) * 1000; };
  const laatLos = (e) => { const s = sleep; if (!s) return; sleep = null; if (s.soort) s.eind(e?.type === 'touchcancel'); };
  app.addEventListener('touchstart', (e) => {
    if (sleep || e.touches.length > 1) laatLos({type: 'touchcancel'}); if (e.touches.length > 1) return; // bleef er een gebaar hangen, dan eerst netjes afmaken
    const t = e.touches[0], rand = t.clientX < 28 && !TABS.includes(current); // vanaf de linkerrand kan het ook over een grafiek
    const kies = e.target.closest('.segment, .tabs'), trend = !rand && current === 'trend' && e.target.closest('.plot.tall');
    if (!telefoon() || (!rand && !kies && !trend && e.target.closest('.plot, .chips, input, textarea, select'))) return; sleep = {x: t.clientX, y: t.clientY, kies: !rand && kies, trend, spoor: [{x: t.clientX, y: t.clientY, t: performance.now()}]};
    // Wordt het element onder je vinger tijdens het vegen opnieuw getekend, dan komen de aanrakingen alleen nog bij dat oude element binnen
    const onder = e.target, volg = (q) => { if (!onder.isConnected) beweeg(q); }, klaar = (q) => { laatLos(q); onder.removeEventListener('touchmove', volg); ['touchend', 'touchcancel'].forEach((k) => onder.removeEventListener(k, klaar)); };
    onder.addEventListener('touchmove', volg, {passive: false}); ['touchend', 'touchcancel'].forEach((k) => onder.addEventListener(k, klaar));
  }, {passive: true});
  const beweeg = (e) => {
    const s = sleep; if (!s) return;
    const t = e.touches[0], dx = t.clientX - s.x, dy = t.clientY - s.y;
    if (!s.soort) {
      if (s.trend && performance.now() - s.spoor[0].t > 220) { sleep = null; return; } // vasthouden is aanwijzen, vegen is bladeren
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) { if (scrollY <= 0 && dy > 0 && dy > Math.abs(dx) && TABS.includes(current)) e.preventDefault(); return; }
      const begin = Math.abs(dx) > Math.abs(dy) * 1.2 ? (s.kies ? sleepKies : s.trend ? sleepBlik : !TABS.includes(current) ? dx > 0 && sleepTerug : current === 'home' && sleepDag) : !s.kies && dy > 0 && scrollY <= 0 && TABS.includes(current) && !trekt && sleepVers;
      if (!begin) { sleep = null; return; }
      los(); rondAf(); s.x = t.clientX; s.y = t.clientY; begin(s, dx); s.soort = true;
    }
    if (e.cancelable) e.preventDefault();
    s.spoor.push({x: t.clientX, y: t.clientY, t: performance.now()}); if (s.spoor.length > 12) s.spoor.shift();
    s.volg(t.clientX - s.x, t.clientY - s.y);
  };
  app.addEventListener('touchmove', beweeg, {passive: false});
  addEventListener('touchend', laatLos); addEventListener('touchcancel', laatLos);

  const sleepTerug = (s) => {
    const st = stapel(beeld(parent, place[parent] || 0), pagina(current)); let p = 1; zet(st.lagen, 1);
    s.volg = (dx) => { p = klem(1 - dx / W()); zet(st.lagen, p); };
    s.eind = (af) => { const v = -snelheid(s, 'x') / W(), weg = !af && p + v * 0.18 < 0.5; if (weg) menuKomt(); speel(st.lagen, p, weg ? 0 : 1, {v: klem(v, -6, 6), respons: 0.36, klaar: weg ? terugklaar(st, true) : st.weg}); };
  };
  const sleepDag = (s, richting) => {
    const stap = richting > 0 ? -1 : 1, thuis = pagina('home');
    if (!mag(stap)) { // geen dag meer: meerekken en terugveren
      let x = 0; const l = [[thuis, (q) => ({transform: `translate3d(${q}px,0,0)`})]];
      s.volg = (dx) => { x = rek(dx, 120); zet(l, x); }; s.eind = () => speel(l, x, 0, {respons: 0.38}); return;
    }
    const oud = dash.params().dag ?? null, d = daglagen(dagbeeld(), stap); let q = 0; naarDag(stap); zet(d.lagen, 0);
    s.volg = (dx) => { q = klem((-stap * dx) / W()); zet(d.lagen, q); };
    s.eind = (af) => { const v = (-stap * snelheid(s, 'x')) / W(), door = !af && q + v * 0.18 > 0.5; speel(d.lagen, q, door ? 1 : 0, {v: klem(v, -6, 6), respons: 0.36, klaar: () => { if (!door) dash.setParams({dag: oud}); d.weg(); }}); };
  };

  /* ---------- bladeren door periodes op de trendgrafiek ---------- */
  const sleepBlik = (s, richting) => {
    const plot = s.trend, kaart = plot.closest('.card'), stap = richting > 0 ? 1 : -1, knop = pagina('trend').querySelector(`[data-blik="${stap}"]`), svg = plot.querySelector('svg.chart'), breed = kaart.clientWidth, op = (x) => ({transform: `translate3d(${x}px,0,0)`});
    svg?.dispatchEvent(new PointerEvent('pointercancel')); kaart.classList.add('veegt'); const los_ = () => kaart.classList.remove('veegt');
    if (!svg || !knop || knop.disabled) { let x = 0; const l = [[plot, op]]; s.volg = (dx) => { x = rek(dx, 90); zet(l, x); }; s.eind = () => speel(l, x, 0, {respons: 0.38, klaar: los_}); return; }
    // De oude grafiek zelf verhuist naar een laag erboven: je vinger ligt erop, dus hij moet blijven bestaan
    const terug = blik.n, zetBlik = (n) => { blik.n = n; dash.setParams({blik: n}); }, oud = el('vorig'); Object.assign(oud.style, {left: plot.offsetLeft + 'px', top: plot.offsetTop + 'px', width: plot.offsetWidth + 'px', height: plot.offsetHeight + 'px'}); oud.append(svg); kaart.append(oud); zetBlik(terug + stap);
    const l = [[oud, (q) => op(stap * breed * q)], [plot, (q) => op(-stap * breed * (1 - q))]]; let q = 0; zet(l, 0);
    s.volg = (dx) => { q = klem((stap * dx) / breed); zet(l, q); };
    s.eind = (af) => { const v = (stap * snelheid(s, 'x')) / breed, door = !af && q + v * 0.18 > 0.4; speel(l, q, door ? 1 : 0, {v: klem(v, -6, 6), respons: 0.36, klaar: () => { if (!door) zetBlik(terug); oud.remove(); los_(); }}); };
  };
  document.addEventListener('pointermove', (e) => { if (sleep?.soort && sleep.trend) e.stopPropagation(); }, true); // tijdens het bladeren niet ook aanwijzen

  /* ---------- keuzebalk en menu: sleep de markering naar een ander vak ---------- */
  const sleepKies = (s) => {
    const bak = s.kies, menu = bak === nav, m = menu ? bol : bak.querySelector('.duim'), vakken = [...bak.children].filter((k) => k.matches(menu ? 'a:nth-child(-n+3)' : 'button') && !k.disabled), nu = () => vakken.find((k) => k.matches('[aria-current], [aria-pressed=true]')); let doel = nu();
    s.volg = (dx) => { const x = s.x + dx, k = vakken.find((q) => { const r = q.getBoundingClientRect(); return x >= r.left && x < r.right; }); if (k && k !== doel) { doel = k; naar(m, k, menu ? 0.78 : 0.82); } };
    s.volg(0); s.eind = (af) => { if (!af && doel && doel !== nu()) doel.click(); else schuif(); };
  };

  /* ---------- meeveren aan de rand: iOS doet het zelf, hier alleen de kleur erachter ---------- */
  const eind = () => document.documentElement.scrollHeight - innerHeight, kant = (onder) => document.documentElement.classList.toggle('onder', onder);
  let vinger = 0;
  addEventListener('scroll', () => { kant(scrollY > Math.max(0, eind() / 2)); }, {passive: true});
  addEventListener('touchstart', (e) => { vinger = e.touches[0].clientY; }, {passive: true});
  addEventListener('touchmove', (e) => { const dy = e.touches[0].clientY - vinger; if (dy < -2 && scrollY >= eind() - 1) kant(true); else if (dy > 2 && scrollY <= 0) kant(false); }, {passive: true});

  /* ---------- bovenbalk klapt in bij omlaag scrollen en komt terug bij omhoog ---------- */
  let balkY = 0, balkTot = 0, rust = 0; // rust: net gewisseld van scherm of dag, dan telt het verspringen van de scroll niet
  const ingeklapt = () => app.classList.contains('ingeklapt');
  window.toonBalk = () => { app.classList.remove('ingeklapt'); balkTot = 0; rust = performance.now() + 300; };
  addEventListener('scroll', () => {
    const y = klem(scrollY, 0, Math.max(0, eind())), d = y - balkY; balkY = y; // begrensd: het naveren aan de rand telt niet mee
    if (performance.now() < rust || W() >= 760 || !TABS.includes(current) || app.hidden) return;
    if (y < (current === 'home' ? krimpweg + 16 : 56)) { app.classList.remove('ingeklapt'); balkTot = 0; return; }
    if (d * balkTot < 0) balkTot = 0; balkTot += d;
    if (balkTot > 14) app.classList.add('ingeklapt'); else if (balkTot < -10) app.classList.remove('ingeklapt');
  }, {passive: true});

  /* ---------- ringen op Home krimpen mee met het scrollen tot een regel onder de balk, zoals bij WHOOP ---------- */
  const rij = document.querySelector('#home .dials'), RIJ = 44, KLEIN = 20; let krimpweg = 110, maten = null, vorigeP = -1;
  const meet = () => {
    if (maten?.w === rij.offsetWidth) return maten; const delen = [...rij.children].map((d) => { const r = d.querySelector('.ring'), l = d.querySelector('.label'); return {d, r, l, svg: r.querySelector('svg'), cijfer: r.querySelector('.content'), pijl: l.querySelector('.icon'), rx: r.offsetLeft, ry: r.offsetTop, rs: r.offsetWidth, lx: l.offsetLeft, ly: l.offsetTop, lh: l.offsetHeight, breed: KLEIN + 8 + l.offsetWidth - 16}; });
    const ruimte = (rij.offsetWidth - delen.reduce((a, q) => a + q.breed, 0)) / delen.length; let x = ruimte / 2; delen.forEach((q) => { q.x = x; x += q.breed + ruimte; });
    krimpweg = rij.offsetHeight - RIJ; vorigeP = -1; return (maten = {w: rij.offsetWidth, delen});
  };
  window.krimp = () => {
    if (current !== 'home' || app.hidden || !rij.offsetWidth) return;
    if (W() >= 760) { if (vorigeP !== -2) { vorigeP = -2; maten = null; rij.classList.remove('klein'); rij.style.removeProperty('--p'); rij.querySelectorAll('.ring, .label, .content, .icon, svg').forEach((e) => { e.style.transform = e.style.opacity = e.style.strokeWidth = ''; }); } return; }
    const m = meet(), p = klem(scrollY / krimpweg); if (p === vorigeP) return; vorigeP = p; rij.style.setProperty('--p', p); rij.classList.toggle('klein', p === 1);
    m.delen.forEach((q) => {
      const s = 1 + (KLEIN / q.rs - 1) * p; q.r.style.transform = p ? `translate3d(${(q.x - q.rx) * p}px,${((RIJ - KLEIN) / 2 - q.ry) * p}px,0) scale(${s})` : '';
      q.l.style.transform = p ? `translate3d(${(q.x + KLEIN + 8 - q.lx) * p}px,${((RIJ - q.lh) / 2 - q.ly) * p}px,0)` : ''; q.cijfer.style.opacity = klem(1 - p * 1.5); q.pijl.style.opacity = klem(1 - p * 2.5); q.svg.style.strokeWidth = p ? 9 + 9 * p : '';
    });
  };
  addEventListener('scroll', krimp, {passive: true}); addEventListener('resize', krimp); dash.onData(krimp);

  /* ---------- omlaag trekken om te verversen ---------- */
  const wiel = el('wiel', ...Array.from({length: 8}, (_, i) => { const b = document.createElement('i'); b.style.setProperty('--i', i); return b; })); wiel.setAttribute('aria-hidden', 'true'); app.append(wiel);
  let trekt = false;
  const sleepVers = (s) => {
    const p = pagina(current), l = [[p, (y) => ({transform: `translate3d(0,${y}px,0)`})], [wiel, (y) => ({opacity: klem((y - 14) / 40), transform: `translate3d(-50%,${y / 2}px,0) scale(${klem(0.6 + y / 150, 0.6, 1)})`})]];
    let y = 0; wiel.style.top = app.querySelector('.bar').getBoundingClientRect().bottom - 11 + 'px'; wiel.classList.remove('draait');
    s.volg = (_, dy) => { y = Math.max(0, rek(dy, 190)); zet(l, y); wiel.style.setProperty('--ver', Math.floor(klem(y / 62) * 8)); };
    s.eind = (af) => {
      if (af || y < 62) { speel(l, y, 0, {respons: 0.38}); return; }
      trekt = true; wiel.classList.add('draait'); LIVE.forEach((id) => dash.refresh(id));
      const sinds = performance.now(), dicht = () => { trekt = false; zet(l, 54); speel(l, 54, 0, {respons: 0.42}); };
      const kijk = () => { if (current !== p.id) { trekt = false; zet(l, 0); p.style.transform = wiel.style.opacity = ''; return; } performance.now() - sinds > 700 && (!LIVE.some((id) => dash.data(id).refreshing) || performance.now() - sinds > 31000) ? dicht() : setTimeout(kijk, 120); };
      speel(l, y, 54, {respons: 0.34, klaar: () => queueMicrotask(() => { if (trekt) zet(l, 54); })}); kijk();
    };
  };

  /* ---------- schuivende markering in menu en keuzebalk ---------- */
  const bol = el('bol'), segmenten = [...app.querySelectorAll('.segment')].map((g) => { const d = el('duim'); g.append(d); return [g, d]; }); nav.append(bol);
  const plek = new Map();
  const naar = (m, doel, demping) => {
    if (!doel || !doel.offsetWidth) return;
    const n = {x: doel.offsetLeft, w: doel.offsetWidth}, o = plek.get(m); if (o && o.x === n.x && o.w === n.w) return;
    Object.assign(m.style, {width: n.w + 'px', height: doel.offsetHeight + 'px', top: doel.offsetTop + 'px', transform: `translate3d(${n.x}px,0,0)`}); m.classList.add('aan');
    if (o && !rustig.matches) { const nu = new DOMMatrix(getComputedStyle(m).transform).m41, van = m.beweging?.playState === 'running' ? m.stand() : o.x; m.beweging?.cancel(); const p = veer(van, n.x, 0, 0.36, demping), d = n.x - van; m.beweging = m.animate(p.map((x) => { const q = d ? klem((x - van) / d) : 1; return {transform: `translate3d(${x}px,0,0) scaleX(${1 + 0.16 * Math.sin(Math.PI * q)})`}; }), {duration: (p.length - 1) * (1000 / 60)}); m.stand = () => new DOMMatrix(getComputedStyle(m).transform).m41; }
    plek.set(m, n);
  };
  const schuif = () => { if (W() < 760) naar(bol, nav.querySelector('[aria-current]'), 0.78); segmenten.forEach(([g, d]) => naar(d, g.querySelector('[aria-pressed=true]'), 0.82)); };
  dash.onData(schuif); addEventListener('resize', () => { plek.clear(); schuif(); });

  /* ---------- cijfers en grafieken ---------- */
  const tekenIn = (plot) => {
    if (rustig.matches) return;
    plot.querySelectorAll('path[stroke^="url"], .lijn:not(.vaag), .maandstreep').forEach((p) => { const n = p.getTotalLength(); p.animate([{strokeDasharray: `0 ${n}`}, {strokeDasharray: `${n} ${n}`}], {duration: 800, easing: 'cubic-bezier(.3,.1,.2,1)'}); });
    plot.querySelectorAll('rect, .staaf').forEach((r, i, alle) => { r.style.transformBox = 'fill-box'; r.style.transformOrigin = '50% 100%'; r.animate(veer(0, 1, 0, 0.5, 0.85).map((q) => ({transform: `scaleY(${q})`})), {duration: 650, delay: i * Math.min(35, 420 / alle.length), fill: 'backwards'}); });
    plot.querySelectorAll('.dot, .value, .punt, .onderlijn, .lijn.vaag').forEach((d) => d.animate([{opacity: 0}, {opacity: 1}], {duration: 260, delay: 380, fill: 'backwards'}));
  };
  app.addEventListener('change', (e) => { if (e.target.matches('.meetkeuze')) nieuwCijfer(); });
  const nieuwCijfer = () => {
    const p = pagina(current); p.querySelectorAll('.plot').forEach(tekenIn); if (rustig.matches) return;
    p.querySelectorAll('[data-draw=trendwaarde], .stats .number').forEach((c, i) => c.animate([{opacity: 0, transform: 'translateY(35%)'}, {opacity: 1, transform: 'none'}], {duration: 340, delay: i * 30, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'backwards'}));
  };
  // Grafieken bouwen zich op als je een scherm voor het eerst opent; daarna staan ze er meteen
  const gezien = new Set();
  const inBeeld = new IntersectionObserver((l) => l.forEach(({target, isIntersecting}) => { if (!isIntersecting) return; inBeeld.unobserve(target); target.classList.remove('wacht'); tekenIn(target); }), {threshold: 0.25});
  const eersteKeer = (id) => { if (gezien.has(id) || rustig.matches) return; gezien.add(id); pagina(id).querySelectorAll('.plot').forEach((p) => { p.classList.add('wacht'); setTimeout(() => inBeeld.observe(p), 60); }); };

  /* ---------- uitleg open- en dichtklappen ---------- */
  app.addEventListener('click', (e) => {
    const s = e.target.closest('summary'), d = s?.parentElement; if (!d || rustig.matches) return;
    e.preventDefault(); const van = d.offsetHeight; const oudeKlap = d.klap; d.klap = null; oudeKlap?.cancel();
    const dicht = d.open && !d.sluit; d.open = true; d.sluit = dicht;
    const st = getComputedStyle(d), hoog = dicht ? s.offsetHeight + parseFloat(st.paddingTop) + parseFloat(st.paddingBottom) + parseFloat(st.borderTopWidth) * 2 : d.offsetHeight, p = veer(van, hoog, 0, 0.38);
    d.style.overflow = 'hidden'; const k = d.animate(p.map((x) => ({height: x + 'px'})), {duration: (p.length - 1) * (1000 / 60)}); d.klap = k;
    const klaar = () => { if (d.klap !== k) return; d.klap = null; k.cancel(); if (dicht) d.open = false; d.sluit = false; d.style.overflow = ''; }; k.onfinish = klaar; setTimeout(klaar, p.length * (1000 / 60) + 120);
  });

  /* ---------- instellingen als blad van onderen ---------- */
  let gestart = false, hoogte = 0, vanaf = null, gewijzigd = false;
  pagina('instelformulier').addEventListener('input', () => { gewijzigd = true; });
  window.wissel = (aan, doe) => {
    const blad = pagina('instellingen');
    if (!gestart || !telefoon() || blad.hidden === !aan) { gestart = true; doe(); return; }
    rondAf(); if (aan) { hoogte = Math.max(0, scrollY); gewijzigd = false; } const begin = vanaf || {p: 1, v: 0}; vanaf = null;
    const onder = beeld(current, hoogte), waas = el('waas'), t = toneel(onder, waas), lagen = [[blad, (p) => ({transform: `translate3d(0,${(1 - p) * 100}%,0)`})], [waas, (p) => ({opacity: klem(p) * 0.5})]];
    blad.classList.add('laag');
    const weg = () => { blad.classList.remove('laag'); t.remove(); };
    if (aan) { doe(); speel(lagen, 0, 1, {respons: 0.45, klaar: weg}); } else speel(lagen, begin.p, 0, {v: begin.v, respons: 0.4, klaar: () => { doe(); scrollTo(0, hoogte); naVerf(weg); }});
  };
  // Omlaag vegen sluit het blad. Heb je al iets ingevuld, dan veert het terug, zodat je niets kwijtraakt
  let trek = null; const blad = pagina('instellingen'), dichtKnop = pagina('v-terug');
  blad.addEventListener('touchstart', (e) => { trek = e.touches.length === 1 && telefoon() && !dichtKnop.hidden && scrollY <= 0 && !e.target.closest('input, select, textarea') ? {x: e.touches[0].clientX, y: e.touches[0].clientY, spoor: [{y: e.touches[0].clientY, t: performance.now()}]} : null; }, {passive: true});
  blad.addEventListener('touchmove', (e) => {
    const s = trek; if (!s) return; const t = e.touches[0], dy = t.clientY - s.y;
    if (!s.lagen) {
      if (Math.abs(dy) < 8 && Math.abs(t.clientX - s.x) < 8) { if (dy > 0 && e.cancelable) e.preventDefault(); return; }
      if (dy < 0 || Math.abs(t.clientX - s.x) > dy || scrollY > 0) { trek = null; return; }
      los(); rondAf(); s.y = t.clientY; const onder = beeld(current, hoogte), waas = el('waas'); s.t = toneel(onder, waas); blad.classList.add('laag'); s.p = 1; s.lagen = [[blad, (p) => ({transform: `translate3d(0,${(1 - p) * 100}%,0)`})], [waas, (p) => ({opacity: klem(p) * 0.5})]];
    }
    if (e.cancelable) e.preventDefault(); s.spoor.push({y: t.clientY, t: performance.now()}); if (s.spoor.length > 12) s.spoor.shift();
    const d = Math.max(0, t.clientY - s.y); s.p = 1 - (gewijzigd ? rek(d, 90) : d) / Math.max(blad.offsetHeight, 1); zet(s.lagen, s.p);
  }, {passive: false});
  const laatBlad = (e) => {
    const s = trek; trek = null; if (!s?.lagen) return; const v = snelheid(s, 'y'), weg = () => { blad.classList.remove('laag'); s.t.remove(); }, ver = (1 - s.p) * blad.offsetHeight;
    if (e.type !== 'touchcancel' && !gewijzigd && ver + v * 0.18 > innerHeight * 0.3) { vanaf = {p: s.p, v: klem(-v / blad.offsetHeight, -6, 0)}; weg(); s.lagen.forEach(([q]) => { q.style.transform = q.style.opacity = ''; }); dichtKnop.click(); return; }
    speel(s.lagen, s.p, 1, {respons: 0.38, klaar: weg});
  };
  blad.addEventListener('touchend', laatBlad); blad.addEventListener('touchcancel', laatBlad);
})();
