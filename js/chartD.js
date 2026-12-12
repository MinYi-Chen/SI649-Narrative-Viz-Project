// Chart D: compare like with like. Fatal share in Feb–Sep vs Oct–Jan,
// for all incidents and inside each weather type (so the weather mix cannot explain the gap in a row).
// Every row is always visible. Hover a row to preview it in the side panel; click to keep it.
window.charts = window.charts || {};
(function () {
  const C = COLORS;
  const WINTER = [10, 11, 12, 1];                 // calendar months, Oct to Jan
  const SEASONS = [
    { name: "Feb–Sep", col: "#DEA9A1" },          // light brick: same hue as "fatal", lighter for the reference period
    { name: "Oct–Jan", col: C.brick }
  ];
  const GROUPS = [
    { key: "all", name: "All incidents", col: null, test: () => true,
      say: "Across all incidents, a larger share were fatal in Oct–Jan. But Oct–Jan also had more low-visibility (IMC) incidents, which are often fatal. Select a weather type to compare like with like." },
    { key: "VMC", name: "Clear weather (VMC)", col: C.sky, test: e => e.weather === "VMC",
      say: "Comparing only clear-weather incidents takes the extra IMC out of the picture. The gap shrinks, but Oct–Jan is still higher." },
    { key: "IMC", name: "Low visibility (IMC)", col: C.storm, test: e => e.weather === "IMC",
      say: "In low visibility, more than half of incidents were fatal in both periods. Here, Oct–Jan is not higher." }
  ];
  const MAX = 60, TICKS = [0, 20, 40, 60];       // shared scale, in %
  const LABEL_W = 64, VALUE_W = 60;               // season label column; room kept for the value after a bar

  window.charts.d = function (incidents, el) {
    const isWinter = e => WINTER.includes(e.month);
    const stats = rows => {
      const fatal = rows.filter(e => e.fatal).length;
      return { n: rows.length, f: fatal, v: fatal / rows.length * 100 };
    };
    GROUPS.forEach(g => {
      const rows = incidents.filter(g.test);
      g.s = [stats(rows.filter(e => !isWinter(e))), stats(rows.filter(isWinter))];
      g.gap = g.s[1].v - g.s[0].v;                 // before rounding
    });
    const counts = GROUPS.map(g => g.s.map(s => `${s.f}/${s.n}`).join(" ")).join(" | ");
    console.assert(counts === "2943/18552 1171/5990 | 2512/17702 888/5456 | 382/652 265/467", "D counts differ from the notebook", counts);

    const f1 = v => v.toFixed(1), pct = v => f1(v) + "%", n = fmt;
    const signed = v => (v >= 0 ? "+" : "−") + f1(Math.abs(v));
    const x = v => `calc((100% - ${VALUE_W}px) * ${v / MAX})`;          // position on the shared scale
    const swatch = (col, size = 10) => `<span style="flex:none;width:${size}px;height:${size}px;background:${col}"></span>`;
    const grid = TICKS.map(t => `<span style="position:absolute;top:-4px;bottom:-4px;left:${x(t)};border-left:1px solid ${t ? C.line : C.gray}"></span>`).join("");

    el.innerHTML = `
      <div class="fig-title">Even in clear weather, a larger share of Oct&#8288;–&#8288;Jan incidents were fatal</div>
      <div class="fig-sub">Each bar shows the share of incidents that were fatal, 2008–2025. Shade shows the period. Hover or select a row.</div>
      <div class="fig-key">
        ${SEASONS.map(s => `<span style="display:flex;align-items:center;gap:6px">${swatch(s.col)}${s.name}</span>`).join("")}
      </div>
      <div class="d-main" style="display:flex;gap:28px">
        <div style="flex:1 1 0;min-width:0">
          <div class="d-rows" style="display:grid;gap:8px"></div>
          <div aria-hidden="true" style="display:grid;grid-template-columns:${LABEL_W}px minmax(0,1fr);column-gap:10px;padding:6px 15px 0">
            <span></span>
            <span style="position:relative;height:18px;font-size:13px;color:${C.gray}">
              ${TICKS.map(t => `<span style="position:absolute;left:${x(t)};transform:translateX(${t ? "-50%" : "0"})">${t}%</span>`).join("")}
            </span>
          </div>
        </div>
        <div class="d-side" aria-live="polite" style="flex:0 0 280px;background:${C.panel};padding:14px 18px;align-self:flex-start">
          <div class="d-name fig-head"></div>
          <div style="font-size:15px;margin-top:10px">Oct–Jan is <span class="d-dir"></span></div>
          <div style="line-height:1.2;margin:2px 0 12px"><span class="d-big" style="font-size:44px;font-weight:700"></span> <span style="font-size:15px">percentage points</span></div>
          <div class="d-counts" style="display:grid;grid-template-columns:auto 1fr;column-gap:10px;row-gap:2px;font-size:14px;padding:8px 0;border-top:1px solid ${C.line};border-bottom:1px solid ${C.line}"></div>
          <div class="d-say" style="font-size:14px;line-height:1.55;margin-top:10px"></div>
        </div>
      </div>
      <div class="fig-note">Each row compares the two periods within the same group, so in the weather rows the weather mix is the same on both sides. Differences are calculated before rounding. The ${n(incidents.length - GROUPS[1].s[0].n - GROUPS[1].s[1].n - GROUPS[2].s[0].n - GROUPS[2].s[1].n)} incidents with unknown weather count in “All incidents” only. A comparison of patterns, not proof of cause.<br>Source: NTSB CAROL.</div>`;

    const $ = s => el.querySelector(s);
    let pick = 0, hov = null;                      // start on "All incidents": the panel invites the reader to compare

    const cards = GROUPS.map((g, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "card-btn";
      b.style.cssText = "display:block;width:100%;padding:10px 14px 12px";
      b.setAttribute("aria-label", `${g.name}: ${g.s.map((s, k) => `${SEASONS[k].name} ${pct(s.v)} fatal`).join(", ")}`);
      b.innerHTML = `
        <span style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-bottom:8px">
          <span style="display:flex;align-items:center;gap:7px;font-size:15px;font-weight:600">${g.col ? swatch(g.col) : ""}${g.name}</span>
          <span style="font-size:14px;white-space:nowrap;color:${C.gray}">Oct–Jan <b style="color:${C.ink}">${signed(g.gap)}</b> pts</span>
        </span>
        ${g.s.map((s, k) => `
          <span style="display:grid;grid-template-columns:${LABEL_W}px minmax(0,1fr);column-gap:10px;align-items:center;margin-top:${k ? 6 : 0}px">
            <span style="font-size:14px;color:${C.gray}">${SEASONS[k].name}</span>
            <span style="position:relative;display:block;height:22px">
              ${grid}
              <span style="position:absolute;left:0;top:0;height:22px;width:${x(s.v)};background:${SEASONS[k].col}"></span>
              <span style="position:absolute;top:0;line-height:22px;left:calc(${x(s.v)} + 7px);font-size:15px;font-weight:700;white-space:nowrap">${pct(s.v)}</span>
            </span>
          </span>`).join("")}`;
      b.addEventListener("click", () => { pick = i; hov = null; update(); });
      b.addEventListener("mouseenter", () => { hov = i; update(); });
      b.addEventListener("mouseleave", () => { hov = null; update(); });
      $(".d-rows").appendChild(b);
      return b;
    });

    function update() {
      const i = hov ?? pick, g = GROUPS[i];
      cards.forEach((b, k) => b.setAttribute("aria-pressed", k === pick));
      $(".d-name").innerHTML = `<span style="display:inline-flex;align-items:center;gap:7px">${g.col ? swatch(g.col) : ""}${g.name}</span>`;
      $(".d-dir").textContent = g.gap >= 0 ? "higher by" : "lower by";
      $(".d-big").textContent = f1(Math.abs(g.gap));
      $(".d-counts").innerHTML = g.s.map((s, k) =>
        `<span style="display:flex;align-items:center;gap:6px;font-weight:600">${swatch(SEASONS[k].col)}${SEASONS[k].name}</span>` +
        `<span style="text-align:right;color:${C.gray}">${n(s.f)} of ${n(s.n)} fatal</span>`).join("");
      $(".d-say").textContent = g.say;
    }

    function layout() {
      const wide = el.clientWidth >= 720;
      $(".d-main").style.flexDirection = wide ? "row" : "column";
      const side = $(".d-side");
      side.style.flex = wide ? "0 0 280px" : "none";
      side.style.alignSelf = wide ? "flex-start" : "stretch";
    }
    new ResizeObserver(layout).observe(el);
    layout(); update();
  };
})();