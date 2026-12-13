// Chart B (Version A): incidents by month. All numbers appear in one fixed row above the chart.
// Click a month to pin it (up to two), click again to unpin.
window.charts = window.charts || {};
window.charts.b = function (incidents, el) {
  const C = COLORS;
  const SHORT = MONTHS;
  const FULL = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const WINTER = [9,10,11,0], SUMMER = [1,2,3,4,5,6,7,8];
  const by = d3.range(1, 13).map(m => { const r = incidents.filter(e => e.month === m);
    return { n: r.length, fatal: r.filter(e => e.fatal).length, deaths: d3.sum(r, e => e.deaths) }; });
  const E = by.map(d => d.n), F = by.map(d => d.fatal), D = by.map(d => d.deaths), R = by.map(d => d.fatal / d.n * 100);
  console.assert(E.join() === "1257,1371,1789,1880,2351,2828,3096,2810,2427,1974,1449,1310", "monthly incidents differ from the notebook");
  console.assert(F.join() === "235,230,273,302,365,440,499,462,372,374,291,271", "monthly fatal incidents differ from the notebook");
  const all = d3.sum(F) / d3.sum(E) * 100, peakE = d3.maxIndex(E), peakR = d3.maxIndex(R);
  const n = fmt, pct = v => v.toFixed(1) + "%";

  const btnHtml = (k, t) => `<button type="button" class="btn" data-k="${k}">${t}</button>`;
  el.innerHTML = `
    <div class="fig-title">Incidents peak in summer, but a larger share are fatal from October to January</div>
    <div class="fig-sub">Aviation incidents by month, 2008–2025 combined</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">${btnHtml("season", "Oct–Jan vs Feb–Sep")}${btnHtml("jd", `${FULL[peakE]} vs ${FULL[peakR]}`)}${btnHtml("clear", "Clear pins")}
      <span style="color:${C.gray};font-size:14px;margin-left:8px">Hover a month for its numbers. Click to pin up to two.</span></div>
    <div class="ro" aria-live="polite" style="display:flex;gap:48px;flex-wrap:wrap;padding:8px 0;margin:12px 0 4px;min-height:98px"></div>
    <div class="fig-key">
      <span style="display:flex;align-items:center;gap:6px"><span style="width:10px;height:10px;background:${C.brick}"></span>Fatal (at least one death)</span>
      <span style="display:flex;align-items:center;gap:6px"><span style="width:10px;height:10px;background:${C.slate}"></span>Not fatal</span></div>
    <div class="wrap" style="position:relative"><svg style="display:block;width:100%;overflow:visible"></svg></div>
    <div class="fig-note">Source: NTSB CAROL.</div>`;

  const $ = s => el.querySelector(s), svg = $("svg"), wrap = $(".wrap"), ro = $(".ro");
  const btn = k => el.querySelector(`[data-k="${k}"]`);
  let pins = [], hov = null, g = {};
  const isJD = () => pins.length === 2 && pins.includes(peakE) && pins.includes(peakR);

  const rect = (x, y, w, h, fill, extra = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
  const text = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.size || 13}" fill="${o.fill || C.ink}" text-anchor="${o.anchor || "middle"}" font-weight="${o.weight || 400}" ${o.extra || ""}>${s}</text>`;

  function draw() {
    const W = wrap.clientWidth || 900, L = 42, cw = (W - L - 4) / 12, t1 = 30, h1 = 190, t2 = t1 + h1 + 38, h2 = 140, H = t2 + h2 + 30;
    const cx = i => L + cw * (i + 0.5), bw = Math.min(44, cw * 0.6);
    const y1 = d3.scaleLinear().domain([0, d3.max(E) * 1.12]).nice().range([t1 + h1, t1]);
    const y2 = d3.scaleLinear().domain([0, d3.max(R) * 1.15]).nice(5).range([t2 + h2, t2]);
    let s = "";
    [[t1 - 14, h1 + 14], [t2, h2]].forEach(p => { s += rect(L, p[0], cw, p[1], C.dusk) + rect(L + cw * 9, p[0], cw * 3, p[1], C.dusk); });
    s += text(cx(0), t1 - 2, "Oct–Jan", { size: 13, fill: C.gray }) + text(cx(10), t1 - 2, "Oct–Jan", { size: 13, fill: C.gray });
    s += text(0, 9, "Number of incidents", { anchor: "start", weight: 600, size: 15 });
    s += text(0, t2 - 11, `Share that were fatal (dashed line - average: ${pct(all)})`, { anchor: "start", weight: 600, size: 15 });
    [[y1, y1.ticks(4), ""], [y2, y2.ticks(3), "%"]].forEach(([y, t, u]) => t.forEach(v => {
      s += `<line x1="${L}" x2="${W - 4}" y1="${y(v)}" y2="${y(v)}" stroke="${v ? C.line : C.gray}"/>` + text(L - 6, y(v) + 4, n(v) + u, { size: 13, fill: C.gray, anchor: "end" }); }));
    s += `<line x1="${L}" x2="${W - 4}" y1="${y2(all)}" y2="${y2(all)}" stroke="${C.ink}" stroke-dasharray="4 3"/>`;
    E.forEach((v, i) => { s += `<g class="m" data-i="${i}">` + rect(cx(i) - bw / 2, y1(v), bw, Math.max(0, y1(F[i]) - y1(v) - 1.5), C.slate) + rect(cx(i) - bw / 2, y1(F[i]), bw, y1(0) - y1(F[i]), C.brick) + "</g>"; });
    s += `<polyline fill="none" stroke="${C.brick}" stroke-width="2" points="${R.map((v, i) => cx(i) + "," + y2(v)).join(" ")}"/>`;
    R.forEach((v, i) => { s += `<g class="m" data-i="${i}">` + rect(cx(i) - 3.5, y2(v) - 3.5, 7, 7, C.brick, 'stroke="#fff" stroke-width="1.5"') + "</g>"; });
    s += `<g class="ann">${text(cx(peakE), y1(E[peakE]) - 7, `${FULL[peakE]}: most incidents (${n(E[peakE])})`, { weight: 600 })}</g><g class="lab"></g>`;
    SHORT.forEach((m, i) => { s += `<rect class="xb" data-i="${i}" x="${cx(i) - Math.min(20, cw / 2 - 1)}" y="${H - 23}" width="${Math.min(40, cw - 2)}" height="20" fill="transparent"/><text class="xt" data-i="${i}" x="${cx(i)}" y="${H - 9}" font-size="13" text-anchor="middle" fill="${C.gray}">${m}</text>`; });
    SHORT.forEach((m, i) => { s += `<rect class="hit" data-i="${i}" x="${L + cw * i}" y="16" width="${cw}" height="${H - 16}" fill="transparent" tabindex="0" role="button" style="cursor:pointer;outline:none" aria-label="${FULL[i]}: ${n(E[i])} incidents, ${F[i]} fatal, ${pct(R[i])}, ${D[i]} deaths"/>`; });
    svg.setAttribute("height", H); svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.innerHTML = s;
    g = { W, L, cw, H, cx, y1, y2 };
    svg.querySelectorAll(".hit").forEach(h => { const i = +h.dataset.i;
      h.addEventListener("pointerenter", () => { hov = i; show(); });
      h.addEventListener("focus", () => { hov = i; show(); });
      h.addEventListener("blur", () => { hov = null; show(); });
      h.addEventListener("click", () => toggle(i));
      h.addEventListener("keydown", ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); toggle(i); } if (ev.key === "Escape") reset("season"); });
    });
    show();
  }

  // click: unpin if pinned; otherwise add it, or replace the second pin
  function toggle(i) { const k = pins.indexOf(i); if (k > -1) pins.splice(k, 1); else if (pins.length < 2) pins.push(i); else pins[1] = i; hov = i; show(); }
  // "July vs December" pins both months; the season button returns to the default view
  function reset(k) { pins = k === "jd" ? [peakE, peakR] : []; hov = null; show(); }

  // ---- readout row ----
  const monthItem = i => ({ name: FULL[i], share: R[i], line: `${n(E[i])} incidents · ${n(F[i])} fatal · ${n(D[i])} deaths`, v: [E[i], F[i], D[i]] });
  const seasonItem = (name, m) => { const a = d3.sum(m, i => F[i]), b = d3.sum(m, i => E[i]); return { name, share: a / b * 100, line: `${n(a)} of ${n(b)} incidents` }; };
  function row(items) {
    const hi = items.length === 2 ? Math.max(items[0].share, items[1].share) : null;
    ro.innerHTML = items.map(d => `<div style="min-width:230px"><div class="fig-head">${d.name}</div>
      <div style="line-height:1.25;color:${hi === null || d.share === hi ? C.ink : C.gray}"><span class="stat">${pct(d.share)}</span> <span style="font-size:15px">were fatal</span></div>
      <div style="color:${C.gray};font-size:14px">${d.line}</div></div>`).join("");
  }
  const seasons = () => [seasonItem("Feb–Sep", SUMMER), seasonItem("Oct–Jan", WINTER)];

  function labels(sel) {
    let out = "";
    sel.forEach(i => {
      const halo = (i === 0 || i >= 9) ? C.dusk : "#fff", ex = `stroke="${halo}" stroke-width="4" stroke-linejoin="round" paint-order="stroke"`;
      out += text(g.cx(i), g.y1(E[i]) - 6, n(E[i]), { weight: 700, extra: ex });
      out += text(g.cx(i), g.y2(R[i]) + (R[i] < all ? 18 : -9), pct(R[i]), { weight: 700, extra: ex });
    });
    svg.querySelector(".lab").innerHTML = out;
  }

  function show() {
    const picked = pins.slice(); if (hov !== null && picked.length < 2 && !picked.includes(hov)) picked.push(hov);
    const sel = picked;
    svg.querySelectorAll(".m").forEach(m => { m.style.opacity = (!sel.length || sel.includes(+m.dataset.i)) ? 1 : 0.3; });
    svg.querySelectorAll(".xb").forEach(r => r.setAttribute("fill", pins.includes(+r.dataset.i) ? C.ink : "transparent"));
    svg.querySelectorAll(".xt").forEach(t => { const i = +t.dataset.i; t.setAttribute("fill", pins.includes(i) ? "#fff" : (i === hov ? C.ink : C.gray)); });
    svg.querySelector(".ann").style.display = sel.length ? "none" : "";
    labels(sel);

    row(picked.length ? picked.map(monthItem) : seasons());
    const active = !pins.length ? "season" : (isJD() ? "jd" : null);
    ["season", "jd", "clear"].forEach(k => { const b = btn(k), on = k === active;
      b.setAttribute("aria-pressed", on); });
    btn("clear").style.display = (pins.length && !isJD()) ? "" : "none";
  }

  btn("season").addEventListener("click", () => reset("season"));
  btn("jd").addEventListener("click", () => reset("jd"));
  btn("clear").addEventListener("click", () => { pins = []; hov = null; show(); });
  svg.addEventListener("pointerleave", () => { hov = null; show(); });
  let lastW = 0;
  new ResizeObserver(() => { if (wrap.clientWidth !== lastW) { lastW = wrap.clientWidth; draw(); } }).observe(wrap);
  draw();
};