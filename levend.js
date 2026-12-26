// Lichaamsleeftijd als levende vorm. Groen als je jonger bent dan je leeftijd, oranje als je ouder bent; hoe hoger je tempo, hoe onrustiger hij beweegt.
// Tekent alleen als hij in beeld is. Kost een beeldje te veel tijd, dan gaat hij vanzelf naar half zoveel beelden.
(() => {
  const stil = matchMedia('(prefers-reduced-motion: reduce)'), TAU = Math.PI * 2, N = 60, vormen = [];
  const kleurVan = (naam) => { const e = document.createElement('i'); e.style.color = `var(${naam})`; document.getElementById('app').append(e); const c = getComputedStyle(e).color.match(/[\d.]+/g).slice(0, 3).map(Number); e.remove(); return c; };
  const maak = (ring) => {
    const doek = document.createElement('canvas'); doek.className = 'levend'; doek.setAttribute('aria-hidden', 'true'); ring.prepend(doek); ring.classList.add('leeft');
    const v = {ring, doek, x: doek.getContext('2d'), maat: 0, kleur: null, onrust: 0.5, schok: 0, begin: 0, zien: false, t: Math.random() * 90, deeltjes: []};
    for (let i = 0; i < 150; i++) v.deeltjes.push({a: Math.random() * TAU, f: 1 - Math.random() ** 2 * 0.52 - 0.05, w: (Math.random() - 0.5) * 0.1, r: 0.7 + Math.random() ** 3 * 2.8, s: Math.random() * TAU, h: 0.4 + Math.random() * 0.9});
    ring.addEventListener('pointerdown', () => { v.schok = 1; }); kijker.observe(doek); vormen.push(v); return v;
  };
  const kijker = new IntersectionObserver((l) => { l.forEach(({target, isIntersecting}) => { const v = vormen.find((q) => q.doek === target); if (!v) return; if (isIntersecting && !v.zien) v.begin = performance.now(); v.zien = isIntersecting; }); start(); });
  const teken = (v, nu, dt) => {
    const css = v.doek.clientWidth; if (!css || !v.kleur) return; const dpr = Math.min(2, devicePixelRatio || 1); if (v.maat !== css * dpr) { v.maat = css * dpr; v.doek.width = v.doek.height = v.maat; }
    const x = v.x, m = css / 2, groot = css > 150, in_ = stil.matches ? 1 : Math.min(1, (nu - v.begin) / 1100), zacht = 1 - (1 - in_) ** 3; v.schok *= Math.exp(-dt * 2.2); v.t += dt * (0.55 + v.onrust * 0.75 + v.schok * 2);
    const t = v.t, amp = (0.028 + 0.03 * v.onrust + 0.05 * v.schok + 0.05 * (1 - zacht)), R0 = m * 0.8 * (0.82 + 0.18 * zacht), [r, g, b] = v.kleur, k = (a) => `rgba(${r},${g},${b},${a})`;
    const R = (h) => R0 * (1 + amp * (Math.sin(2 * h + t * 0.7) + 0.75 * Math.sin(3 * h - t * 0.9 + 1.3) + 0.4 * Math.sin(5 * h + t * 1.1 + 4)));
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, css, css); x.translate(m, m); x.globalAlpha = zacht;
    const p = []; for (let i = 0; i < N; i++) { const h = (i / N) * TAU, q = R(h); p.push([Math.cos(h) * q, Math.sin(h) * q]); }
    const pad = new Path2D(); for (let i = 0; i < N; i++) { const a = p[i], c = p[(i + 1) % N], mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2; i ? pad.quadraticCurveTo(a[0], a[1], mx, my) : pad.moveTo((p[N - 1][0] + a[0]) / 2, (p[N - 1][1] + a[1]) / 2); if (!i) pad.quadraticCurveTo(a[0], a[1], mx, my); } pad.closePath();
    const gl = x.createRadialGradient(0, 0, R0 * 0.42, 0, 0, R0 * 1.12); gl.addColorStop(0, k(0)); gl.addColorStop(0.45, k(0.1)); gl.addColorStop(0.75, k(0.38)); gl.addColorStop(1, k(0.85)); x.fillStyle = 'rgba(8,12,14,.55)'; x.fill(pad); x.fillStyle = gl; x.fill(pad);
    x.strokeStyle = k(0.05); x.lineWidth = groot ? 16 : 8; x.stroke(pad); x.strokeStyle = k(0.12); x.lineWidth = groot ? 7 : 4; x.stroke(pad); x.strokeStyle = k(0.95); x.lineWidth = groot ? 1.6 : 1.2; x.stroke(pad);
    const n = groot ? 150 : 45, licht = [r, g, b].map((c) => Math.round(c + (255 - c) * 0.55)); x.fillStyle = `rgb(${licht})`;
    for (let i = 0; i < n; i++) { const d = v.deeltjes[i], h = d.a + t * d.w, q = R(h) * Math.min(0.96, d.f + 0.025 * Math.sin(t * d.h + d.s)); x.globalAlpha = zacht * Math.min(1, Math.max(0, (d.f - 0.4) * 2.1)) * (0.7 + 0.3 * Math.sin(t * d.h * 1.7 + d.s)); x.beginPath(); x.arc(Math.cos(h) * q, Math.sin(h) * q, d.r * (groot ? 1 : 0.6), 0, TAU); x.fill(); }
    x.globalAlpha = 1;
  };
  let loopt = false, vorige = 0, duur = 0, half = false, beurt = 0;
  const stap = (nu) => {
    const zicht = vormen.filter((v) => v.zien && v.kleur); if (!zicht.length || stil.matches) { loopt = false; zicht.forEach((v) => teken(v, nu, 0)); return; }
    requestAnimationFrame(stap); if (half && beurt++ % 2) return; const dt = Math.min(0.05, (nu - vorige) / 1000); vorige = nu;
    const a = performance.now(); zicht.forEach((v) => teken(v, nu, dt)); duur = duur * 0.95 + (performance.now() - a) * 0.05; if (duur > 5) half = true;
    window.levendMeting = {duur, half};
  };
  const start = () => { if (loopt) return; loopt = true; vorige = performance.now(); requestAnimationFrame(stap); };
  dash.onData(() => {
    const l = rows('lichaamsleeftijd')[0], tempo = rows('tempo')[0]?.tempo;
    all('[data-ring=leeftijd]').forEach((ring) => {
      if (ring.closest('.toneel')) return; const heeft = l?.leeftijd != null; let v = vormen.find((q) => q.ring === ring); if (!v) { if (!heeft) return; v = maak(ring); }
      ring.classList.toggle('leeft', heeft); v.kleur = heeft ? kleurVan(l.richting === 'jonger' ? '--action' : '--oranje') : null; v.onrust = tempo == null ? 0.5 : Math.max(0, Math.min(1, (tempo + 0.5) / 3));
      let sub = ring.querySelector('.levensub'); if (ring.closest('.summary')) { if (!sub) { sub = document.createElement('span'); sub.className = 'levensub'; ring.querySelector('.content').append(sub); } sub.textContent = heeft ? `${F.d1.format(l.verschil)} jaar ${l.richting}` : ''; sub.style.color = heeft && l.richting !== 'jonger' ? 'var(--oranje)' : 'var(--action)'; }
    });
    start();
  });
  // Voor de stilstaande beelden tijdens het schuiven: een gekopieerd canvas is leeg, dus het plaatje gaat apart mee
  window.kopieerDoek = (van, naar) => { const a = van.querySelectorAll('canvas'), b = naar.querySelectorAll('canvas'); a.forEach((c, i) => { if (!c.width || !b[i]) return; b[i].width = c.width; b[i].height = c.height; b[i].getContext('2d').drawImage(c, 0, 0); }); };
})();
