// Extra, alleen met een eigen Garmin-koppeling: je hele dag. Hartslag, Body Battery, een geschatte stresslijn, belasting over de hele dag en hoe je 's nachts tot rust komt.
(() => {
  const PAUZE = 1200, TERUG = 28, $ = (id) => document.getElementById(id), plus = (d, n) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10), gem = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null), klem = (v, a, b) => Math.max(a, Math.min(b, v));
  // cijfers: per dag wat we ervan nodig hebben. ruw: de lijnen van de laatste dagen
  let cijfers = null, ruw = null, fout = null, bezig = false, wacht = 0, model = null, laadt = false;
  const lees = () => { cijfers ??= dash.bewaard('dagen') || {}; ruw ??= dash.bewaard('dagruw') || {}; }, nu = () => dash.params().end, dag = () => dash.params().dag || nu(), aan = () => !!window.koppeling?.instelling();
  const klok = (m) => String(Math.floor((((m % 1440) + 1440) % 1440) / 60)).padStart(2, '0') + ':' + String((((m % 60) + 60) % 60)).padStart(2, '0');

  window.dagleeg = () => { cijfers = ruw = nachten = null; fout = null; wacht = 0; lijnbak = []; belastingbak.clear(); }; // andere koppeling: opnieuw beginnen

  /* ---------- uit één dag halen wat we bewaren ---------- */
  const trainingen = (d) => { const l = []; rows('trainingen').filter((r) => r.date === d && r.start && r.movingMinutes > 0).forEach((r) => { const van = Number(r.start.slice(11, 13)) * 60 + Number(r.start.slice(14, 16)); if (!l.some((q) => Math.abs(q.van - van) <= 10)) l.push({van, tot: van + Math.round(r.movingMinutes), sport: r.sport}); }); return l; };
  const slaap = (r) => (r?.momenten || []).filter((m) => m.soort === 'SLEEP' || m.soort === 'NAP').map((m) => ({van: m.van, tot: m.van + m.duur}));
  const binnen = (t, l) => l.some((q) => t >= q.van && t <= q.tot);
  const verwerk = (d, r, volgende) => {
    const s_ = [...slaap(r), ...slaap(volgende).map((q) => ({van: q.van + 1440, tot: q.tot + 1440}))], tr = trainingen(d), tel = {}; let som = 0, w = 0;
    r.hart.forEach(([t, v], i) => { if (binnen(t, s_)) return; const m = Math.min(4, i < r.hart.length - 1 ? r.hart[i + 1][0] - t : 2); tel[v] = (tel[v] || 0) + m; if (!binnen(t, tr)) { som += v * m; w += m; } });
    return {hist: Object.entries(tel).map((q) => q.join(':')).join(' '), min: Object.values(tel).reduce((a, b) => a + b, 0), wakker: w >= 180 ? som / w : null, rust: r.rust, op: dagVan(0)};
  };
  // Nacht naar dag d: slaap kan voor middernacht beginnen, dus ook de dag ervoor telt mee
  const nachtcijfers = (r, vorige, wakker) => {
    const s_ = (r?.momenten || []).filter((m) => m.soort === 'SLEEP').sort((a, b) => b.duur - a.duur)[0]; if (!s_ || s_.duur < 180 || (s_.van < 0 && !vorige)) return null;
    const p = [...(vorige?.hart || []).map(([t, v]) => [t - 1440, v]), ...r.hart].filter(([t]) => t >= s_.van && t <= s_.van + s_.duur); if (p.length < s_.duur / 4) return null;
    const glad = p.map(([t]) => gem(p.filter((q) => Math.abs(q[0] - t) <= 5).map((q) => q[1]))), laag = Math.min(...glad), punt = p[glad.indexOf(laag)][0], g = gem(p.map((q) => q[1]));
    return {na: p[glad.findIndex((v) => v <= laag + 3)][0] - s_.van, punt, deel: (punt - s_.van) / s_.duur, laag: Math.round(laag), daling: wakker ? 100 * (1 - g / wakker) : null};
  };

  /* ---------- ophalen: rustig, dag voor dag terug ---------- */
  const nodig = (d) => { const c = cijfers[d]; if (!c) return true; if (c.leeg) return d >= plus(nu(), -1) && c.op !== nu() + uur(); if (ruw[d] && !ruw[d].batterij.length && d >= plus(nu(), -3) && Date.now() - (c.tijd || 0) > 6e5) return true; if (c.half) return Date.now() - (c.tijd || 0) > 36e5; return d === nu() ? Date.now() - (c.tijd || 0) > 6e5 : c.op <= d; }, uur = () => new Date().getHours();
  // Ademhaling, stress en slaapbehoefte per nacht, een maand per keer. De eerste keer een half jaar terug, daarna alleen de laatste maand
  let nachten = null; const leesN = () => { nachten ??= dash.bewaard('garminnachten') || {l: {}, tot: null, op: 0}; return nachten; };
  window.garminnacht = (d) => (aan() ? leesN().l[d] || null : null); window.garminadem = () => aan() && Object.values(leesN().l).some((q) => q.a != null);
  const haalNachten = async (k) => {
    leesN(); const eind = nu(), terug = nachten.terug ?? 0; if (nachten.oud > Date.now()) return; if (terug >= 6 && (nachten.l[eind] || Date.now() - nachten.op < 18e5)) return;
    for (let i = terug < 6 ? terug : 0; i < (terug < 6 ? 6 : 1); i++) {
      let r; try { r = await koppeling.vraag(k, plus(eind, -31 * i), 'nachten'); } catch (e) { if (e.message !== 'oud') throw e; nachten.oud = Date.now() + 36e5; return; } // het programma in Cloudflare kent dit nog niet: de rest gaat gewoon door
      r.nachten.forEach((n) => { nachten.l[n.datum] = {a: n.adem?.[0] ?? null, l: n.adem?.[1] ?? null, h: n.adem?.[2] ?? null, s: n.stress ?? null, n: n.nodig?.[1] ?? n.nodig?.[0] ?? null}; });
      if (terug < 6) nachten.terug = i + 1; nachten.op = Date.now(); nachten.l = Object.fromEntries(Object.entries(nachten.l).filter(([d]) => d > plus(eind, -200))); if (koppeling.instelling()?.code !== k.code) return; const {oud, ...houd} = nachten; dash.bewaar('garminnachten', houd); await new Promise((w) => setTimeout(w, PAUZE));
    }
    toon();
  };
  const nodigN = () => { leesN(); return !(nachten.oud > Date.now()) && ((nachten.terug ?? 0) < 6 || (!nachten.l[nu()] && Date.now() - nachten.op > 18e5)); };
  const haal = async () => {
    if (bezig || !aan() || document.hidden || Date.now() < wacht || !nu() || dash.data('trainingen').status === 'loading') return; lees();
    const lijst = [dag(), ...Array.from({length: TERUG}, (_, i) => plus(nu(), -i))].filter((d, i, l) => l.indexOf(d) === i && nodig(d)); if (!lijst.length && !nodigN()) return;
    bezig = true; const k = koppeling.instelling(), vers = {}; let n = 0;
    try {
      if (lijst[0] !== nu()) await haalNachten(k);
      for (const d of lijst) {
        if (koppeling.instelling()?.code !== k.code || document.hidden) break;
        const r = await koppeling.vraag(k, d, 'dag'); fout = null;
        if (r.leeg || r.hart.length < 5) cijfers[d] = {leeg: true, op: d >= plus(nu(), -1) ? nu() + uur() : nu()};
        else { vers[d] = r; const na = vers[plus(d, 1)] || ruw[plus(d, 1)]; cijfers[d] = {...cijfers[d], ...verwerk(d, r, na), leeg: undefined, half: r.compleet === false || undefined, tijd: Date.now()}; }
        for (const e of [d, plus(d, 1)]) { const a = vers[e] || ruw[e], v = vers[plus(e, -1)] || ruw[plus(e, -1)]; if (a && cijfers[e] && !cijfers[e].leeg) { const c = nachtcijfers(a, v, cijfers[plus(e, -1)]?.wakker); if (c) cijfers[e].nacht = c; } }
        if (vers[d]) ruw[d] = r; const houd = Object.keys(ruw).sort().reverse().filter((e, i) => i < 4 || e === dag()); ruw = Object.fromEntries(houd.map((e) => [e, ruw[e]]));
        if (++n === 1 || n % 7 === 0) toon(); await new Promise((w) => setTimeout(w, PAUZE)); if (d === nu()) await haalNachten(k);
      }
    } catch (e) { fout = e.message; console.warn('dag', e.message); wacht = Date.now() + (e.message === 'oud' ? 36e5 : 6e5); }
    bezig = false; cijfers = Object.fromEntries(Object.entries(cijfers).filter(([d]) => d > plus(nu(), -90))); if (aan()) { dash.bewaar('dagen', cijfers); dash.bewaar('dagruw', ruw); } toon();
  };
  const toon = () => { belastingbak.clear(); lijnbak = []; dash.setParams({}); };

  /* ---------- belasting over de hele dag ---------- */
  // TRIMP van Banister per minuut wakker, vanaf 30% van je hartslagreserve. Geeft null als de dag niet goed gemeten is
  const belastingbak = new Map();
  window.dagbelasting = (d) => {
    if (!aan()) return null; lees(); const c = cijfers[d], g = persoon.geslacht(), max = persoon.maxHart()?.v; if (!c?.hist || !g || !max || (d !== nu() && c.min < 480)) return null;
    const rust = rows('halfjaar').find((r) => r.date === d)?.HR_REST ?? c.rust; if (!rust || max - rust < 60) return null; const s_ = [d, c.tijd, rust, max, g].join(); if (belastingbak.has(s_)) return belastingbak.get(s_);
    const [a, b] = g === 'vrouw' ? [0.86, 1.67] : [0.64, 1.92], v = c.hist.split(' ').reduce((t, q) => { const [h_, m] = q.split(':').map(Number), x = klem((h_ - rust) / (max - rust), 0, 1); return x < 0.3 ? t : t + m * x * a * Math.exp(b * x); }, 0); belastingbak.set(s_, v); return v;
  };

  /* ---------- stresslijn: lineair model uit stress/model.py ---------- */
  const glad = (x, w) => { const c = [0]; x.forEach((v) => c.push(c[c.length - 1] + v)); return x.map((_, i) => { const a = Math.max(0, i - w), b = Math.min(x.length, i + w + 1); return (c[b] - c[a]) / (b - a); }); };
  const sd = (x, w) => { const a = glad(x.map((v) => v * v), w), b = glad(x, w); return a.map((v, i) => Math.sqrt(Math.max(0, v - b[i] * b[i]))); };
  const opT = (t, p) => { let j = 0; return t.map((x) => { if (x <= p[0][0]) return p[0][1]; if (x >= p[p.length - 1][0]) return p[p.length - 1][1]; while (p[j + 1][0] < x) j++; const [a, v] = p[j], [b, w] = p[j + 1]; return v + ((w - v) * (x - a)) / (b - a); }); };
  window.schatStress = (r, act, totaal, M = model) => {
    if (!M || r.hart.length < 60) return null;
    const t = []; for (let i = 0; i <= r.hart[r.hart.length - 1][0]; i += 3) t.push(i); const N = t.length, H = opT(t, r.hart), u = []; for (let i = 0; i < r.hart[r.hart.length - 1][0]; i += 60) u.push(i); if (u.length < 2) return null; const bu = r.batterij.length > 2 ? opT(u, r.batterij) : u.map(() => 55), B = opT(t, u.map((q, i) => [q, bu[i]])), s_ = [...H].sort((a, b) => a - b), med = N % 2 ? s_[N >> 1] : (s_[(N >> 1) - 1] + s_[N >> 1]) / 2, rust = r.rust || s_[Math.floor(N * 0.03)], sl = slaap(r), G = (w) => glad(H, w);
    const X = [H.map((v) => v - rust), t.map((q) => +binnen(q, sl)), t.map((q) => +binnen(q, act)), t.map((q) => Math.log1p(act.reduce((m, a) => (q > a.tot ? Math.min(m, q - a.tot) : m), 600))), t.map((q) => q / 60)];
    for (const w of [1, 3, 7, 15, 30]) X.push(G(w).map((v) => v - rust)); for (const w of [2, 5, 10]) X.push(sd(H, w).map((v) => Math.log(v + 0.5)));
    const min = (a, b) => a.map((v, i) => v - b[i]); X.push(min(G(1), G(10)), min(G(2), G(30)), H.map((v) => v - med)); for (const w of [2, 5, 10, 20]) X.push(B.map((_, i) => { const a = Math.max(0, i - w), c = Math.min(N - 1, i + w); return (B[c] - B[a]) / (((c - a) * 3) / 60 + 1e-9); })); X.push(B);
    const Z = t.map((_, i) => X.map((x, k) => klem((x[i] - M.m[k]) / M.s[k], -5, 5))), in_ = (w) => Z.map((z) => z.reduce((a, v, k) => a + v * w[k], 0)), p = in_(M.w).map((v) => klem(v + M.b, 0, 99)), q = [...p], som = totaal ? totaal.reduce((a, b) => a + b, 0) : 0;
    if (som >= 120) {
      const n = Math.min(N, Math.round(som / 3)), los = in_(M.u).map((v, i) => [v + 1e3 * X[2][i], i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, n).map((a) => a[1]).sort((a, b) => a - b), o = [...los].sort((a, b) => p[a] - p[b] || a - b), rand = [0, 25.5, 50.5, 75.5, 100]; let tot = 0, van = 0;
      totaal.forEach((m, z) => { tot += m; const eind = Math.round((tot / som) * n), i = o.slice(van, eind); van = eind; if (!i.length) return; const lo = p[i[0]], hi = p[i[i.length - 1]]; i.forEach((j) => { q[j] = rand[z] + 0.5 + (rand[z + 1] - rand[z] - 1.1) * (z ? (p[j] - lo) / (hi - lo + 1e-6) : klem(p[j] / Math.max(hi, 1), 0, 1)); }); });
    }
    return {t, v: q};
  };
  const laadModel = () => { if (model || laadt) return; laadt = true; fetch('stressmodel.json').then((r) => { if (!r.ok) throw new Error('model'); return r.json(); }).then((j) => { model = j; laadt = false; lijnbak = []; dash.draw('daglijn'); dash.draw('dagkop'); }).catch((e) => { console.warn('stress', e.message); setTimeout(() => { laadt = false; }, 3e4); }); };
  let lijnbak = [];
  const stress = (d) => { const r = ruw[d]; if (!r) return null; laadModel(); const z = rows('stresszones').find((q) => q.date === d), s_ = [d, r.hart.length, r.batterij.length, !!model, z && [z.rust, z.laag, z.midden, z.hoog].join()].join('|'); if (lijnbak[0] !== s_) { const m = schatStress(r, trainingen(d), z ? [z.rust, z.laag, z.midden, z.hoog] : null); lijnbak = [s_, m && glad(m.v, 2).map((v, i) => [m.t[i], klem(v, 0, 100) * 0.03])]; } return lijnbak[1]; };

  /* ---------- tekenen ---------- */
  const NIVEAU = [[1, 'Laag', 'var(--sleep)'], [2, 'Gemiddeld', 'var(--action)'], [9, 'Hoog', 'var(--oranje)']], niveau = (v) => NIVEAU.find((q) => v < q[0]); let nr = 0;
  const PUNT = {stress, hart: (d) => ruw[d]?.hart, batterij: (d) => ruw[d]?.batterij};
  const leeg = (el, d) => { const c = cijfers[d]; el.replaceChildren(h('p', 'muted', fout && !ruw[d] ? koppeling.FOUT[fout] : c?.leeg ? 'Garmin heeft van deze dag nog geen gegevens.' : 'Laden…')); };
  dash.draw('stressnoot', (el) => { const r = aan() && ruw[dag()]; el.textContent = `Schaal van 0 tot 3, zoals bij WHOOP. Een eigen schatting uit je hartslag${r && r.batterij.length < 3 ? '. Je Body Battery van deze dag ontbreekt, dus hij is wat minder nauwkeurig' : ' en Body Battery. In onze test zat hij gemiddeld 0,2 naast de stress van Garmin'}.`; });
  dash.draw('daglijn', (el) => {
    if (!aan()) return; lees(); const d = dag(), wat = el.dataset.wat, r = ruw[d], p = r && PUNT[wat](d); if (!r) { leeg(el, d); return; } if (!p || p.length < 3) { el.replaceChildren(h('p', 'muted', wat === 'stress' && !model ? 'Laden…' : 'Nog te weinig metingen.')); return; }
    el.replaceChildren(); const v = p.map((q) => q[1]), sc = wat === 'stress' ? {min: 0, max: 3, guides: [3, 2, 1, 0]} : wat === 'batterij' ? {min: 0, max: 100, guides: [100, 75, 50, 25, 0]} : scale(v, 60), tekst = wat === 'stress' ? (g) => F.d1.format(g) : String;
    const naam = {stress: 'Stress', hart: 'Hartslag', batterij: 'Body Battery'}[wat], f = frame(el, `${naam} door de dag, van ${tekst(Math.min(...v))} tot ${tekst(Math.max(...v))}`, sc.guides, tekst), x = (t) => f.left + (klem(t, 0, 1440) / 1440) * (f.right - f.left), y = (q) => f.bottom - ((klem(q, sc.min, sc.max) - sc.min) / (sc.max - sc.min)) * (f.bottom - f.top);
    const s_ = [...slaap(r), ...slaap(ruw[plus(d, 1)]).map((q) => ({van: q.van + 1440, tot: q.tot + 1440}))].filter((q) => q.van < 1440), tr = trainingen(d);
    [[s_, 'var(--sleep)'], [tr, 'var(--strain)']].forEach(([l, k]) => l.forEach((q) => { const a = x(q.van), w = Math.max(2, x(q.tot) - a); f.svg.append(s('rect', {x: a, y: f.top, width: w, height: f.bottom - f.top, style: `fill: ${k}; fill-opacity: .13`}), s('rect', {x: a, y: f.top - 3, width: w, height: 3, rx: 1.5, style: `fill: ${k}`})); }));
    sc.guides.forEach((g) => f.svg.append(s('path', {class: 'grid', d: `M${f.left} ${y(g)}H${f.right}`}), s('text', {class: 'axis', x: 0, y: y(g) + 3.5}, tekst(g))));
    let kleur = wat === 'hart' ? 'var(--strain)' : 'var(--recovery)'; if (wat === 'stress') { const id = 'stressverloop' + ++nr, g = s('linearGradient', {id, gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0, y1: y(0), y2: y(3)}); [[0, 'var(--sleep)'], [0.28, 'var(--sleep)'], [0.42, 'var(--action)'], [0.6, 'var(--action)'], [0.75, 'var(--oranje)'], [1, 'var(--oranje)']].forEach(([o, k]) => g.append(s('stop', {offset: o, style: `stop-color: ${k}`}))); f.svg.append(g); kleur = `url(#${id})`; }
    const gat = wat === 'batterij' ? 130 : 20; let q = ''; p.forEach(([t, w], i) => { q += (i && t - p[i - 1][0] <= gat ? 'L' : 'M') + x(t).toFixed(1) + ' ' + y(w).toFixed(1); }); f.svg.append(s('path', {class: 'lijn', d: q, style: `stroke: ${kleur}`}));
    const l = p[p.length - 1]; if (d === nu()) f.svg.append(s('path', {class: 'streep', d: `M${x(l[0])} ${f.top}V${f.bottom}`}), s('circle', {class: 'punt', cx: x(l[0]), cy: y(l[1]), r: 3.4, style: `stroke: ${wat === 'stress' ? niveau(l[1])[2] : kleur}`}));
    [0, 360, 720, 1080, 1440].forEach((t, i) => f.svg.append(s('text', {x: x(t), y: f.H - 6, 'text-anchor': i === 0 ? 'start' : i === 4 ? 'end' : 'middle'}, t === 1440 ? '24:00' : klok(t))));
    if (!el.dataset.klein) probe(el, f, p.map((a) => x(a[0])), (i) => [klok(p[i][0]), wat === 'stress' ? `${tekst(p[i][1])} ${niveau(p[i][1])[1].toLowerCase()}` : p[i][1] + (wat === 'hart' ? ' bpm' : '')]);
  });
  dash.draw('dagkop', (el) => {
    if (!aan()) return; lees(); const d = dag(), r = ruw[d], w = el.dataset.wat; if (!r) { el.textContent = w === 'batterijnu' ? 'Meer' : ''; return; } const b = r.batterij, laatste = b[b.length - 1]?.[1];
    if (w === 'batterijnu') el.textContent = laatste == null ? 'Meer' : `Body Battery ${laatste}`; else if (w === 'batterij') el.textContent = b.length ? (d === nu() ? `Nu ${laatste}, h` : 'H') + `oogste ${Math.max(...b.map((q) => q[1]))}, laagste ${Math.min(...b.map((q) => q[1]))}` : ''; else if (w === 'hart') el.textContent = `Hoogste ${Math.max(...r.hart.map((q) => q[1]))} bpm`;
    else { const p = stress(d), l = p?.[p.length - 1]; el.textContent = !p ? '' : d === nu() ? `${F.d1.format(l[1])} ${niveau(l[1])[1].toLowerCase()} om ${klok(l[0])}` : `Gemiddeld ${F.d1.format(gem(p.map((q) => q[1])))}`; }
  });
  const SOORT = {SLEEP: 'Slaap', NAP: 'Dutje', ACTIVITY: 'Training', STRESS: 'Hoge stress', RECOVERY: 'Rustmoment', REST: 'Rustmoment'};
  dash.draw('dagmomenten', (el) => { if (!aan()) return; lees(); const l = (ruw[dag()]?.momenten || []).filter((m) => SOORT[m.soort] && m.effect).sort((a, b) => a.van - b.van); el.replaceChildren(...l.map((m) => { const n = h('span', 'number', (m.effect > 0 ? '+' : '') + m.effect); n.style.color = m.effect > 0 ? 'var(--action)' : 'var(--oranje)'; return h('div', 'momentrij', h('span', '', SOORT[m.soort], h('span', 'muted', `${klok(m.van)} tot ${klok(m.van + m.duur)}`)), n); })); });
  dash.draw('totrust', (el) => {
    if (!aan()) return; lees(); const d = rows('laatsteNacht')[0]?.date, n = cijfers[d]?.nacht; if (!n) { el.replaceChildren(h('p', 'muted', 'Laden…')); return; }
    const voor = Object.entries(cijfers).filter(([e, c]) => c.nacht && e < d && e >= plus(d, -28)).map(([, c]) => c.nacht), basis = (k) => { const v = voor.map((q) => q[k]).filter((q) => q != null); return v.length >= 5 ? gem(v) : null; }, duur = (m) => (m < 5 ? 'Meteen' : m < 60 ? `${Math.round(m)} min` : F.uur.format(m / 60) + ' uur');
    const rij = (naam, uitleg, w, b) => h('div', 'momentrij', h('span', '', naam, h('span', 'muted', uitleg)), h('span', 'number', w, b ? h('small', 'muted', b) : '')), g = basis('na'), dl = basis('daling');
    el.replaceChildren(rij('Hartslag laag', 'Tijd na het inslapen', duur(n.na), g == null ? '' : `meestal ${duur(g).toLowerCase()}`), rij('Laagste punt', `${n.laag} bpm gemiddeld over 10 minuten, op ${Math.round(100 * n.deel)}% van je nacht`, klok(n.punt), ''), n.daling == null ? '' : rij('Daling', 'Lager dan overdag, buiten trainingen', Math.round(n.daling) + '%', dl == null ? '' : `meestal ${Math.round(dl)}%`));
    if (g != null && (n.na > g + 45 || (dl != null && n.daling != null && n.daling < dl - 7))) el.append(h('p', 'muted', 'Je kwam minder snel tot rust dan je gewend bent. Dat komt vaker voor na alcohol, laat eten, laat trainen of stress.'));
  });
  dash.onData(() => {
    const uit = !aan(); if (!uit) lees(); [['dagkaart', uit], ['stresslijn', uit], ['totrust', uit || !cijfers[rows('laatsteNacht')[0]?.date]?.nacht]].forEach(([id, v]) => { const el = $(id); if (el && el.hidden !== v) el.hidden = v; });
    if (uit) { cijfers = ruw = nachten = null; belastingbak.clear(); lijnbak = []; return; } if (!bezig) setTimeout(haal, 400);
  });
  addEventListener('visibilitychange', () => { if (!document.hidden) { wacht = Math.min(wacht, Date.now() + 3e4); setTimeout(haal, 1500); } });
})();
