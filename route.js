// Je route als lijn, gekleurd naar tempo of hartslag. Zonder landkaart eronder: je plek gaat naar geen enkele kaartendienst en wordt niet bewaard.
(() => {
  const klem = (v, a, b) => Math.max(a, Math.min(b, v)), stil = matchMedia('(prefers-reduced-motion: reduce)'), gezien = new Set();
  const tijd = (sec) => `${Math.floor(Math.round(sec) / 60)}:${String(Math.round(sec) % 60).padStart(2, '0')}`, voet = (r) => /RUN|WALK|HIK/.test(r.sport);
  const gekozen = () => window.trainingVan(dash.params().training);
  // Binnen sporten hebben geen plek; een virtuele rit wel, maar die is verzonnen
  const buiten = (r) => !!r && r.distanceKm > 0 && !/^VIRTUAL|SWIM|STRENGTH|WEIGHT/.test(r.sport) && !/loopband|treadmill/i.test(r.name || '');
  const punten = (d) => d.t.map((t, i) => ({t, km: d.km[i], hart: d.hart[i], tempo: d.tempo[i], plek: d.plek?.[i]})).filter((p) => Array.isArray(p.plek) && p.plek[0] != null && p.plek[1] != null);
  const glad = (v, n) => v.map((q, i) => { let a = 0, b = 0; for (let k = -n; k <= n; k++) { const z = v[i + k]; if (z != null) { const g = n + 1 - Math.abs(k); a += z * g; b += g; } } return b ? a / b : q; });
  const deel = (v, q) => { const l = v.filter((z) => z != null).sort((a, b) => a - b); return l[Math.round(q * (l.length - 1))]; };
  // Van rustig naar snel: donkerblauw, blauw, groen
  const TINT = 24, kleur = (q) => (q < 0.5 ? `color-mix(in srgb, var(--strain) ${Math.round(38 + q * 124)}%, var(--track))` : `color-mix(in srgb, var(--action) ${Math.round((q - 0.5) * 200)}%, var(--strain))`);
  let soort = 'tempo'; const keuze = [...document.querySelectorAll('#routekeuze button')];
  keuze.forEach((b) => b.addEventListener('click', () => { soort = b.dataset.soort; keuze.forEach((q) => q.setAttribute('aria-pressed', String(q === b))); dash.setParams({afstand: dash.params().afstand}); }));

  dash.draw('route', (el) => {
    const r = gekozen(), d = buiten(r) && window.trainingstroom?.(r.eventId); if (!d || d.laadt || d.fout) { if (el.dataset.sleutel) { el.replaceChildren(); el.dataset.sleutel = ''; } return; }
    const W = el.clientWidth, heeftHart = d.hart.some((q) => q != null), wat = soort === 'hart' && heeftHart ? 'hart' : 'tempo', zones = persoon.zones()?.l || [], sleutel = [r.eventId, wat, W, zones.map((z) => z.min).join()].join(); if (el.dataset.sleutel === sleutel || !W) return;
    const p = punten(d); if (p.length < 8) return; el.dataset.sleutel = sleutel;
    // Meters vanaf het midden, daarna passend in het vlak
    const lat = p.reduce((a, q) => a + q.plek[0], 0) / p.length, x0 = glad(p.map((q) => q.plek[1] * Math.cos((lat * Math.PI) / 180)), 1), y0 = glad(p.map((q) => -q.plek[0]), 1), lo = [Math.min(...x0), Math.min(...y0)], br = [Math.max(...x0) - lo[0] || 1e-9, Math.max(...y0) - lo[1] || 1e-9], M = 34, H = Math.round(klem(((W - 2 * M) * br[1]) / br[0] + 2 * M, 210, Math.min(W * 1.02, 440))), sch = Math.min((W - 2 * M) / br[0], (H - 2 * M) / br[1]), dx = (W - br[0] * sch) / 2, dy = (H - br[1] * sch) / 2, pt = p.map((_, i) => [dx + (x0[i] - lo[0]) * sch, dy + (y0[i] - lo[1]) * sch]);
    const svg = s('svg', {viewBox: `0 0 ${W} ${H}`, width: W, height: H, fill: 'none', role: 'img', 'aria-label': `Je route van ${F.d1.format(r.distanceKm)} km, gekleurd naar ${wat === 'hart' ? 'hartslag' : 'tempo'}`}), id = 'route' + Math.random().toString(36).slice(2, 7), defs = s('defs', {}), masker = s('mask', {id, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: W, height: H});
    const v = glad(p.map((q) => (wat === 'hart' ? q.hart : q.tempo)), wat === 'hart' ? 1 : 3), snel = wat === 'hart' ? null : deel(v, 0.04), traag = wat === 'hart' ? null : deel(v, 0.96);
    const bak = (i) => { if (v[i] == null) return -1; if (wat === 'hart') { let z = 0; zones.forEach((q, k) => { if (k && v[i] >= q.min) z = k; }); return z; } return Math.round(klem(traag - snel < 2 ? 0.5 : (traag - v[i]) / (traag - snel), 0, 1) * TINT); };
    const verf = (b) => (b < 0 ? 'var(--muted)' : wat === 'hart' ? `var(--zone-${b + 1})` : kleur(b / TINT)), c = (q) => q[0].toFixed(1) + ' ' + q[1].toFixed(1), mid = (i) => (i <= 0 ? pt[0] : i >= pt.length ? pt[pt.length - 1] : [(pt[i - 1][0] + pt[i][0]) / 2, (pt[i - 1][1] + pt[i][1]) / 2]);
    const gat = (i) => i > 0 && p[i].t - p[i - 1].t > d.stap * 8, boog = (i) => `Q${c(pt[i])} ${c(mid(i + 1))}`, start = (i) => `M${c(mid(i))}`;
    let heel = ''; const stukken = []; pt.forEach((_, i) => { const b = bak(i), l = stukken[stukken.length - 1], los = gat(i); heel += (i && !los ? '' : `M${c(i ? pt[i] : mid(0))}`) + boog(i); if (l && l.b === b && !los) l.d += boog(i); else stukken.push({b, d: (los ? `M${c(pt[i])}` : start(i)) + boog(i)}); });
    const rond_ = {'stroke-linecap': 'round', 'stroke-linejoin': 'round'}, lijn = s('path', {d: heel, style: 'stroke: #fff', 'stroke-width': 9, ...rond_}), g = s('g', {mask: `url(#${id})`});
    masker.append(lijn); defs.append(masker); svg.append(defs);
    // De gloed krijgt de kleur die het meest voorkomt
    const tel = {}; v.forEach((_, i) => { const b = bak(i); tel[b] = (tel[b] || 0) + 1; }); const gloed = s('g', {style: `stroke: ${wat === 'hart' ? verf(Number(Object.entries(tel).sort((a, b) => b[1] - a[1])[0][0])) : 'var(--strain)'}`}); [30, 25, 20.5, 16.5, 13, 10].forEach((w, i) => gloed.append(s('path', {d: heel, style: `opacity: ${0.022 + i * 0.008}`, 'stroke-width': w, ...rond_}))); svg.append(gloed);
    g.append(s('path', {d: heel, style: 'stroke: var(--bg); opacity: .55', 'stroke-width': 7, ...rond_})); stukken.forEach((q) => g.append(s('path', {d: q.d, style: `stroke: ${verf(q.b)}`, 'stroke-width': 4, ...rond_}))); svg.append(g);
    // Kilometers: niet te dicht op elkaar, op start of finish of over een eerdere heen
    const vrij = [pt[0], pt[pt.length - 1]], per = r.distanceKm > 60 ? 20 : r.distanceKm > 30 ? 10 : r.distanceKm > 14 ? 5 : 1, tekens = s('g', {class: 'kmtekens'});
    for (let k = per, i = 0; k <= (p[p.length - 1].km || 0); k += per) { while (i < p.length - 1 && !(p[i].km >= k)) i++; if (vrij.some((q) => Math.hypot(q[0] - pt[i][0], q[1] - pt[i][1]) < 23)) continue; vrij.push(pt[i]); tekens.append(s('circle', {cx: pt[i][0], cy: pt[i][1], r: 9.5, style: 'fill: var(--bg); stroke: var(--line)', 'stroke-width': 1}), s('text', {x: pt[i][0], y: pt[i][1] + 3.6, 'text-anchor': 'middle'}, String(k))); }
    const eind = pt[pt.length - 1], begin = s('circle', {cx: pt[0][0], cy: pt[0][1], r: 6, style: 'fill: var(--bg); stroke: var(--text)', 'stroke-width': 2.5}), klaar = s('circle', {cx: eind[0], cy: eind[1], r: 5, style: 'fill: var(--text)'}), loper = s('circle', {r: 7, style: 'fill: var(--text); stroke: var(--bg)', 'stroke-width': 2.5, visibility: 'hidden'}); tekens.append(klaar); svg.append(begin, tekens, loper);
    const tip = h('div', 'tip'); tip.hidden = true; el.replaceChildren(svg, tip);
    // Met je vinger of muis over de route: waar was je, hoe snel en met welke hartslag
    const wijs = (e) => { const b = svg.getBoundingClientRect(), x = ((e.clientX - b.left) * W) / b.width, y = ((e.clientY - b.top) * H) / b.height, i = pt.reduce((a, q, k) => ((q[0] - x) ** 2 + (q[1] - y) ** 2 < (pt[a][0] - x) ** 2 + (pt[a][1] - y) ** 2 ? k : a), 0), q = p[i]; loper.setAttribute('cx', pt[i][0]); loper.setAttribute('cy', pt[i][1]); loper.setAttribute('visibility', 'visible'); tip.replaceChildren(q.km == null ? '' : F.d1.format(q.km) + ' km  ', h('span', 'number', [q.tempo ? snelheid(r, q.tempo) : '', q.hart ? q.hart + ' bpm' : ''].filter(Boolean).join('  '))); tip.hidden = false; tip.style.left = klem(pt[i][0] - tip.offsetWidth / 2, 0, W - tip.offsetWidth) + 'px'; tip.style.top = klem(pt[i][1] - tip.offsetHeight - 16, 0, H) + 'px'; };
    const weg = () => { tip.hidden = true; loper.setAttribute('visibility', 'hidden'); }; svg.addEventListener('pointerdown', wijs); svg.addEventListener('pointermove', wijs); ['pointerleave', 'pointercancel'].forEach((n) => svg.addEventListener(n, weg));
    // De eerste keer loopt de lijn zichzelf af
    if (stil.matches || gezien.has(r.eventId)) return; gezien.add(r.eventId);
    const n = lijn.getTotalLength(), duur = 1900; lijn.style.strokeDasharray = `${n} ${n}`; lijn.style.strokeDashoffset = n; tekens.style.opacity = gloed.style.opacity = 0; loper.setAttribute('visibility', 'visible'); let t0 = null;
    const stop = () => { lijn.style.strokeDasharray = lijn.style.strokeDashoffset = ''; [tekens, gloed].forEach((q) => { q.style.transition = 'opacity .5s'; q.style.opacity = 1; }); loper.setAttribute('visibility', 'hidden'); }, tik = (t) => { if (!svg.isConnected) return; t0 ??= t; const q = Math.min(1, (t - t0) / duur), z = q < 0.5 ? 2 * q * q : 1 - (2 - 2 * q) ** 2 / 2, op = lijn.getPointAtLength(n * z); lijn.style.strokeDashoffset = n * (1 - z); if (tip.hidden) { loper.setAttribute('cx', op.x); loper.setAttribute('cy', op.y); } q < 1 ? requestAnimationFrame(tik) : stop(); };
    const kijk = new IntersectionObserver((l) => { if (l.some((q) => q.isIntersecting)) { kijk.disconnect(); requestAnimationFrame(tik); } }, {threshold: 0.3}); kijk.observe(svg); setTimeout(() => { if (t0 == null && document.hidden) stop(); }, 4000);
  });
  const snelheid = (r, tempo) => (voet(r) ? tijd(tempo) + ' per km' : F.d1.format(3600 / tempo) + ' km/u');
  dash.draw('routelegenda', (el) => {
    const r = gekozen(), d = buiten(r) && window.trainingstroom?.(r.eventId); if (!d || d.laadt || d.fout) { el.replaceChildren(); return; } const p = punten(d), hart = soort === 'hart' && d.hart.some((q) => q != null);
    if (hart) { const z = persoon.zones()?.l || [], n = new Set(p.filter((q) => q.hart).map((q) => z.reduce((a, o, k) => (k && q.hart >= o.min ? k : a), 0))); el.replaceChildren(h('div', 'verdeling', ...[...n].sort().map((k) => { const i = h('i'); i.style.background = `var(--zone-${k + 1})`; return h('span', 'muted', i, z[k]?.naam || 'Hartslag'); }))); return; }
    const v = glad(p.map((q) => q.tempo), 3), b = h('span', 'tempobalk'); b.style.background = `linear-gradient(90deg, ${[0, 0.25, 0.5, 0.75, 1].map(kleur).join(', ')})`; el.replaceChildren(h('div', 'temposchaal', h('span', 'muted', snelheid(r, deel(v, 0.96))), b, h('span', 'muted', snelheid(r, deel(v, 0.04)))));
  });
  dash.onData(() => {
    const k = document.getElementById('routekaart'), r = current === 'training' ? gekozen() : null; if (current !== 'training') return; const d = buiten(r) ? window.trainingstroom?.(r.eventId) : null, weg = !buiten(r) || (!!d && !d.laadt && (!!d.fout || punten(d).length < 8)); if (k.hidden !== weg) k.hidden = weg;
    const g = document.getElementById('routekeuze'), zonder = !d || d.laadt || !d.hart?.some((q) => q != null); if (g.hidden !== zonder) g.hidden = zonder;
  });
})();
