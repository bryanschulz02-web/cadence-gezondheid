// Schat per twee minuten je slaapfase uit hartslag en HRV, passend bij de totalen per fase die je horloge geeft. Fases: 0 diep, 1 licht, 2 REM, 3 wakker.
(() => {
  let M = null, bezig = null; const G = 1.5, reeks = (n, f) => Array.from({length: n}, (_, i) => f(i)), klem = (v, a, b) => Math.max(a, Math.min(b, v));
  const gem = (l) => l.reduce((a, b) => a + b, 0) / l.length, mediaan = (l) => { const s_ = [...l].sort((a, b) => a - b), h_ = s_.length >> 1; return s_.length % 2 ? s_[h_] : (s_[h_ - 1] + s_[h_]) / 2; }, spreiding = (l) => { const g = gem(l); return Math.sqrt(gem(l.map((v) => (v - g) ** 2))); };
  const opT = (t, p) => { let j = 0; return t.map((x) => { if (x <= p[0][0]) return p[0][1]; while (j < p.length - 2 && p[j + 1][0] < x) j++; const [a, v] = p[j], [b, w] = p[j + 1]; return x >= p[p.length - 1][0] ? p[p.length - 1][1] : v + ((w - v) * (x - a)) / (b - a); }); };
  const glad = (x, w) => { const c = [0]; x.forEach((v) => c.push(c[c.length - 1] + v)); return x.map((_, i) => { const a = Math.max(0, i - w), b = Math.min(x.length, i + w + 1); return (c[b] - c[a]) / (b - a); }); };
  const sd = (x, w) => { const a = glad(x.map((v) => v * v), w), b = glad(x, w); return a.map((v, i) => Math.sqrt(Math.max(0, v - b[i] * b[i]))); }, helling = (x) => x.map((_, i) => (i === 0 ? x[1] - x[0] : i === x.length - 1 ? x[i] - x[i - 1] : (x[i + 1] - x[i - 1]) / 2));
  const kenmerken = (n, hart, hrv, bat) => {
    const t = []; for (let i = 1; i < n; i += 2) t.push(i); const N = t.length, H = opT(t, hart), lv = opT(t, hrv).map(Math.log), B = bat.length > 3 ? opT(t, bat) : null, hm = mediaan(H), hs = spreiding(H) + 1, vm = mediaan(lv), vs = spreiding(lv) + 0.05, hz = H.map((v) => (v - hm) / hs), vz = lv.map((v) => (v - vm) / vs);
    const X = [t.map((v) => v / 60), t.map((v) => v / n), t.map((v) => (n - v) / 60)];
    for (const w of [1, 3, 7, 15, 30]) X.push(glad(hz, w), glad(vz, w));
    for (const w of [3, 7, 15]) X.push(sd(H, w).map((v) => Math.log(v + 0.3)), sd(vz, w));
    for (const w of [5, 10, 20]) for (const z of [glad(hz, 2), glad(vz, 2)]) X.push(z.map((v, i) => (i + w < N ? z[i + w] : z[N - 1]) - v), z.map((v, i) => v - (i - w >= 0 ? z[i - w] : z[0])));
    const min = (a, b) => a.map((v, i) => v - b[i]); X.push(min(glad(hz, 3), glad(hz, 25)), min(glad(vz, 3), glad(vz, 25)), helling(hz).map(Math.abs), B ? helling(glad(B, 7)) : t.map(() => M.m[X.length + 3]));
    for (let j = -10; j <= 10; j += 2) X.push(hz.map((_, i) => hz[klem(i + j, 0, N - 1)]), vz.map((_, i) => vz[klem(i + j, 0, N - 1)]));
    // Laag, midden en hoog in de buurt, rangorde in de nacht en sprongen
    const deel = (l, p) => { const q = p * (l.length - 1), a = Math.floor(q); return l[a] + (q - a) * ((l[a + 1] ?? l[a]) - l[a]); };
    for (const z of [hz, vz]) {
      for (const r of [3, 8]) { const w = z.map((_, i) => reeks(2 * r + 1, (j) => z[klem(i + j - r, 0, N - 1)]).sort((a, b) => a - b)); for (const p of [0.1, 0.5, 0.9]) X.push(w.map((l) => deel(l, p))); }
      const rang = []; z.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).forEach(([, i], j) => { rang[i] = j / N; }); X.push(glad(rang, 3), z.map((v, i) => Math.abs(v - (i ? z[i - 1] : z[0]))));
    }
    return {N, X};
  };
  const KI = [0, 1, 2, 3, 4, 7, 8, 11, 12]; // uur, deel, rest en de gladde lijnen over 1, 7 en 30 vakken
  // Klein netwerk dat de nacht vooruit en achteruit leest. Geeft per vak de log van de kans
  const sig = (v) => 1 / (1 + Math.exp(-v)), maal = (W, x, b) => W.map((w, i) => { let t = b ? b[i] : 0; for (let k = 0; k < x.length; k++) t += w[k] * x[k]; return t; });
  const gru = (n, a, x) => { const g = (q) => n[`g.${q}_l0${a}`], WI = g('weight_ih'), WH = g('weight_hh'), BI = g('bias_ih'), BH = g('bias_hh'), H = BI.length / 3; let u = new Array(H).fill(0); return x.map((v) => { const i = maal(WI, v, BI), t = maal(WH, u, BH); u = u.map((oud, k) => { const r = sig(i[k] + t[k]), z = sig(i[H + k] + t[H + k]); return (1 - z) * Math.tanh(i[2 * H + k] + r * t[2 * H + k]) + z * oud; }); return u; }); };
  const netwerk = (Z) => { const som = Z.map(() => [0, 0, 0, 0]); for (const n of M.net) { const x = Z.map((z) => maal(n['a.weight'], z, n['a.bias']).map(Math.tanh)), v = gru(n, '', x), a = gru(n, '_reverse', [...x].reverse()).reverse(); Z.forEach((_, i) => { const o = maal(n['o.weight'], [...v[i], ...a[i]], n['o.bias']), top = Math.max(...o), e = o.map((q) => Math.exp(q - top)), t = e.reduce((p, q) => p + q, 0); e.forEach((q, k) => { som[i][k] += q / t / M.net.length; }); }); } return som.map((p) => p.map((q) => Math.log(q + 1e-4))); };
  const kansen = ({N, X}) => { const alle = reeks(N, (i) => X.map((x, k) => klem((x[i] - M.m[k]) / M.s[k], -4, 4))), net = netwerk(alle); return alle.map((Z, i) => {
    const a = KI.map((k) => Z[k]), P = [...Z, ...Z.map((v) => v * v)]; for (let p = 0; p < a.length - 1; p++) for (let q = p + 1; q < a.length; q++) P.push(a[p] * a[q]);
    const E = M.W.map((w) => w.reduce((t, v, k) => t + v * P[k], 0)), top = Math.max(...E), l = Math.log(E.reduce((t, v) => t + Math.exp(v - top), 0)) + top; return E.map((v, k) => ((Math.max(v - l, -9.2) + net[i][k]) / 2) * G);
  }); };
  const pad = (E, b) => { const n = E.length, terug = [], F4 = [0, 1, 2, 3]; let S = E[0].map((v, k) => v + b[k]); for (let i = 1; i < n; i++) { const van = [], nieuw = F4.map((k) => { let best = 0; for (let j = 1; j < 4; j++) if (S[j] + M.T[j][k] > S[best] + M.T[best][k]) best = j; van.push(best); return S[best] + M.T[best][k] + E[i][k] + b[k]; }); terug.push(van); S = nieuw; } const y = [S.indexOf(Math.max(...S))]; for (let i = n - 2; i >= 0; i--) y.push(terug[i][y[y.length - 1]]); return y.reverse(); };
  // som: minuten diep, licht, REM en wakker. Schuift elke fase tot de totalen kloppen
  window.laadFasen = () => (bezig ??= fetch('fasenmodel.json').then((r) => { if (!r.ok) throw new Error('model'); return r.json(); }).then((j) => { M = j; }).catch((e) => { bezig = null; throw e; }));
  window.fasenKlaar = () => !!M;
  window.schatFasen = ({van, tot, hart, hrv, batterij}, som) => {
    const n = Math.round((tot - van) / 6e4); if (!M || n < 120 || hart.length < n / 5 || hrv.length < n / 12 || som.some((v) => v == null) || Math.abs(som.reduce((a, b) => a + b, 0) - n) > 20) return null;
    const E = kansen(kenmerken(n, hart, hrv, batterij)), doel = som.map((v) => v / 2), b = [0, 0, 0, 0]; let best = null;
    for (let r = 0; r < 40; r++) { const y = pad(E, b), tel = [0, 0, 0, 0]; y.forEach((k) => tel[k]++); const fout = tel.reduce((t, v, k) => t + Math.abs(v - doel[k]), 0); if (!best || fout < best[0]) best = [fout, y]; if (fout <= 4) break; doel.forEach((d, k) => { b[k] += klem((d - tel[k]) / Math.max(d, 8), -1, 1) * (r < 25 ? 1.2 : 0.4); }); }
    return best[1];
  };
})();
