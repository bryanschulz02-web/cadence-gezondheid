/* Grafieken in de stijl van style.css. Geen andere bibliotheken nodig.
   Elke functie tekent in het element dat je meegeeft en kan opnieuw worden aangeroepen met nieuwe data. */
(() => {
  const W = 310;
  let count = 0;
  const f = (n) => Number(n.toFixed(1));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const draw = (target, height, label, body) => {
    const el = typeof target === "string" ? document.querySelector(target) : target;
    el.innerHTML = `<svg class="chart" role="img" aria-label="${esc(label)}" viewBox="0 0 ${W} ${height}" fill="none">${body}</svg>`;
  };

  // Vloeiende lijn die nooit boven of onder de echte meetpunten uitschiet
  const smooth = (p) => {
    if (p.length < 2) return p.length ? `M${f(p[0][0])} ${f(p[0][1])}` : "";
    const d = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0]));
    const m = p.map((_, i) => {
      if (i === 0) return d[0];
      if (i === d.length) return d[i - 1];
      return d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
    });
    let out = `M${f(p[0][0])} ${f(p[0][1])}`;
    for (let i = 0; i < d.length; i++) {
      const h = (p[i + 1][0] - p[i][0]) / 3;
      out += `C${f(p[i][0] + h)} ${f(p[i][1] + m[i] * h)} ${f(p[i + 1][0] - h)} ${f(p[i + 1][1] - m[i + 1] * h)} ${f(p[i + 1][0])} ${f(p[i + 1][1])}`;
    }
    return out;
  };

  /* Trendlijn met kleur per hoogte (blauw is hoog, geel is laag); het laatste punt is vandaag.
     trend("#week", { label, values: [54, 31], labels: ["Fri", "Sat"], min: 0, max: 100, guides: [100, 67, 33, 0] }) */
  const trend = (target, { label, values, labels, min = 0, max = 100, guides = [100, 67, 33, 0] }) => {
    const id = `trend-${++count}`;
    const x = (i) => (values.length < 2 ? 300 : 30 + (i * 270) / (values.length - 1));
    const y = (v) => 84 - ((v - min) / (max - min)) * 80;
    const last = values.length - 1;
    const stops = [0.22, 0.33, 0.45, 0.57, 0.69].map((o, i) => `<stop offset="${o}" style="stop-color: var(--trend-${i + 1})"/>`).join("");
    draw(target, 108, label,
      `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="4" x2="0" y2="84">${stops}</linearGradient></defs>` +
      guides.map((g) => `<path class="grid" d="M30 ${f(y(g))}H300"/><text class="axis" x="0" y="${f(y(g) + 3.5)}">${esc(g)}</text>`).join("") +
      `<path d="${smooth(values.map((v, i) => [x(i), y(v)]))}" stroke="url(#${id})" stroke-width="1.5" stroke-linecap="round"/>` +
      `<path class="marker" d="M300 4V84"/><circle class="dot" cx="300" cy="${f(y(values[last]))}" r="3.5"/>` +
      labels.map((t, i) => `<text${i === last ? ' class="now"' : ""} x="${i === last ? W : f(x(i))}" y="104" text-anchor="${i === last ? "end" : "middle"}">${esc(t)}</text>`).join(""));
  };

  /* Slaapfases op volgorde, met minuten per stuk.
     stages("#nacht", { label, segments: [["awake", 12], ["light", 34], ["deep", 38], ["rem", 14]] }) */
  const stages = (target, { label, segments }) => {
    const lanes = ["awake", "rem", "light", "deep"];
    const total = segments.reduce((sum, s) => sum + s[1], 0);
    const y = (stage) => lanes.indexOf(stage) * 24 + 6;
    let x = 0, links = "", bars = "";
    segments.forEach(([stage, minutes], i) => {
      const w = (minutes / total) * W;
      if (i) links += `<path d="M${f(x)} ${y(segments[i - 1][0])}V${y(stage)}" stroke="#52626B"/>`;
      bars += `<path d="M${f(x)} ${y(stage)}h${f(w)}" style="stroke: var(--${esc(stage)})" stroke-width="4"/>`;
      x += w;
    });
    draw(target, 84, label, lanes.map((l) => `<path class="grid" d="M0 ${y(l)}H${W}"/>`).join("") + links + bars);
  };

  /* Strain door de dag, met verwachting (stippellijn) en doelband. Punten zijn [uur, Strain].
     strain("#dag", { label, done: [[6.3, 0], [14.2, 6.2]], plan: [[14.2, 6.2], [22, 13.6]], target: [12.5, 14.5], start, end, labels }) */
  const strain = (target, { label, done, plan = [], target: band, start = 6, end = 22, max = 21, labels = ["", "Now", ""] }) => {
    const x = (t) => ((t - start) / (end - start)) * W;
    const y = (s) => 80 - (s / max) * 78;
    const xy = (p) => p.map(([t, s]) => [x(t), y(s)]);
    const line = smooth(xy(done));
    const [nx, ny] = xy(done.slice(-1))[0];
    draw(target, 102, label,
      (band ? `<rect x="0" y="${f(y(band[1]))}" width="${W}" height="${f(y(band[0]) - y(band[1]))}" fill="#FFFFFF" fill-opacity=".07"/><path d="M0 ${f(y(band[1]))}H${W}M0 ${f(y(band[0]))}H${W}" stroke="#52626B" stroke-width=".75" stroke-dasharray="2 3"/>` : "") +
      `<path class="grid" d="M0 80H${W}"/><path d="${line}V80H${f(x(done[0][0]))}Z" style="fill: var(--strain)" fill-opacity=".12"/>` +
      `<path d="${line}" style="stroke: var(--strain)" stroke-width="1.5"/>` +
      `<path d="${smooth(xy(plan))}" style="stroke: var(--strain)" stroke-width="1.5" stroke-dasharray="3 3"/>` +
      `<circle class="dot" cx="${f(nx)}" cy="${f(ny)}" r="3.5"/>` +
      `<text x="0" y="98">${esc(labels[0])}</text><text class="now" x="${f(nx)}" y="98" text-anchor="middle">${esc(labels[1])}</text><text x="${W}" y="98" text-anchor="end">${esc(labels[2])}</text>`);
  };

  window.Charts = { trend, stages, strain };
})();
