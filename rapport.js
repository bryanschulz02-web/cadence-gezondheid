// Gezondheidsrapport: één overzicht om te delen, bijvoorbeeld met je huisarts. De app maakt de pdf zelf, op dit toestel. Alleen gemeten waarden, geen eigen scores en geen oordeel.
(() => {
  const gem = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null), lang = {day: 'numeric', month: 'long', year: 'numeric'};
  // [veld, naam, eenheid, opmaak, telt vandaag nog door]
  const RIJEN = [['HR_REST', 'Rusthartslag', 'slagen/min', 'd0'], ['HR_AVG_DAILY', 'Gemiddelde hartslag, hele dag', 'slagen/min', 'd0', true], ['HR_NACHT', 'Gemiddelde hartslag tijdens slaap', 'slagen/min', 'd0'], ['HRV_LAST_NIGHT_AVG', 'HRV tijdens slaap', 'ms', 'd0'], ['RESPIRATION_RATE_AVG', 'Ademhaling', 'per min', 'd1'], ['SLEEP_DURATION', 'Slaapduur', 'uur:min', 'uur'], ['DAILY_STEPS', 'Stappen per dag', '', 'd0', true]];
  const maanden = (l, k) => { const m = new Map(); l.forEach((r) => { if (r[k] != null) m.set(r.date.slice(0, 7), [...(m.get(r.date.slice(0, 7)) || []), r[k]]); }); return new Map([...m].filter(([, v]) => v.length >= 10).map(([d, v]) => [d, gem(v)])); };
  const maak = () => {
    const alle = rows('dagreeks'); if (!alle.length) return null;
    const eind = alle[alle.length - 1].date, nu = Date.parse(eind), vandaag = eind === dagVan(0), oud = (r) => (nu - Date.parse(r.date)) / DAY;
    const regels = RIJEN.map(([k, naam, eenheid, fmt, loopt]) => {
      const l = alle.filter((r) => r[k] != null && !(loopt && vandaag && r.date === eind)), v = (n) => l.filter((r) => oud(r) < n).map((r) => r[k]), cel = (n, min) => { const q = v(n); return q.length >= min ? F[fmt].format(gem(q)) : '-'; };
      const half = v(183), g = gem(half), sd = half.length >= 30 ? Math.sqrt(gem(half.map((x) => (x - g) ** 2))) : null;
      return l.length >= 3 ? [naam + (eenheid ? ` (${eenheid})` : ''), cel(7, 3), cel(30, 10), cel(183, 30), sd == null ? '-' : `${F[fmt].format(g - sd)} tot ${F[fmt].format(g + sd)}`] : null;
    }).filter((r) => r?.slice(1).some((c) => c !== '-'));
    // De rusthartslag gaat een jaar terug, de rest een half jaar
    const jaar = rows('jaar').filter((r) => r.date <= eind), rust = maanden(jaar.length ? jaar : alle, 'HR_REST'), hrv = maanden(alle, 'HRV_LAST_NIGHT_AVG'), slaap = maanden(alle, 'SLEEP_DURATION'), namen = [...new Set([...rust.keys(), ...hrv.keys(), ...slaap.keys()])].sort().slice(-13);
    const naam = (m) => when(m + '-01', {month: 'long', year: 'numeric'}), c = (m, d, f) => (m.has(d) ? F[f].format(m.get(d)) : '-');
    const feit = (wat, m, k, l, eenheid) => { const q = l.filter((r) => r[k] != null && oud(r) < 30).map((r) => r[k]); if (m.size < 3 || q.length < 10) return null; const s_ = [...m].sort((a, b) => a[1] - b[1]), laag = s_[0], hoog = s_[s_.length - 1]; return `${wat}: de laatste 30 dagen gemiddeld ${F.d0.format(gem(q))} ${eenheid}. Laagste maand: ${naam(laag[0])} met ${F.d0.format(laag[1])}. Hoogste maand: ${naam(hoog[0])} met ${F.d0.format(hoog[1])}.`; };
    const j = persoon.leeftijd(eind), wie = [j == null ? null : `${j} jaar`, persoon.geslacht()].filter(Boolean).join(', ');
    return {eind, wie, van: jaar.length ? jaar[0].date : alle[0].date, regels, feiten: [feit('Rusthartslag', rust, 'HR_REST', alle, 'slagen per minuut'), feit('HRV', hrv, 'HRV_LAST_NIGHT_AVG', alle, 'ms')].filter(Boolean), maand: namen.map((d) => [naam(d), c(rust, d, 'd0'), c(hrv, d, 'd0'), c(slaap, d, 'uur')])};
  };
  const KOP = ['Meting', '7 dagen', '30 dagen', 'Half jaar', 'Meestal tussen'], KOPM = ['Maand', 'Rusthartslag', 'HRV (ms)', 'Slaapduur'];
  const UITLEG = 'Gemeten met een sporthorloge en opgehaald via OpenAthlete. De rusthartslag per maand gaat tot een jaar terug, de rest een half jaar. Dit is geen medische meting en geen diagnose. "Meestal tussen" is het gemiddelde van het half jaar, plus of min een standaardafwijking. Een streepje betekent: te weinig metingen.';

  /* ---------- pdf: tekst en lijnen, met de standaardletter Helvetica ---------- */
  const doek = document.createElement('canvas').getContext('2d'), breed = (t, g, vet) => { doek.font = `${vet ? 'bold ' : ''}100px Helvetica, Arial, sans-serif`; return (doek.measureText(t).width * g) / 100; };
  const schoon = (t) => String(t).replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014\u2212]/g, '-').replace(/\u2026/g, '...').replace(/[\u00A0\u202F\t]/g, ' ').replace(/[^\n\x20-\x7E\u00A1-\u00FF]/g, '?');
  const pdf = (r, vraag) => {
    const B = 595, H = 842, M_ = 48, paginas = [[]]; let y = 0;
    const p = () => paginas[paginas.length - 1], nieuw = (n) => { if (y + n > H - 56) { paginas.push([]); y = M_; } };
    const tekst = (t, x, yy, g = 10, {vet, grijs, rechts} = {}) => { t = schoon(t); if (rechts) x -= breed(t, g, vet); p().push(`${grijs ? '0.4 g' : '0 g'} BT /${vet ? 'F2' : 'F1'} ${g} Tf ${x.toFixed(2)} ${(H - yy).toFixed(2)} Td (${t.replace(/[\\()]/g, '\\$&')}) Tj ET`); };
    const lijn = (yy, dik) => p().push(`${dik ? '0' : '0.8'} G ${dik ? 0.8 : 0.5} w ${M_} ${(H - yy).toFixed(2)} m ${B - M_} ${(H - yy).toFixed(2)} l S`);
    const alinea = (t, g = 10, o = {}) => { schoon(t).split('\n').forEach((deel) => { let regel = ''; const zet = () => { nieuw(g * 1.45); y += g * 1.45; tekst(regel, M_, y, g, o); regel = ''; }; deel.split(' ').forEach((w) => { while (breed(w, g) > B - 2 * M_) { let n = w.length - 1; while (n > 1 && breed(w.slice(0, n), g) > B - 2 * M_) n--; if (regel) zet(); regel = w.slice(0, n); zet(); w = w.slice(n); } if (regel && breed(regel + ' ' + w, g, o.vet) > B - 2 * M_) zet(); regel += (regel ? ' ' : '') + w; }); zet(); }); };
    const kop = (t) => { nieuw(70); y += 30; tekst(t, M_, y, 13, {vet: true}); y += 4; };
    const tabel = (hoofd, rijen, xs) => { const rij = (r, vet) => { nieuw(19); y += 15; r.forEach((c, i) => tekst(c, i ? xs[i] : M_, y, 10, {vet, rechts: i > 0})); y += 5; lijn(y, vet); }; rij(hoofd, true); rijen.forEach((q) => rij(q)); };
    y = M_ + 16; tekst('Gezondheidsrapport', M_, y, 20, {vet: true}); y += 18; tekst(`Gemaakt op ${when(dagVan(0), lang)}. Metingen van ${when(r.van, lang)} tot en met ${when(r.eind, lang)}.`, M_, y, 10, {grijs: true});
    y += 26; tekst('Naam: ______________________________', M_, y); tekst(r.wie, B - M_, y, 10, {rechts: true}); y += 2;
    if (vraag) { kop('Wat ik wil bespreken'); alinea(vraag); }
    if (r.feiten.length) { kop('Verloop'); r.feiten.forEach((t) => alinea(t)); }
    kop('Gemiddelden'); tabel(KOP, r.regels, [0, 335, 390, 447, B - M_]);
    if (r.maand.length) { kop('Per maand'); tabel(KOPM, r.maand, [0, 300, 420, B - M_]); }
    y += 14; alinea(UITLEG, 8.5, {grijs: true});
    paginas.forEach((q, i) => { const t = `Pagina ${i + 1} van ${paginas.length}`; q.push(`0.4 g BT /F1 8.5 Tf ${(B - M_ - breed(t, 8.5)).toFixed(2)} 30 Td (${t}) Tj ET`); });
    const n = paginas.length, deel = ['<< /Type /Catalog /Pages 2 0 R /Lang (nl-NL) >>', `<< /Type /Pages /Count ${n} /Kids [${paginas.map((_, i) => `${6 + 2 * i} 0 R`).join(' ')}] >>`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>', '<< /Title (Gezondheidsrapport) >>'];
    paginas.forEach((q, i) => { const s_ = q.join('\n'); deel.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${B} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${7 + 2 * i} 0 R >>`, `<< /Length ${s_.length} >>\nstream\n${s_}\nendstream`); });
    let uit = '%PDF-1.4\n'; const plek = deel.map((d, i) => { const o = uit.length; uit += `${i + 1} 0 obj\n${d}\nendobj\n`; return o; }), x = uit.length;
    uit += `xref\n0 ${deel.length + 1}\n0000000000 65535 f \n${plek.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${deel.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${x}\n%%EOF`;
    return new Blob([Uint8Array.from(uit, (t) => t.charCodeAt(0))], {type: 'application/pdf'});
  };

  /* ---------- scherm ---------- */
  dash.onData(() => { if (current === 'rapport') dash.eens('jaar'); });
  const tabel = (hoofd, rijen) => { const t = h('table', 'rtabel' + (hoofd.length > 4 ? ' wijd' : '')), rij = (r, soort) => { const q = h('tr'); r.forEach((c, i) => { const e = h(i && soort === 'td' ? 'td' : 'th', i && soort === 'td' ? 'number' : '', c); e.scope = soort === 'th' ? 'col' : 'row'; q.append(e); }); return q; }; t.append(h('thead', '', rij(hoofd, 'th')), h('tbody', '', ...rijen.map((r) => rij(r, 'td')))); return h('div', 'rvak', t); };
  dash.draw('rapportinhoud', (el) => {
    const st = dash.data('dagreeks').status; if (st === 'loading') return; const r = st === 'ok' ? maak() : null; document.getElementById('rapportdeel').disabled = !r?.regels.length;
    if (!r?.regels.length) { el.replaceChildren(h('p', 'muted', st === 'error' ? 'Dit kon niet laden.' : 'Nog geen metingen voor een rapport.')); return; }
    el.replaceChildren(h('p', 'muted', `Metingen van ${when(r.van, lang)} tot en met ${when(r.eind, lang)}.`), ...r.feiten.map((t) => h('p', '', t)), h('h3', 'label', 'Gemiddelden'), tabel(KOP, r.regels), ...(r.maand.length ? [h('h3', 'label', 'Per maand'), tabel(KOPM, r.maand)] : []), h('p', 'muted', UITLEG));
  });
  document.getElementById('rapportdeel').addEventListener('click', async () => {
    const r = maak(), fout = document.getElementById('rapportfout'); fout.textContent = ''; if (!r) return;
    const naam = `gezondheidsrapport-${r.eind}.pdf`, b = pdf(r, document.getElementById('rapportvraag').value.trim()), f = new File([b], naam, {type: 'application/pdf'});
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({files: [f]})) { try { await navigator.share({files: [f]}); } catch (e) { if (e.name !== 'AbortError') fout.textContent = 'Delen lukte niet. Probeer het opnieuw.'; } return; }
    const a = h('a'); a.href = URL.createObjectURL(b); a.download = naam; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
  });
  window.rapport = {maak, pdf}; // voor de proef
})();
