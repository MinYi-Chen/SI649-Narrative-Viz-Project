// Chart C: weather. Left = IMC share of incidents by month. Right = share that were fatal, VMC vs IMC.
// Season cards sit above the month chart. The bars on the right follow the selected period.
// Click a card or a month to keep it; hover a month to preview.
window.charts = window.charts || {};
(function () {
  const C = COLORS;
  const FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const ALL = d3.range(12);
  const SEAS = [
    { name: "Oct–Jan", m: [9, 10, 11, 0] },
    { name: "Feb–Sep", m: [1, 2, 3, 4, 5, 6, 7, 8] }
  ];
  const H = 214, TOP = 22, BASE = 190;   // both panels share the same height and baseline

  window.charts.c = function (incidents, el) {
    const by = ALL.map(i => {
      const r = incidents.filter(e => e.month === i + 1);
      const I = r.filter(e => e.weather === "IMC"), V = r.filter(e => e.weather === "VMC");
      return { E: r.length, nI: I.length, nV: V.length, fI: I.filter(e => e.fatal).length, fV: V.filter(e => e.fatal).length };
    });
    const sum = (k, m) => d3.sum(m, i => by[i][k]);
    const imcShare = m => sum("nI", m) / sum("E", m) * 100;
    const unknown = incidents.filter(e => e.weather === "Unknown").length;
    const maxShare = d3.max(by, d => d.nI / d.E * 100);
    console.assert(by.map(d => d.nI).join() === "103,109,100,76,70,82,74,66,75,102,101,161", "IMC counts differ from the notebook");
    console.assert(by.map(d => d.fI).join() === "60,54,53,45,48,48,44,45,45,61,63,81", "IMC fatal counts differ from the notebook");
    console.assert(by.map(d => d.fV).join() === "168,171,211,251,310,388,449,408,324,307,225,188", "VMC fatal counts differ from the notebook");
    const yMax = d3.scaleLinear().domain([0, maxShare]).nice(3).domain()[1], yTicks = d3.ticks(0, yMax, 3);
    const n = fmt, pct = v => v.toFixed(1) + "%";

    el.innerHTML = `
      <div class="fig-title">Low-visibility (IMC) incidents are far more often fatal, and over twice as common in Oct–Jan</div>
      <div class="fig-sub">IMC: weather too poor to fly by sight. Aviation incidents, 2008–2025. Click a card or a month.</div>
      <div class="c-panels" style="display:grid;column-gap:32px;row-gap:24px;padding-top:4px">
        <div class="c-pl" style="min-width:0">
          <div class="fig-head" style="margin-bottom:8px">How often was the weather IMC?</div>
          <div class="c-cards" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;height:98px;margin-bottom:6px"></div>
          <svg class="c-sa" style="display:block;overflow:visible"></svg>
        </div>
        <div class="c-pr" style="min-width:0">
          <div class="c-rt fig-head" aria-live="polite" style="margin-bottom:8px"></div>
          <svg class="c-sb" style="display:block;overflow:visible"></svg>
        </div>
      </div>
      <div class="fig-note">VMC (visual meteorological conditions): visibility, distance from cloud and ceiling meet the minimums for flying by sight. IMC (instrument meteorological conditions): below those minimums.<br>Weather was unknown for ${n(unknown)} incidents: they count on the left but are not shown on the right. Source: NTSB CAROL.</div>`;

    const $ = s => el.querySelector(s);
    const sa = $(".c-sa"), sb = $(".c-sb"), panels = $(".c-panels");
    let pick = null, hov = null, W = 480;          // pick: null, {k:"s",v} or {k:"m",v}; hov: a month
    const cur = () => hov || pick;
    const tx = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.size || 13}" fill="${o.fill || C.ink}" text-anchor="${o.anchor || "middle"}" font-weight="${o.weight || 400}">${s}</text>`;

    const card = (name, share, word, a, b, col) => `<span style="display:block;font-size:14px;font-weight:600">${name}</span><span style="display:block;white-space:nowrap"><span class="stat" style="color:${col}">${pct(share)}</span> <span style="font-size:14px">${word}</span></span><span style="display:block;font-size:13px;color:${C.gray}">${n(a)} of ${n(b)} incidents</span>`;
    // ---- season cards (they are the season buttons) ----
    const cards = [["All months", null, ALL], [SEAS[0].name, 0, SEAS[0].m], [SEAS[1].name, 1, SEAS[1].m]].map(([label, k, m]) => {
      const b = document.createElement("button");
      b.type = "button"; b.dataset.k = k === null ? "all" : k;
      b.className = "card-btn";
      b.innerHTML = card(label, imcShare(m), "were IMC", sum("nI", m), sum("E", m), C.storm);
      b.addEventListener("click", () => { pick = k === null ? null : { k: "s", v: k }; hov = null; update(); });
      $(".c-cards").appendChild(b); return b;
    });

    const toggleMonth = i => { pick = (pick && pick.k === "m" && pick.v === i) ? null : { k: "m", v: i }; hov = null; update(); };

    function build() {
      const wide = el.clientWidth >= 900;    // below this the three cards do not fit in half the width
      panels.style.gridTemplateColumns = wide ? "minmax(0,1fr) minmax(0,1fr)" : "minmax(0,1fr)";   // two equal halves
      W = $(".c-pl").clientWidth || 480;
      const L = 38, cw = (W - L) / 12;
      let s = '<g class="dl"></g>';
      ALL.forEach(i => { s += `<rect class="hit" data-i="${i}" x="${L + cw * i}" y="0" width="${cw}" height="${H}" fill="transparent" tabindex="0" role="button" style="cursor:pointer;outline:none" aria-label="${FULL[i]}: IMC in ${pct(imcShare([i]))} of incidents, ${by[i].nI} of ${by[i].E}"/>`; });
      [[sa, H], [sb, H + 92]].forEach(([v, h]) => { v.setAttribute("width", W); v.setAttribute("height", h); v.setAttribute("viewBox", `0 0 ${W} ${h}`); });   // right side also covers the card row, so both baselines line up
      sa.innerHTML = s;
      sa.querySelectorAll(".hit").forEach(hit => {
        const i = +hit.dataset.i;
        const on = () => { hov = { k: "m", v: i }; update(); }, off = () => { hov = null; update(); };
        hit.addEventListener("pointerenter", on);
        hit.addEventListener("focus", on);
        hit.addEventListener("blur", off);
        hit.addEventListener("click", () => toggleMonth(i));
        hit.addEventListener("keydown", ev => {
          if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); toggleMonth(i); }
          if (ev.key === "Escape") { pick = null; hov = null; update(); }
        });
      });
      sa.onpointerleave = () => { hov = null; update(); };
      update();
    }

    function update() {
      const c = cur(), month = c && c.k === "m" ? c.v : null, season = c && c.k === "s" ? c.v : null;
      const ms = month !== null ? [month] : (season !== null ? SEAS[season].m : ALL);

      // ---- left: monthly IMC share ----
      const L = 38, cw = (W - L) / 12, bw = Math.min(26, cw * 0.62);
      const cx = i => L + cw * (i + 0.5), y = d3.scaleLinear().domain([0, yMax]).range([BASE, TOP]);
      let d = "";
      yTicks.forEach(v => { d += `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="${v ? C.line : C.gray}"/>` + tx(L - 6, y(v) + 4, v + "%", { size: 13, fill: C.gray, anchor: "end" }); });
      ALL.forEach(i => {
        const v = by[i].nI / by[i].E * 100, on = ms.includes(i);
        d += `<rect x="${cx(i) - bw / 2}" y="${y(v)}" width="${bw}" height="${y(0) - y(v)}" fill="${C.storm}" opacity="${on ? 1 : 0.25}"/>`;
        if (on && (month !== null || (!c && v === maxShare))) d += tx(cx(i), y(v) - 5, pct(v), { size: 13, weight: 700 });
        const pinned = pick && pick.k === "m" && pick.v === i;
        if (pinned) d += `<rect x="${cx(i) - 17}" y="${BASE + 5}" width="34" height="19" fill="${C.ink}"/>`;
        d += tx(cx(i), BASE + 19, MONTHS[i], { size: 13, fill: pinned ? "#fff" : (c && on ? C.ink : C.gray) });
      });
      sa.querySelector(".dl").innerHTML = d;

      // ---- right: fatal share, VMC vs IMC (same wording as Chart B) ----
      const rows = [{ lab: "VMC (visual conditions)", col: C.sky, n: "nV", f: "fV", top: 34 }, { lab: "IMC (instrument conditions)", col: C.storm, n: "nI", f: "fI", top: 162 }];
      let s = `<line x1="0.5" x2="0.5" y1="16" y2="${BASE + 92}" stroke="${C.gray}"/>`;
      rows.forEach(r => {
        const N = sum(r.n, ms), F = sum(r.f, ms), v = F / N * 100, w = (W - 170) * v / 100;
        s += tx(8, r.top + 12, r.lab, { anchor: "start", weight: 600, size: 15 });
        s += `<rect x="1" y="${r.top + 22}" width="${w}" height="44" fill="${r.col}"/>`;
        s += `<text x="${w + 10}" y="${r.top + 54}" fill="${C.ink}"><tspan font-size="28" font-weight="700">${pct(v)}</tspan><tspan font-size="15" dx="6" fill="${C.gray}">were fatal</tspan></text>`;
        s += tx(8, r.top + 86, `${n(F)} of ${n(N)} incidents`, { anchor: "start", fill: C.gray });
      });
      sb.innerHTML = s;
      $(".c-rt").textContent = `Share that were fatal, ${month !== null ? FULL[month] : (season !== null ? SEAS[season].name : "all months")}`;

      cards.forEach(b => {
        const on = b.dataset.k === "all" ? !pick : (pick && pick.k === "s" && pick.v === +b.dataset.k);
        b.setAttribute("aria-pressed", !!on);
      });
    }

    let lw = 0;
    new ResizeObserver(() => { if (el.clientWidth !== lw) { lw = el.clientWidth; build(); } }).observe(el);
    build();
  };
})();