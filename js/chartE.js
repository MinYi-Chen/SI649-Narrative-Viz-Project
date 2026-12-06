// Chart E: explore the map. Filter by flight type, weather, outcome, year and month.
// Hover a dot or a state for details; click a state to zoom in.
window.charts = window.charts || {};
(function () {
  const C = COLORS;
  const ATLAS_URL = "https://cdn.jsdelivr.net/npm/us-atlas@3/states-albers-10m.json";   // already projected to 975 x 610
  const MAP_W = 975, MAP_H = 610, BORDER = "#A3AAB4";
  // [value in the data, name, color], in the order of TYPE_COLORS. The last one collects unclassified incidents.
  const TYPES = Object.entries(TYPE_COLORS).map(([v, color]) => [v, typeLabel(v), color])
    .concat([[null, UNCLASSIFIED_LABEL, "#8A9099"]]);
  const PERSONAL = 0, CROP = 2, OTHER = 11;
  // color families (type indexes): personal and shows, training and testing, work, passengers and business
  const FAMILIES = [["Personal & shows", [0, 10]], ["Training & testing", [1, 8]], ["Work", [2, 3, 7, 9]], ["Passengers & business", [4, 5, 6]]];
  const MONTH_FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const SUMMER = [5, 6, 7], OCT_JAN = [9, 10, 11, 0];      // month indexes
  const MIDWEST = new Set(["IL", "IN", "IA", "KS", "MI", "MN", "MO", "NE", "ND", "OH", "SD", "WI"]);   // U.S. Census Bureau
  const STATE_NAMES = {
    AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware",
    DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa",
    KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota",
    MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey",
    NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon",
    PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah",
    VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming"
  };
  const CODE_OF = new Map(Object.entries(STATE_NAMES).map(([code, name]) => [name, code]));
  const PRESETS = [
    { key: "all", label: "All incidents", types: [], weather: [], months: [] },
    { key: "crop", label: "Summer crop spraying", types: [CROP], weather: [], months: SUMMER },
    { key: "imc", label: "IMC, Oct–Jan", types: [], weather: [1], months: OCT_JAN }
  ];

  window.charts.e = function (incidents, el) {
    const n = fmt;
    const pct = (part, whole) => whole ? (part / whole * 100).toFixed(1) + "%" : "–";
    const parseDate = d3.timeParse("%Y-%m-%d"), dateFmt = d3.timeFormat("%b %-d, %Y");

    // ---------- prepare incidents ----------
    const proj = d3.geoAlbersUsa().scale(1300).translate([487.5, 305]);
    const typeIdx = new Map(TYPES.map((t, i) => [t[0], i]));
    const wIdx = new Map(WEATHER.map((w, i) => [w[0], i]));
    const pts = incidents.map(e => ({
      e,
      xy: e.lat === null || e.lon === null ? null : proj([e.lon, e.lat]),
      type: typeIdx.has(e.purpose) ? typeIdx.get(e.purpose) : OTHER,
      weather: wIdx.has(e.weather) ? wIdx.get(e.weather) : 2,
      month: e.month - 1, year: e.year, state: e.state, fatal: e.fatal
    }));
    const typeTotal = d3.rollup(pts, v => v.length, p => p.type);
    // list types family by family (largest family first, largest type first), "Not classified" last
    const familyTotal = g => d3.sum(g.ids, t => typeTotal.get(t));
    const families = FAMILIES.map(([label, ids]) => ({ label, ids: ids.slice().sort((a, b) => typeTotal.get(b) - typeTotal.get(a)) }))
      .sort((a, b) => familyTotal(b) - familyTotal(a))
      .concat([{ label: "", ids: [OTHER] }]);
    const typeGroups = families.map(g => g.ids);
    const typeOrder = typeGroups.flat();
    pts.sort((a, b) => typeTotal.get(b.type) - typeTotal.get(a.type));     // draw big groups first
    const YEARS = d3.range(d3.min(pts, p => p.year), d3.max(pts, p => p.year) + 1);
    const allFatal = pts.filter(p => p.fatal).length;
    const noCoord = pts.filter(p => p.e.lat === null || p.e.lon === null).length;
    const offMap = pts.filter(p => p.e.lat !== null && p.e.lon !== null && !p.xy);
    const offPR = offMap.filter(p => p.state === "PR").length;
    const noState = pts.filter(p => !p.state).length;

    // ---------- state of the controls ----------
    const sel = { types: new Set(), weather: new Set(), fatalOnly: false, months: new Set(), years: null, state: null };
    const pass = (p, skip) =>
      (skip === "type" || !sel.types.size || sel.types.has(p.type)) &&
      (skip === "weather" || !sel.weather.size || sel.weather.has(p.weather)) &&
      (skip === "outcome" || !sel.fatalOnly || p.fatal) &&
      (skip === "month" || !sel.months.size || sel.months.has(p.month)) &&
      (skip === "year" || !sel.years || (p.year >= sel.years[0] && p.year <= sel.years[1])) &&
      (skip === "state" || !sel.state || p.state === sel.state);

    // ---------- layout ----------

    el.innerHTML = `
      <style>.e-dd summary::-webkit-details-marker{display:none}</style>
      <div class="fig-title">Where and when do aviation incidents happen, and how often are they fatal?</div>
      <div class="fig-sub">United States, ${YEARS[0]}–${YEARS[YEARS.length - 1]}. Filter the incidents yourself, or try an example. Hover a dot or a state for details; click a state to zoom in.</div>
      <div style="background:${C.panel};padding:10px 12px">
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px"><span class="e-all" style="display:contents"></span><span style="font-weight:600;margin:0 4px 0 18px">Examples</span><span class="e-presets" style="display:contents"></span></div>
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px 20px;border-top:1px solid ${C.line};margin-top:10px;padding-top:10px">
          <div style="display:flex;align-items:center;gap:6px"><span style="font-weight:600">Flight type</span><span class="e-types"></span></div>
          <div style="display:flex;align-items:center;gap:6px"><span style="font-weight:600">Weather</span><span class="e-weather"></span></div>
          <div style="display:flex;align-items:center;gap:6px"><span style="font-weight:600">Outcome</span><span class="e-outcome"></span></div>
        </div>
      </div>
      <div class="e-caption" aria-live="polite" style="min-height:22px;line-height:22px;margin:12px 0 6px"></div>
      <div class="e-main" style="display:flex;gap:20px">
        <div style="flex:1 1 0;min-width:0">
          <div class="e-mw" style="position:relative">
            <canvas class="e-cv" style="display:block;width:100%"></canvas>
            <button class="e-back btn" type="button" style="display:none;position:absolute;left:0;top:0">← Back to US</button>
            <div class="e-peek" aria-live="polite" style="display:none;position:absolute;right:0;top:0;pointer-incidents:none;background:#fff;border:1px solid ${C.ink};padding:3px 8px;font-size:14px"></div>
            <div class="e-msg" style="position:absolute;left:0;top:0;color:${C.gray}">Loading map…</div>
            <div class="e-tip tip" role="status" style="display:none"></div>
          </div>
          <div class="e-legend" style="position:relative;font-size:14px;line-height:21px;padding-top:5px;margin-top:10px"></div>
        </div>
        <div class="e-side" style="flex:0 0 250px;min-width:0">
          <div class="e-summary" style="padding-top:2px"></div>
          <div style="display:flex;justify-content:space-between;align-items:baseline;margin:18px 0 4px"><span style="font-weight:600">States with most incidents</span></div>
          <div class="e-states"></div>
        </div>
      </div>
      <div class="e-time" style="display:flex;gap:24px;margin-top:22px">
        <div style="flex:2 1 0;min-width:0">
          <div style="display:flex;justify-content:space-between;align-items:center"><b class="fig-head">Incidents by month</b><button class="e-mclear" type="button">All months</button></div>
          <div class="e-mread" aria-live="polite" style="height:22px;line-height:22px;margin:3px 0 2px;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></div>
          <svg class="e-ms" style="display:block;width:100%;overflow:visible;user-select:none;-webkit-user-select:none"></svg>
        </div>
        <div style="flex:3 1 0;min-width:0">
          <div style="display:flex;justify-content:space-between;align-items:center"><b class="fig-head">Incidents by year</b><button class="e-yclear" type="button">All years</button></div>
          <div class="e-yread" aria-live="polite" style="height:22px;line-height:22px;margin:3px 0 2px;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></div>
          <svg class="e-ys" style="display:block;width:100%;overflow:visible;user-select:none;-webkit-user-select:none;touch-action:none"></svg>
        </div>
      </div>
      <div class="fig-note">These are counts of incidents, not rates: the data has no flight hours or spraying volumes. In the time charts, brick = fatal and slate = not fatal; they follow your other filters.
        Not drawn on the map: ${n(noCoord)} incidents without coordinates, ${n(offPR)} in Puerto Rico and ${n(offMap.length - offPR)} in other territories or offshore. ${n(noState)} incidents list no state and are left out of state totals. A few recorded coordinates do not match the listed state; state totals use the listed state. Midwest = the 12 states in the U.S. Census Bureau definition.<br>Source: NTSB CAROL.</div>`;

    const $ = s => el.querySelector(s);
    const cv = $(".e-cv"), mw = $(".e-mw"), tip = $(".e-tip"), back = $(".e-back"), ys = $(".e-ys"), ms = $(".e-ms");

    // ---------- buttons ----------
    function button(parent, html, onClick) {
      const b = document.createElement("button");
      b.type = "button"; b.innerHTML = html;
      b.addEventListener("click", onClick);
      parent.appendChild(b);
      return b;
    }
    const swatch = color => `<span style="display:inline-block;flex:none;width:9px;height:9px;border-radius:50%;background:${color}"></span>`;
    const toggle = (set, i) => { set.has(i) ? set.delete(i) : set.add(i); };

    const presetBtns = PRESETS.map(p => button($(p.key === "all" ? ".e-all" : ".e-presets"), p.label, () => applyPreset(p)));
    presetBtns.forEach(b => { b.className = "btn"; });
    [".e-mclear", ".e-yclear"].forEach(k => { $(k).className += " btn small"; });

    const menus = [];
    function dropdown(host, width) {
      const box = document.createElement("details");
      box.className = "e-dd";
      box.style.position = "relative";
      box.innerHTML = `<summary class="select" style="width:${width}px"><span class="head" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></span><span>▾</span></summary>
        <div style="position:absolute;left:0;top:calc(100% + 2px);z-index:5;background:#fff;border:1px solid ${C.ink};padding:4px 0;width:max-content;min-width:100%"></div>`;
      host.appendChild(box);
      menus.push(box);
      return { box, head: box.querySelector(".head"), list: box.querySelector("div") };
    }
    // one line in a drop-down: check box (several allowed) or radio button (one only)
    function option(menu, kind, color, label, onChange) {
      const row = document.createElement("label");
      row.style.cssText = "display:flex;align-items:center;gap:7px;padding:3px 10px;font-size:14px;cursor:pointer;white-space:nowrap";
      row.innerHTML = `<input type="${kind}" name="e-outcome-choice" style="--c:${color || C.ink}">${color ? swatch(color) : ""}<span style="flex:1">${label}</span><span class="cn" style="color:${C.gray};margin-left:14px"></span>`;
      const input = row.querySelector("input");
      if (kind === "checkbox") input.removeAttribute("name");
      input.addEventListener("change", onChange);
      menu.list.appendChild(row);
      return { row, input, count: row.querySelector(".cn") };
    }
    const typeDd = dropdown($(".e-types"), 230);
    const allTypes = option(typeDd, "checkbox", null, "All types", () => { sel.types.clear(); update(); });
    const typeRows = typeOrder.map(i => ({ i, ...option(typeDd, "checkbox", TYPES[i][2], TYPES[i][1], () => { toggle(sel.types, i); update(); }) }));
    typeRows.forEach(t => { if (typeGroups.some(g => g[0] === t.i)) t.row.style.borderTop = `1px solid ${C.line}`; });
    const weatherDd = dropdown($(".e-weather"), 215);
    const allWeather = option(weatherDd, "checkbox", null, "All weather", () => { sel.weather.clear(); update(); });
    const weatherRows = WEATHER.map((w, i) => ({ i, ...option(weatherDd, "checkbox", w[2], w[1], () => { toggle(sel.weather, i); update(); }) }));
    const outcomeDd = dropdown($(".e-outcome"), 130);
    const outcomeRows = ["All outcomes", "Fatal only"].map((label, i) => option(outcomeDd, "radio", null, label, () => { sel.fatalOnly = i === 1; outcomeDd.box.open = false; update(); }));
    outcomeRows[1].input.style.setProperty("--c", C.brick);   // fatal keeps its own color
    document.addEventListener("pointerdown", ev => menus.forEach(m => { if (!m.contains(ev.target)) m.open = false; }));

    $(".e-yclear").addEventListener("click", () => { sel.years = null; update(); });
    $(".e-mclear").addEventListener("click", () => { sel.months.clear(); update(); });
    back.addEventListener("click", () => zoomTo(null));
    document.addEventListener("keydown", ev => {
      if (ev.key !== "Escape") return;
      const open = menus.filter(m => m.open);
      if (open.length) open.forEach(m => { m.open = false; });
      else if (sel.state) zoomTo(null);
    });

    function applyPreset(p) {
      sel.types = new Set(p.types); sel.weather = new Set(p.weather); sel.months = new Set(p.months);
      sel.fatalOnly = false; sel.years = null;
      sel.state ? zoomTo(null) : update();
    }
    const sameSet = (set, list) => set.size === list.length && list.every(v => set.has(v));
    const activePreset = () => PRESETS.find(p => sameSet(sel.types, p.types) && sameSet(sel.weather, p.weather) && sameSet(sel.months, p.months) && !sel.fatalOnly && !sel.years && !sel.state);

    // ---------- numbers ----------
    let D = null;
    function compute() {
      const d = { type: new Array(TYPES.length).fill(0), weather: [0, 0, 0], fatal: 0, mN: new Array(12).fill(0), mF: new Array(12).fill(0), yN: new Map(), yF: new Map(), states: new Map(), n: 0, f: 0, deaths: 0, dots: [] };
      for (const p of pts) {
        if (pass(p, "type")) d.type[p.type]++;
        if (pass(p, "weather")) d.weather[p.weather]++;
        if (p.fatal && pass(p, "outcome")) d.fatal++;
        if (pass(p, "month")) { d.mN[p.month]++; if (p.fatal) d.mF[p.month]++; }
        if (pass(p, "year")) { d.yN.set(p.year, (d.yN.get(p.year) || 0) + 1); if (p.fatal) d.yF.set(p.year, (d.yF.get(p.year) || 0) + 1); }
        if (!pass(p, "state")) continue;
        if (STATE_NAMES[p.state]) {
          let s = d.states.get(p.state);
          if (!s) d.states.set(p.state, s = { code: p.state, n: 0, f: 0 });
          s.n++; if (p.fatal) s.f++;
        }
        if (p.xy) d.dots.push(p);
        if (!sel.state || p.state === sel.state) { d.n++; if (p.fatal) d.f++; d.deaths += p.e.deaths; }
      }
      return d;
    }

    // ---------- text: selection, caption, summary ----------
    function monthText() {
      const m = [...sel.months].sort((a, b) => a - b);
      const starts = m.filter(v => !sel.months.has((v + 11) % 12));
      if (m.length > 2 && starts.length === 1) return `${MONTHS[starts[0]]}–${MONTHS[(starts[0] + m.length - 1) % 12]}`;
      return m.length > 3 ? `${m.length} months` : m.map(v => MONTHS[v]).join(", ");
    }
    function describe() {
      const parts = [];
      if (!sel.types.size) parts.push("All flight types");
      else parts.push(sel.types.size > 2 ? `${sel.types.size} flight types` : [...sel.types].map(i => TYPES[i][1]).join(" + "));
      if (sel.months.size) parts.push(monthText());
      if (sel.weather.size) parts.push([...sel.weather].map(i => WEATHER[i][1]).join(" + "));
      if (sel.fatalOnly) parts.push("Fatal only");
      if (sel.years) parts.push(sel.years[0] === sel.years[1] ? `${sel.years[0]}` : `${sel.years[0]}–${sel.years[1]}`);
      return parts.join(" · ");
    }
    function caption() {
      const p = activePreset();
      if (!p) return "";
      if (p.key === "crop") {
        const crop = pts.filter(q => q.type === CROP);
        const inS = crop.filter(q => SUMMER.includes(q.month)), out = crop.filter(q => !SUMMER.includes(q.month));
        const mid = list => list.filter(q => MIDWEST.has(q.state)).length;
        return `In June–August, <b>${pct(mid(inS), inS.length)}</b> of crop-spraying incidents were in the Midwest (outlined), compared with ${pct(mid(out), out.length)} in the other months.`;
      }
      if (p.key === "imc") {
        const rest = pts.filter(q => q.weather === 1 && !OCT_JAN.includes(q.month));
        return `<b>${pct(D.f, D.n)}</b> of IMC incidents in October–January were fatal, and ${pct(rest.filter(q => q.fatal).length, rest.length)} in February–September. IMC incidents are often fatal in both periods.`;
      }
      return `Personal flying is ${pct(typeTotal.get(PERSONAL), pts.length)} of all incidents, so its dots are drawn lighter and underneath the others.`;
    }
    function summaryHtml() {
      const share = D.n ? D.f / D.n * 100 : 0, base = allFatal / pts.length * 100;
      const row = (label, v, color) => `<div style="display:flex;align-items:center;gap:6px;font-size:14px;line-height:20px"><span style="width:70px">${label}</span><span style="flex:1;background:${C.panel};height:9px"><span style="display:block;height:9px;width:${v}%;background:${color}"></span></span><span style="width:46px;text-align:right">${v.toFixed(1)}%</span></div>`;
      let block;
      if (!D.n) block = `<div>No incidents match. Remove a filter.</div>`;
      else if (sel.fatalOnly) block = `<div style="color:${C.gray}">Fatal share is hidden while “Fatal only” is on.</div>`;
      else block = `<div style="font-weight:600;line-height:20px">Share of incidents that were fatal</div>` + row("Selection", share, C.brick) + row("All incidents", base, C.ink) +
        `<div style="color:${C.gray};line-height:18px">${D.n < 100 ? "Small group: read with care." : ""}</div>`;
      return `<div style="font-size:15px;font-weight:600;line-height:20px">${sel.state ? STATE_NAMES[sel.state] : "All locations"}</div>
        <div title="${describe()}" style="font-size:14px;color:${C.gray};line-height:18px;height:36px;overflow:hidden">${describe()}</div>
        <div style="font-size:28px;font-weight:700;line-height:34px">${n(D.n)} <span style="font-size:15px;font-weight:400">incidents</span></div>
        <div style="font-size:14px;line-height:20px"><b style="color:${C.brick}">${n(D.f)}</b> fatal incidents, ${n(D.deaths)} deaths</div>
        <div style="font-size:14px;height:80px;margin-top:8px">${block}</div>`;
    }

    // ---------- top states ----------
    function renderStates() {
      const box = $(".e-states");
      const ranked = [...D.states.values()].sort((a, b) => b.n - a.n || d3.ascending(a.code, b.code));
      const rows = ranked.slice(0, 8);
      if (sel.state && !rows.some(s => s.code === sel.state)) rows.push(D.states.get(sel.state) || { code: sel.state, n: 0, f: 0 });
      const max = ranked.length ? ranked[0].n : 1;
      box.innerHTML = "";
      rows.forEach(s => {
        const on = s.code === sel.state;
        const b = button(box, `<span style="width:100px;text-align:left;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">${STATE_NAMES[s.code]}</span>
          <span style="flex:1;display:flex;height:10px"><span style="width:${s.f / max * 100}%;background:${C.brick}"></span><span style="width:${(s.n - s.f) / max * 100}%;background:${C.slate}"></span></span>
          <span style="width:42px;text-align:right">${n(s.n)}</span>`, () => zoomTo(on ? null : s.code));
        b.style.cssText = `display:flex;align-items:center;gap:6px;width:100%;border:1px solid ${on ? C.ink : "transparent"};background:#fff;color:${C.ink};font-size:14px;font-weight:${on ? 600 : 400};padding:2px 3px;cursor:pointer`;
        b.title = `${STATE_NAMES[s.code]}: ${n(s.n)} incidents, ${n(s.f)} fatal (${pct(s.f, s.n)}). Click to zoom.`;
      });
      if (!rows.length) box.innerHTML = `<div style="font-size:13px;color:${C.gray}">No states to list.</div>`;
    }

    // ---------- time charts ----------
    const BH = 70;
    const time = {};
    function buildTime(svg, key, labels, values) {
      const w = svg.clientWidth || 400, cw = w / values.length;
      svg.setAttribute("viewBox", `0 0 ${w} ${BH + 34}`);
      svg.setAttribute("height", BH + 34);
      svg.innerHTML = `<g class="bars"></g><line x1="0" x2="${w}" y1="${BH + 14}" y2="${BH + 14}" stroke="${C.gray}"/>` +
        values.map((v, i) => `<rect class="tag" x="${i * cw + 2}" y="${BH + 33}" width="${cw - 4}" height="2" fill="transparent"/><text class="lab" x="${i * cw + cw / 2}" y="${BH + 29}" font-size="13" text-anchor="middle" fill="${C.gray}">${labels[i]}</text>`).join("") +
        values.map((v, i) => `<rect class="hit" x="${i * cw}" y="0" width="${cw}" height="${BH + 34}" fill="transparent" tabindex="0" role="button" aria-label="${key === "year" ? v : MONTH_FULL[v]}" style="cursor:pointer;outline:none"/>`).join("");
      time[key] = { svg, cw, values };
      svg.querySelectorAll(".hit").forEach((r, i) => wireTime(r, key, values[i]));
    }
    const hovered = { month: null, year: null };
    // hovering shows one bar; otherwise the line keeps showing what has been clicked
    function readout(key) {
      const box = $(key === "year" ? ".e-yread" : ".e-mread"), h = hovered[key];
      const count = v => key === "year" ? D.yN.get(v) || 0 : D.mN[v];
      const fatal = v => key === "year" ? D.yF.get(v) || 0 : D.mF[v];
      let name, list;
      if (h !== null) { name = key === "year" ? h : MONTH_FULL[h]; list = [h]; }
      else if (key === "month" && sel.months.size) { name = monthText(); list = [...sel.months]; }
      else if (key === "year" && sel.years) { list = d3.range(sel.years[0], sel.years[1] + 1); name = list.length > 1 ? `${sel.years[0]}–${sel.years[1]}` : sel.years[0]; }
      else {
        box.style.color = C.gray;
        box.textContent = key === "year" ? "Hover to preview; click or drag to filter" : "Hover to preview; click to add or remove";
        return;
      }
      const total = d3.sum(list, count), f = d3.sum(list, fatal);
      box.style.color = C.ink;
      box.innerHTML = `<b>${name}</b>: ${n(total)} incidents${sel.fatalOnly ? " (fatal only)" : `, ${n(f)} fatal (${pct(f, total)})`}`;
    }
    const point = (key, v) => { hovered[key] = v; readout(key); };

    // resting the mouse on a month or year bar previews it on the map only; a click is what filters
    let peek = null, peekTimer = null;
    function startPeek(key, v) {
      clearTimeout(peekTimer);
      // wait before the first preview so passing over does not flash; then follow the mouse at once
      peekTimer = setTimeout(() => { peek = { key, v }; drawMap(); }, peek ? 0 : 200);
    }
    function endPeek() {
      clearTimeout(peekTimer);
      peekTimer = setTimeout(() => { if (peek) { peek = null; drawMap(); } }, 80);
    }
    // incidents for the preview: every other filter stays, the month or year filter is replaced
    function peekDots() {
      const state = sel.state;
      sel.state = null;      // like D.dots, keep other states so they can be drawn faintly
      const list = pts.filter(p => p.xy && p[peek.key] === peek.v && pass(p, peek.key));
      sel.state = state;
      return list;
    }
    function peekText() {
      const month = peek.key === "month";
      const on = month ? sel.months.has(peek.v) : !!sel.years && sel.years[0] === peek.v && sel.years[1] === peek.v;
      const action = month ? (on ? "click to remove it" : sel.months.size ? "click to add it" : "click to filter") : (on ? "click to clear" : "click to filter");
      return `Previewing <b>${month ? MONTH_FULL[peek.v] : peek.v}</b> only · ${action}`;
    }
    let dragFrom = null, dragMoved = false, before = null;
    window.addEventListener("pointerup", () => {
      if (dragFrom === null) return;
      // a plain click on the only selected year turns the year filter off
      if (!dragMoved && before && before[0] === dragFrom && before[1] === dragFrom) { sel.years = null; update(); }
      dragFrom = null;
    });
    function wireTime(r, key, v) {
      r.addEventListener("pointerenter", ev => {
        if (key === "year" && dragFrom !== null) { dragMoved = true; sel.years = [Math.min(dragFrom, v), Math.max(dragFrom, v)]; update(); }
        else if (ev.pointerType === "mouse") startPeek(key, v);
        point(key, v);
      });
      r.addEventListener("pointerleave", () => { endPeek(); point(key, null); });
      r.addEventListener("focus", () => point(key, v));
      r.addEventListener("blur", () => point(key, null));
      if (key === "month") {
        r.addEventListener("click", () => { toggle(sel.months, v); update(); });
      } else {
        r.addEventListener("pointerdown", ev => {
          ev.preventDefault();
          if (r.hasPointerCapture(ev.pointerId)) r.releasePointerCapture(ev.pointerId);
          before = sel.years; dragFrom = v; dragMoved = false; sel.years = [v, v]; update();
        });
      }
      r.addEventListener("keydown", ev => {
        if (ev.key !== "Enter" && ev.key !== " ") return;
        ev.preventDefault();
        if (key === "month") toggle(sel.months, v);
        else if (ev.shiftKey && sel.years) sel.years = [Math.min(sel.years[0], v), Math.max(sel.years[1], v)];
        else sel.years = sel.years && sel.years[0] === v && sel.years[1] === v ? null : [v, v];
        update();
      });
    }
    function drawTime(key, counts, fatals, isOn, anyOn) {
      const T = time[key], max = d3.max(counts) || 1, y = v => BH + 14 - v / max * BH;
      T.svg.querySelector(".bars").innerHTML = counts.map((c, i) => {
        const x = i * T.cw + 2, bw = Math.max(1, T.cw - 4);
        const label = c && c === d3.max(counts) ? `<text x="${x + bw / 2}" y="${y(c) - 3}" font-size="13" text-anchor="middle" fill="${C.gray}">${n(c)}</text>` : "";
        return `<g opacity="${isOn(T.values[i]) ? 1 : 0.3}"><rect x="${x}" y="${y(c)}" width="${bw}" height="${y(fatals[i]) - y(c)}" fill="${C.slate}"/><rect x="${x}" y="${y(fatals[i])}" width="${bw}" height="${BH + 14 - y(fatals[i])}" fill="${C.brick}"/>${label}</g>`;
      }).join("");
      const picked = T.values.map(v => anyOn && isOn(v));
      T.svg.querySelectorAll(".tag").forEach((t, i) => t.setAttribute("fill", picked[i] ? C.ink : "transparent"));
      T.svg.querySelectorAll(".lab").forEach((t, i) => { t.setAttribute("fill", picked[i] ? C.ink : C.gray); t.setAttribute("font-weight", picked[i] ? 700 : 400); });
    }

    // ---------- map ----------
    let base = null, W = 740, H = 463, S = 1;
    let view = { cx: MAP_W / 2, cy: MAP_H / 2, k: 1 };
    let hover = null, pinned = null, anim = null, quad = null;
    const ctx = cv.getContext("2d");
    const hitCtx = document.createElement("canvas").getContext("2d");
    const layer = document.createElement("canvas");      // cached map + dots, so hovering stays fast
    const sx = x => (x - view.cx) * S * view.k + W / 2;
    const sy = y => (y - view.cy) * S * view.k + H / 2;

    function viewOf(code) {
      const shape = code && base && base.byCode.get(code);
      if (!shape) return { cx: MAP_W / 2, cy: MAP_H / 2, k: 1 };
      const [[x0, y0], [x1, y1]] = d3.geoPath().bounds(shape.feature);
      return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, k: Math.min(14, 0.85 / Math.max((x1 - x0) / MAP_W, (y1 - y0) / MAP_H)) };
    }
    function zoomTo(code) {
      sel.state = code; hover = null; pinned = null;
      const move = d3.interpolate(view, viewOf(code));
      if (anim) anim.stop();
      anim = d3.timer(elapsed => {
        const t = Math.min(1, elapsed / 450);
        view = Object.assign({}, move(d3.easeCubicInOut(t)));
        drawMap();
        if (t === 1) anim.stop();
      });
      update();
    }
    function drawDot(p, r, color, alpha) {
      const x = sx(p.xy[0]), y = sy(p.xy[1]);
      if (x < -8 || y < -8 || x > W + 8 || y > H + 8) return;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(x, y, p.fatal ? r * 1.15 : r, 0, 2 * Math.PI);
      if (p.fatal) { ctx.fillStyle = color; ctx.fill(); }
      else { ctx.strokeStyle = color; ctx.lineWidth = r < 2.5 ? 0.9 : 1.2; ctx.stroke(); }
    }
    function drawMap() {
      if (!base || !D) return;
      W = mw.clientWidth || 740; H = Math.round(W * MAP_H / MAP_W); S = W / MAP_W;
      const dpr = window.devicePixelRatio || 1;
      if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + "px"; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const sc = S * view.k, path = d3.geoPath(null, ctx), preset = activePreset();
      ctx.save();
      ctx.translate(W / 2, H / 2); ctx.scale(sc, sc); ctx.translate(-view.cx, -view.cy);
      ctx.globalAlpha = 1; ctx.lineJoin = "round";
      ctx.beginPath(); path(base.nation); ctx.fillStyle = C.panel; ctx.fill();
      if (sel.state && base.byCode.has(sel.state)) { ctx.beginPath(); path(base.byCode.get(sel.state).feature); ctx.fillStyle = "#fff"; ctx.fill(); }
      ctx.beginPath(); path(base.borders); ctx.strokeStyle = BORDER; ctx.lineWidth = 0.9 / sc; ctx.stroke();
      ctx.beginPath(); path(base.nation); ctx.stroke();
      if (preset && preset.key === "crop") { ctx.beginPath(); path(base.midwest); ctx.strokeStyle = C.ink; ctx.lineWidth = 1.8 / sc; ctx.stroke(); }
      if (sel.state && base.byCode.has(sel.state)) { ctx.beginPath(); path(base.byCode.get(sel.state).feature); ctx.strokeStyle = C.ink; ctx.lineWidth = 1.8 / sc; ctx.stroke(); }
      ctx.restore();

      const inView = list => sel.state ? list.filter(p => p.state === sel.state) : list;
      const current = inView(D.dots), dots = peek ? peekDots() : D.dots, mine = peek ? inView(dots) : current;
      const r = sel.state ? (current.length > 800 ? 2.8 : 3.8) : (current.length > 8000 ? 1.6 : current.length > 2000 ? 2.2 : 3.1);
      const label = $(".e-peek");
      label.style.display = peek ? "block" : "none";
      if (peek) label.innerHTML = peekText();
      const fade = !sel.types.size;      // with no type picked, Personal would hide everything else
      if (sel.state) dots.forEach(p => { if (p.state !== sel.state) drawDot(p, 2, C.mist, 0.5); });
      if (fade) mine.forEach(p => { if (p.type === PERSONAL) drawDot(p, r, TYPES[p.type][2], 0.55); });
      [false, true].forEach(fatal => mine.forEach(p => { if (p.fatal === fatal && !(fade && p.type === PERSONAL)) drawDot(p, r, TYPES[p.type][2], 0.9); }));
      ctx.globalAlpha = 1;

      layer.width = cv.width; layer.height = cv.height;
      layer.getContext("2d").drawImage(cv, 0, 0);
      $(".e-msg").style.display = "none";
      drawRings(r);
    }
    let dotR = 3;
    // put the cached picture back, then ring the hovered or pinned event and show the tooltip
    function drawRings(radius) {
      if (!base || !D) return;
      if (radius) dotR = radius;
      const dpr = window.devicePixelRatio || 1;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.drawImage(layer, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      [pinned, hover].forEach((h, i) => {
        if (peek || !h || h.kind !== "dot") return;
        ctx.beginPath(); ctx.arc(sx(h.p.xy[0]), sy(h.p.xy[1]), dotR + 5, 0, 2 * Math.PI);
        ctx.strokeStyle = C.ink; ctx.lineWidth = i ? 1.3 : 2.2; ctx.stroke();
      });
      if (peek) tip.style.display = "none"; else showTip();
    }

    function dotTip(p) {
      const e = p.e, t = TYPES[p.type], d = parseDate(e.date), same = quad.same.get(p.xy.join()) - 1;
      const where = [e.city, e.state].filter(Boolean).join(", ");
      return `<b>${d ? dateFmt(d) : MONTHS[p.month] + " " + p.year}</b>${where ? " · " + where : ""}<br>
        <span style="color:${t[2]}">●</span> ${t[1]} <span style="color:${C.gray}">· ${/^\d+$/.test(e.far) ? "Part " + +e.far : e.far}</span><br>
        ${e.eventType} · ${p.fatal ? `<b style="color:${C.brick}">Fatal</b>, ${e.deaths} ${e.deaths === 1 ? "death" : "deaths"}` : "Not fatal"}<br>
        <span style="color:${C.gray}">${WEATHER[p.weather][1]} · ${e.id}${same > 0 ? `<br>+ ${n(same)} more at this exact spot` : ""}</span>`;
    }
    function stateTip(code) {
      const s = D.states.get(code) || { n: 0, f: 0 };
      return `<b>${STATE_NAMES[code]}</b><br>${n(s.n)} incidents, ${n(s.f)} fatal${s.n && !sel.fatalOnly ? ` (${pct(s.f, s.n)})` : ""}<br><span style="color:${C.gray}">${code === sel.state ? "Hover a dot for details" : "Click to zoom in"}</span>`;
    }
    function showTip() {
      const h = hover || pinned;
      if (!h) { tip.style.display = "none"; return; }
      tip.innerHTML = h.kind === "dot" ? dotTip(h.p) : stateTip(h.code);
      tip.style.display = "block";
      const x0 = h.kind === "dot" ? sx(h.p.xy[0]) : h.x, y0 = h.kind === "dot" ? sy(h.p.xy[1]) : h.y;
      let x = x0 + 14, y = y0 + 10;
      if (x + tip.offsetWidth > W) x = x0 - tip.offsetWidth - 14;
      if (y + tip.offsetHeight > H) y = y0 - tip.offsetHeight - 10;
      tip.style.left = Math.max(0, x) + "px";
      tip.style.top = Math.max(0, y) + "px";
    }
    function indexDots() {
      const list = D.dots.filter(p => !sel.state || p.state === sel.state);
      quad = { tree: d3.quadtree().x(p => p.xy[0]).y(p => p.xy[1]).addAll(list), same: d3.rollup(list, v => v.length, p => p.xy.join()) };
    }
    function hit(ev) {
      if (!base || !quad) return null;
      const box = cv.getBoundingClientRect(), x = ev.clientX - box.left, y = ev.clientY - box.top;
      const mx = (x - W / 2) / (S * view.k) + view.cx, my = (y - H / 2) / (S * view.k) + view.cy;
      const found = base.shapes.find(s => hitCtx.isPointInPath(s.path2d, mx, my));
      const p = quad.tree.find(mx, my, 6 / (S * view.k));
      return { x, y, code: found ? found.code : null, p };
    }
    cv.addEventListener("pointermove", ev => {
      const h = hit(ev);
      if (!h) return;
      hover = h.p ? { kind: "dot", p: h.p } : h.code ? { kind: "state", code: h.code, x: h.x, y: h.y } : null;
      cv.style.cursor = (h.code && h.code !== sel.state) || h.p ? "pointer" : "default";
      drawRings();
    });
    cv.addEventListener("pointerleave", () => { hover = null; drawRings(); });
    cv.addEventListener("click", ev => {
      const h = hit(ev);
      if (!h) return;
      if (h.code && h.code !== sel.state && !(sel.state && h.p)) { zoomTo(h.code); return; }     // click a state to zoom in
      pinned = h.p && !(pinned && pinned.p === h.p) ? { kind: "dot", p: h.p } : null;
      drawRings();
    });

    // ---------- redraw everything ----------
    function update() {
      clearTimeout(peekTimer); peek = null;      // any real filter change ends the preview
      D = compute();
      indexDots();
      pinned = null;
      const preset = activePreset();
      presetBtns.forEach((b, i) => {
        const on = preset === PRESETS[i];
        b.setAttribute("aria-pressed", on);
      });
      // keep the drop-downs and the color legend in step with the selection
      const sync = (row, on, count) => {
        row.input.checked = on;
        if (count === undefined) return;
        row.count.textContent = n(count);
        row.row.style.opacity = count || on ? 1 : 0.45;
      };
      const head = (set, all, one, many) => !set.size ? all : set.size === 1 ? one([...set][0]) : `${set.size} ${many}`;
      sync(allTypes, !sel.types.size);
      typeRows.forEach(t => sync(t, sel.types.has(t.i), D.type[t.i]));
      typeDd.head.textContent = head(sel.types, "All types", i => TYPES[i][1], "types selected");
      sync(allWeather, !sel.weather.size);
      weatherRows.forEach(w => sync(w, sel.weather.has(w.i), D.weather[w.i]));
      weatherDd.head.textContent = head(sel.weather, "All weather", i => WEATHER[i][1], "selected");
      sync(outcomeRows[0], !sel.fatalOnly);
      sync(outcomeRows[1], sel.fatalOnly, D.fatal);
      outcomeDd.head.textContent = sel.fatalOnly ? "Fatal only" : "All outcomes";
      // legend: one row per color family, listing only the types that can be on the map
      const key = (mark, label) => `<span style="display:inline-flex;align-items:center;gap:4px;white-space:nowrap">${mark}${label}</span>`;
      const rows = families.map(g => ({ label: g.label, ids: g.ids.filter(i => !sel.types.size || sel.types.has(i)) })).filter(g => g.ids.length);
      $(".e-legend").innerHTML = rows.map(g => `<div style="display:flex;gap:0 8px"><span style="flex:none;width:150px;white-space:nowrap;color:${C.gray}">${g.label || "Other"}</span><span style="display:flex;flex-wrap:wrap;gap:0 12px">${g.ids.map(i => key(swatch(TYPES[i][2]), TYPES[i][1])).join("")}</span></div>`).join("") +
        (sel.types.size > 4 ? `<div style="color:${C.gray}">5+ colors are hard to tell apart.</div>` : "") +
        `<div style="position:absolute;right:0;top:5px;text-align:right;color:${C.gray}">● fatal &nbsp;○ not fatal</div>`;
      $(".e-caption").innerHTML = caption();
      $(".e-summary").innerHTML = summaryHtml();
      renderStates();
      drawTime("year", YEARS.map(v => D.yN.get(v) || 0), YEARS.map(v => D.yF.get(v) || 0), v => !sel.years || (v >= sel.years[0] && v <= sel.years[1]), !!sel.years);
      drawTime("month", D.mN, D.mF, v => !sel.months.size || sel.months.has(v), sel.months.size > 0);
      back.style.display = sel.state ? "" : "none";
      [[".e-mclear", sel.months.size > 0], [".e-yclear", !!sel.years]].forEach(([s, on]) => {
        const b = $(s);
        b.disabled = !on;
      });
      readout("month");
      readout("year");
      drawMap();
    }

    function layout() {
      const wide = el.clientWidth >= 820;
      $(".e-main").style.flexDirection = wide ? "row" : "column";
      $(".e-side").style.flex = wide ? "0 0 250px" : "none";
      $(".e-time").style.flexDirection = wide ? "row" : "column";
      buildTime(ys, "year", YEARS.map(v => "’" + String(v).slice(2)), YEARS);
      buildTime(ms, "month", MONTHS.map(m => m[0]), d3.range(12));
    }

    // open on all incidents, and redraw when the figure changes width
    let lastWidth = el.clientWidth;
    layout(); update();
    new ResizeObserver(() => { if (el.clientWidth !== lastWidth) { lastWidth = el.clientWidth; layout(); update(); } }).observe(el);

    d3.json(ATLAS_URL).then(topo => {
      const states = topo.objects.states, outline = d3.geoPath();
      const shapes = topojson.feature(topo, states).features
        .filter(f => CODE_OF.has(f.properties.name))
        .map(f => ({ code: CODE_OF.get(f.properties.name), feature: f, path2d: new Path2D(outline(f)) }));
      const midwest = states.geometries.filter(g => MIDWEST.has(CODE_OF.get(g.properties.name)));
      base = {
        shapes, byCode: new Map(shapes.map(s => [s.code, s])),
        nation: topojson.feature(topo, topo.objects.nation),
        borders: topojson.mesh(topo, states, (a, b) => a !== b),
        midwest: topojson.merge(topo, midwest)
      };
      drawMap();
    }).catch(err => { console.error(err); $(".e-msg").textContent = "Could not load the map outline."; });
  };
})();