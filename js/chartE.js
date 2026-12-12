// Chart E: does the national pattern hold in each state?
// The map colors each state by its Oct–Jan minus Feb–Sep difference, in fatal share or in IMC share.
// Click a state (or choose one) to zoom in, see its incidents as dots, and compare it with the U.S.
window.charts = window.charts || {};
(function () {
  const C = COLORS;
  const ATLAS_URL = "https://cdn.jsdelivr.net/npm/us-atlas@3/states-albers-10m.json";   // already projected to 975 x 610
  const MAP_W = 975, MAP_H = 610;
  const OCT_JAN = [10, 11, 12, 1];          // calendar months, as in Charts B to D
  const MIN_N = 40;                          // fewer Oct–Jan (or Feb–Sep) incidents than this: too few to compare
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

  // The two lenses match the two earlier findings: Chart B (fatal share) and Chart C (IMC share).
  const LENS = {
    fatal: { label: "Fatal share", head: "Share that were fatal", adj: "fatal", color: C.brick, light: "#E3A493", rest: C.slate,
      partName: "Fatal", restName: "Not fatal", more: "more often fatal", less: "less often fatal" },
    imc: { label: "IMC (low visibility) share", head: "Share in IMC (low visibility)", adj: "IMC", color: C.storm, light: "#C0AED5", rest: C.sky,
      partName: "IMC", restName: "VMC or unknown", more: "more often in IMC", less: "less often in IMC" }
  };
  // difference in percentage points, Oct–Jan minus Feb–Sep
  const BREAKS = [-5, -1, 1, 5];
  const binOf = g => g < -5 ? 0 : g < -1 ? 1 : g <= 1 ? 2 : g < 5 ? 3 : 4;
  const binColors = L => ["#5F7285", "#AEBBC8", "#E4E6E9", L.light, L.color];
  const BIN_NAMES = ["Lower in Oct–Jan by 5+ pts", "Lower by 1–5 pts", "About the same (within 1 pt)", "Higher by 1–5 pts", "Higher in Oct–Jan by 5+ pts"];
  const isOctJan = e => OCT_JAN.includes(e.month);
  const typeKey = e => UNCLASSIFIED.includes(e.purpose) ? "other" : e.purpose;
  const typeName = k => k === "other" ? UNCLASSIFIED_LABEL : k === "Aerial application" ? "Crop spraying" : typeLabel(k);

  function stats(rows) {
    const s = { n: rows.length, S: { n: 0, fatal: 0, imc: 0 }, W: { n: 0, fatal: 0, imc: 0 } };
    rows.forEach(e => { const p = isOctJan(e) ? s.W : s.S; p.n++; if (e.fatal) p.fatal++; if (e.weather === "IMC") p.imc++; });
    return s;
  }
  const shareOf = (s, lens, per) => s[per].n ? s[per][lens] / s[per].n * 100 : NaN;
  const gapOf = (s, lens) => shareOf(s, lens, "W") - shareOf(s, lens, "S");
  const enough = s => s.W.n >= MIN_N && s.S.n >= MIN_N;
  // rough 95% range for a difference of two shares: used only to warn that a gap could be chance
  function couldBeChance(s, lens) {
    const a = s.W[lens] / s.W.n, b = s.S[lens] / s.S.n;
    return Math.abs(a - b) < 1.96 * Math.sqrt(a * (1 - a) / s.W.n + b * (1 - b) / s.S.n);
  }

  window.charts.e = function (incidents, el) {
    const n = fmt, p1 = v => v.toFixed(1) + "%";
    const pts = v => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(1) + " pts";
    const parseDate = d3.timeParse("%Y-%m-%d"), dateFmt = d3.timeFormat("%b %-d, %Y");

    // ---------- prepare ----------
    const proj = d3.geoAlbersUsa().scale(1300).translate([487.5, 305]);
    const byState = d3.group(incidents, e => e.state);
    const ST = new Map(Object.keys(STATE_NAMES).map(code => {
      const rows = byState.get(code) || [];
      return [code, { code, name: STATE_NAMES[code], rows, s: stats(rows) }];
    }));
    const US = { code: null, name: "United States", rows: incidents, s: stats(incidents) };
    const dotsOf = new Map();
    incidents.forEach(e => {
      if (e.lat === null || e.lon === null || !ST.has(e.state)) return;
      const xy = proj([e.lon, e.lat]);
      if (!xy) return;
      if (!dotsOf.has(e.state)) dotsOf.set(e.state, []);
      dotsOf.get(e.state).push({ e, xy });
    });
    const comparable = [...ST.values()].filter(t => enough(t.s));
    const tally = lens => { const c = [0, 0, 0, 0, 0]; comparable.forEach(t => c[binOf(gapOf(t.s, lens))]++); return c; };
    const TALLY = { fatal: tally("fatal"), imc: tally("imc") };
    // bar scales for the state card: the same for every state, so states can be compared
    const cardMax = lens => d3.scaleLinear().domain([0, d3.max(comparable, t => Math.max(shareOf(t.s, lens, "S"), shareOf(t.s, lens, "W")))]).nice(4).domain()[1];
    const MAX = { fatal: cardMax("fatal"), imc: cardMax("imc") };
    const noState = incidents.filter(e => !ST.has(e.state)).length;
    console.log("Chart E tally (lower 5+, lower 1–5, same, higher 1–5, higher 5+), " + comparable.length + " states:", JSON.stringify(TALLY));

    // ---------- examples: each one answers a question the text asks ----------
    const EXAMPLES = [
      { key: "MI", label: "Michigan", state: "MI", text: t => {
        const s = t.s;
        return `<b>Michigan</b> shows the national pattern strongly. IMC rose from ${p1(shareOf(s, "imc", "S"))} of incidents in Feb–Sep to <b>${p1(shareOf(s, "imc", "W"))}</b> in Oct–Jan, and the fatal share from ${p1(shareOf(s, "fatal", "S"))} to <b>${p1(shareOf(s, "fatal", "W"))}</b>.`; } },
      { key: "AZ", label: "Arizona", state: "AZ", text: t => {
        const s = t.s;
        return `<b>Arizona</b> breaks the pattern. IMC stays rare even in Oct–Jan (${p1(shareOf(s, "imc", "S"))} in Feb–Sep, ${p1(shareOf(s, "imc", "W"))} in Oct–Jan), and Oct–Jan incidents were not more often fatal (${p1(shareOf(s, "fatal", "W"))} vs ${p1(shareOf(s, "fatal", "S"))} in Feb–Sep).`; } },
      { key: "IA", label: "Iowa: summer crop spraying", state: "IA", text: t => {
        const summer = t.rows.filter(e => [6, 7, 8].includes(e.month));
        const cs = summer.filter(e => e.purpose === "Aerial application").length;
        const crop = incidents.filter(e => e.purpose === "Aerial application"), cropF = crop.filter(e => e.fatal).length / crop.length * 100;
        return `<b>Iowa</b>'s busiest months are in summer, and <b>${p1(cs / summer.length * 100)}</b> of its June–August incidents were crop spraying (aerial application), which is less often fatal than average (${p1(cropF)} vs ${p1((US.s.S.fatal + US.s.W.fatal) / US.s.n * 100)} nationally). Yet Oct–Jan incidents were still more often fatal: <b>${p1(shareOf(t.s, "fatal", "W"))}</b> vs ${p1(shareOf(t.s, "fatal", "S"))}. The busiest season is not the deadliest.`; } }
    ];

    // ---------- state of the controls ----------
    const sel = { lens: "fatal", state: null };
    const target = () => sel.state ? ST.get(sel.state) : US;
    const activeExample = () => EXAMPLES.find(x => x.state === sel.state);

    // ---------- layout ----------
    el.innerHTML = `
      <div class="fig-title">Does the national pattern hold in each state?</div>
      <div class="fig-sub">Difference between Oct–Jan and Feb–Sep, by state, 2008–2025. Click a state, or choose one, to compare it with the U.S.</div>
      <div class="e-def"><b>IMC</b> (instrument meteorological conditions): weather too poor to fly by sight, so pilots must rely on instruments. <b>VMC</b>: good enough to fly by sight.</div>
      <div class="e-bar">
        <div class="e-ctl"><span class="e-lab">Compare</span><span class="e-lens"></span></div>
        <div class="e-ctl"><span class="e-lab">State</span><select class="e-pick select" aria-label="Choose a state"></select></div>
        <div class="e-ctl"><span class="e-lab">Try</span><span class="e-ex"></span></div>
      </div>
      <div class="e-caption" aria-live="polite"></div>
      <div class="e-main">
        <div class="e-mapcol">
          <div class="e-mw">
            <svg class="e-map" viewBox="0 0 ${MAP_W} ${MAP_H}" role="img" aria-label="Map of U.S. states colored by the Oct–Jan minus Feb–Sep difference">
              <defs><pattern id="e-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#fff"/><line x1="0" y1="0" x2="0" y2="7" stroke="#C3C7CD" stroke-width="2.4"/></pattern></defs>
              <g class="e-zoom"><g class="e-states"></g><path class="e-borders" fill="none"/><path class="e-focus" fill="none"/><g class="e-dots"></g><circle class="e-ring" r="0" fill="none"/></g>
            </svg>
            <button class="e-back btn small" type="button">← Back to U.S.</button>
            <div class="e-msg">Loading map…</div>
            <div class="e-tip tip" role="status"></div>
          </div>
          <div class="e-legend"></div>
        </div>
        <div class="e-side">
          <div class="e-card" aria-live="polite"></div>
        </div>
      </div>
      <div class="fig-note">Differences are in percentage points: Oct–Jan share minus Feb–Sep share. These are shares of investigated incidents, not rates: the data has no flight counts.
        Hatched states had fewer than ${MIN_N} incidents in Oct–Jan or in Feb–Sep; their shares swing widely, and even in larger states a gap of a few points can be chance.
        State totals use the recorded state; ${n(noState)} incidents in territories, offshore or with no state are left out. Dots show incidents with coordinates, so a few may fall outside the outline.<br>Source: NTSB CAROL. Map: us-atlas.</div>`;

    const $ = s => el.querySelector(s);
    const svg = d3.select($(".e-map")), zoomG = svg.select(".e-zoom"), tip = $(".e-tip"), mw = $(".e-mw");

    // ---------- controls ----------
    function button(parent, html, cls, onClick) {
      const b = document.createElement("button");
      b.type = "button"; b.className = cls; b.innerHTML = html;
      b.addEventListener("click", onClick);
      parent.appendChild(b);
      return b;
    }
    const lensBtns = Object.entries(LENS).map(([k, L]) => {
      const b = button($(".e-lens"), `<span class="e-sw" style="background:${L.color}"></span>${L.label}`, "btn e-seg", () => { sel.lens = k; update(); });
      b.dataset.k = k; return b;
    });
    const exBtns = EXAMPLES.map(x => button($(".e-ex"), x.label, "btn small", () => go(x.state)));
    const pick = $(".e-pick");
    pick.innerHTML = `<option value="">United States (all)</option>` + [...ST.values()].sort((a, b) => d3.ascending(a.name, b.name))
      .map(t => `<option value="${t.code}">${t.name}${enough(t.s) ? "" : " (few incidents)"}</option>`).join("");
    pick.addEventListener("change", () => go(pick.value || null));
    $(".e-back").addEventListener("click", () => go(null));
    el.addEventListener("keydown", ev => { if (ev.key === "Escape" && sel.state) go(null); });

    // ---------- map ----------
    let base = null, view = { cx: MAP_W / 2, cy: MAP_H / 2, k: 1 }, quad = null, hoverDot = null;
    const tf = v => `translate(${MAP_W / 2},${MAP_H / 2}) scale(${v.k}) translate(${-v.cx},${-v.cy})`;
    function viewOf(code) {
      const shape = code && base && base.byCode.get(code);
      if (!shape) return { cx: MAP_W / 2, cy: MAP_H / 2, k: 1 };
      const [[x0, y0], [x1, y1]] = d3.geoPath().bounds(shape.feature);
      return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, k: Math.min(12, 0.82 / Math.max((x1 - x0) / MAP_W, (y1 - y0) / MAP_H)) };
    }
    function go(code) {
      sel.state = code; hoverDot = null; hideTip();
      const to = viewOf(code), from = view, move = d3.interpolate(from, to);
      zoomG.select(".e-dots").selectAll("*").remove();
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      zoomG.interrupt().transition().duration(calm ? 0 : 650).ease(d3.easeCubicInOut)
        .attrTween("transform", () => t => { view = move(t); return tf(view); })
        .on("end", () => { view = to; drawDots(); });
      update();
    }
    function drawStates() {
      if (!base) return;
      const L = LENS[sel.lens], cols = binColors(L);
      zoomG.select(".e-states").selectAll("path").data(base.shapes, d => d.code)
        .join(enter => enter.append("path").attr("d", d => d.d).attr("data-code", d => d.code).style("cursor", "pointer")
          .on("click", (ev, d) => { if (d.code !== sel.state) go(d.code); }))
        .attr("fill", d => { const t = ST.get(d.code); if (d.code === sel.state) return "#fff"; return enough(t.s) ? cols[binOf(gapOf(t.s, sel.lens))] : "url(#e-hatch)"; })
        .attr("opacity", d => !sel.state || d.code === sel.state ? 1 : 0.28);
      zoomG.select(".e-borders").attr("d", base.borders).attr("stroke", "#fff").attr("stroke-width", 1).attr("vector-effect", "non-scaling-stroke");
      const f = sel.state && base.byCode.get(sel.state);
      zoomG.select(".e-focus").attr("d", f ? f.d : null).attr("stroke", C.ink).attr("stroke-width", 2).attr("vector-effect", "non-scaling-stroke");
    }
    // dots: only for the selected state, colored by the current lens
    function dotList() {
      if (!sel.state) return [];
      return dotsOf.get(sel.state) || [];
    }
    const partOf = e => sel.lens === "fatal" ? e.fatal : e.weather === "IMC";
    function drawDots() {
      const g = zoomG.select(".e-dots");
      g.selectAll("*").remove();
      quad = null;
      if (!sel.state || !base) return;
      const L = LENS[sel.lens], list = dotList().slice().sort((a, b) => partOf(a.e) - partOf(b.e));   // highlighted dots on top
      const k = view.k, r = (list.length > 1200 ? 2.3 : list.length > 400 ? 3 : 3.8) / k;
      g.selectAll("circle").data(list).join("circle")
        .attr("cx", p => p.xy[0]).attr("cy", p => p.xy[1])
        .attr("r", p => partOf(p.e) ? r * 1.15 : r)
        .attr("fill", p => partOf(p.e) ? L.color : "#fff")
        .attr("fill-opacity", p => partOf(p.e) ? 0.9 : 0.6)
        .attr("stroke", p => partOf(p.e) ? "#fff" : L.rest).attr("stroke-width", p => partOf(p.e) ? 0.6 : 1.1)
        .attr("vector-effect", "non-scaling-stroke").style("pointer-events", "none");
      quad = { tree: d3.quadtree().x(p => p.xy[0]).y(p => p.xy[1]).addAll(list), same: d3.rollup(list, v => v.length, p => p.xy.join()), r };
    }

    // ---------- tooltip ----------
    function hideTip() { tip.style.display = "none"; zoomG.select(".e-ring").attr("r", 0); }
    function placeTip(html, x0, y0) {
      tip.innerHTML = html; tip.style.display = "block";
      const W = mw.clientWidth, H = mw.clientHeight;
      let x = x0 + 14, y = y0 + 12;
      if (x + tip.offsetWidth > W) x = x0 - tip.offsetWidth - 14;
      if (y + tip.offsetHeight > H) y = y0 - tip.offsetHeight - 12;
      tip.style.left = Math.max(0, x) + "px"; tip.style.top = Math.max(0, y) + "px";
    }
    function stateTip(code) {
      const t = ST.get(code), L = LENS[sel.lens], s = t.s;
      const body = enough(s)
        ? `${L.head}<br>Feb–Sep <b>${p1(shareOf(s, sel.lens, "S"))}</b> · Oct–Jan <b>${p1(shareOf(s, sel.lens, "W"))}</b> <span style="color:${C.gray}">(${pts(gapOf(s, sel.lens))})</span>`
        : `<span style="color:${C.gray}">Too few incidents to compare: ${n(s.W.n)} in Oct–Jan, ${n(s.S.n)} in Feb–Sep</span>`;
      return `<b>${t.name}</b> · ${n(s.n)} incidents<br>${body}${code === sel.state ? "" : `<br><span style="color:${C.gray}">Click to look closer</span>`}`;
    }
    function dotTip(p) {
      const e = p.e, d = parseDate(e.date), same = quad.same.get(p.xy.join()) - 1;
      const w = WEATHER.find(x => x[0] === e.weather) || WEATHER[2];
      return `<b>${d ? dateFmt(d) : MONTHS[e.month - 1] + " " + e.year}</b>${e.city ? " · " + e.city : ""}<br>
        ${typeName(typeKey(e))} · ${isOctJan(e) ? "Oct–Jan" : "Feb–Sep"}<br>
        ${e.fatal ? `<b style="color:${C.brick}">Fatal</b>, ${e.deaths} ${e.deaths === 1 ? "death" : "deaths"}` : "Not fatal"} · <span style="color:${w[2]}">${e.weather === "Unknown" ? "weather unknown" : e.weather}</span>
        <span style="color:${C.gray}">${same > 0 ? `<br>+ ${n(same)} more at this exact spot` : ""}</span>`;
    }
    svg.on("pointermove", ev => {
      const box = mw.getBoundingClientRect(), x = ev.clientX - box.left, y = ev.clientY - box.top;
      if (sel.state && quad) {
        const [mx, my] = d3.pointer(ev, zoomG.node()), scale = view.k * mw.clientWidth / MAP_W;
        const p = quad.tree.find(mx, my, 8 / scale);
        if (p) {
          hoverDot = p;
          zoomG.select(".e-ring").attr("cx", p.xy[0]).attr("cy", p.xy[1]).attr("r", quad.r + 4 / view.k)
            .attr("stroke", C.ink).attr("stroke-width", 1.6).attr("vector-effect", "non-scaling-stroke");
          placeTip(dotTip(p), x, y); return;
        }
      }
      hoverDot = null; zoomG.select(".e-ring").attr("r", 0);
      const path = ev.target.closest && ev.target.closest("path[data-code]");
      if (path) placeTip(stateTip(path.dataset.code), x, y); else tip.style.display = "none";
    });
    svg.on("pointerleave", hideTip);

    // ---------- legend ----------
    function legendHtml() {
      const L = LENS[sel.lens], cols = binColors(L), us = gapOf(US.s, sel.lens), b = binOf(us);
      const lo = [-Infinity, ...BREAKS][b], hi = [...BREAKS, Infinity][b];
      const within = isFinite(lo) && isFinite(hi) ? (us - lo) / (hi - lo) : 0.5;
      const sw = 54;
      const boxes = cols.map((c, i) => `<span title="${BIN_NAMES[i]}" style="position:relative;display:block;width:${sw}px;height:12px;background:${c}">${i === b ? `<i style="position:absolute;left:${within * sw - 1}px;top:-4px;width:2px;height:20px;background:${C.ink}"></i>` : ""}</span>`).join("");
      const ticks = BREAKS.map((v, i) => `<span style="position:absolute;left:${(i + 1) * sw}px;transform:translateX(-50%)">${v > 0 ? "+" + v : "−" + Math.abs(v)}</span>`).join("");
      const key = (mark, label) => `<span>${mark}${label}</span>`;
      const side = [
        key(`<i class="e-usmark"></i>`, `U.S. overall: <b>${pts(us)}</b>`),
        key(`<svg width="22" height="12"><rect width="22" height="12" fill="url(#e-hatch)" stroke="#C3C7CD"/></svg>`, "Too few incidents to compare")
      ];
      if (sel.state) side.push(key(`<svg width="12" height="12"><circle cx="6" cy="6" r="4.5" fill="${L.color}"/></svg>`, `${L.partName} &nbsp;<svg width="12" height="12"><circle cx="6" cy="6" r="4" fill="#fff" stroke="${L.rest}" stroke-width="1.3"/></svg> ${L.restName}, one dot per incident`));
      return `<div class="e-lk">
          <div><div class="e-lt">${L.label}: Oct–Jan minus Feb–Sep <span style="font-weight:400;color:${C.gray}">(percentage points)</span></div>
            <div style="display:flex">${boxes}</div>
            <div style="position:relative;height:16px;font-size:12px;color:${C.gray};margin-top:2px">${ticks}</div>
            <div style="display:flex;justify-content:space-between;width:${sw * 5}px;font-size:12px;color:${C.gray}"><span>← lower in Oct–Jan</span><span>higher →</span></div></div>
          <div class="e-lside">${side.join("")}</div>
        </div>`;
    }

    // ---------- state card ----------
    function barGroup(lens, t, first) {
      const L = LENS[lens], s = t.s, max = MAX[lens], ok = !t.code || enough(t.s);
      const row = (label, per, color) => {
        const v = shareOf(s, lens, per), u = shareOf(US.s, lens, per), w = Math.min(100, v / max * 100);
        return `<div class="e-row"><span class="e-rl">${label}</span>
          <span class="e-track">${ok || s[per].n ? `<span style="width:${w}%;background:${color}"></span>` : ""}${t.code ? `<i style="left:${Math.min(100, u / max * 100)}%" title="U.S. ${p1(u)}"></i>` : ""}</span>
          <span class="e-rv">${s[per].n ? p1(v) : "–"}</span></div>`;
      };
      const g = gapOf(s, lens);
      const foot = !t.code ? `Oct–Jan is <b>${pts(g)}</b>` : ok ? `Difference: <b>${pts(g)}</b> <span style="color:${C.gray}">(U.S. ${pts(gapOf(US.s, lens))})</span>` : `<span style="color:${C.gray}">Too few incidents to compare</span>`;
      return `<div class="e-g${first ? " on" : ""}">
          <div class="e-gh"><span class="e-sw" style="background:${L.color}"></span>${L.head}</div>
          ${row("Feb–Sep", "S", L.light)}${row("Oct–Jan", "W", L.color)}
          <div class="e-gf">${foot}</div></div>`;
    }
    function verdict(t) {
      const L = LENS[sel.lens], s = t.s;
      if (!enough(s)) return { head: "Too few incidents to tell", color: C.mist, sub: `Only ${n(s.W.n)} incidents in Oct–Jan and ${n(s.S.n)} in Feb–Sep.` };
      const g = gapOf(s, sel.lens), b = binOf(g), chance = couldBeChance(s, sel.lens);
      const pair = `${p1(shareOf(s, sel.lens, "W"))} in Oct–Jan vs ${p1(shareOf(s, sel.lens, "S"))} in Feb–Sep`;
      const note = chance ? ` With ${n(s.W.n)} Oct–Jan incidents, a gap this size could be chance.` : "";
      const cols = binColors(L);
      if (b >= 3) return { head: b === 3 && chance ? "Leans toward the U.S. pattern" : "Follows the U.S. pattern", color: cols[b], sub: `Oct–Jan incidents were ${L.more}: ${pair}.${note}` };
      if (b === 2) return { head: "No clear Oct–Jan rise", color: cols[2], sub: `About the same in both periods: ${pair}.${note}` };
      return { head: chance ? "Leans the other way" : "Opposite of the U.S. pattern", color: cols[b], sub: `Oct–Jan incidents were ${L.less}: ${pair}.${note}` };
    }
    function tallyHtml() {
      const L = LENS[sel.lens], c = TALLY[sel.lens], cols = binColors(L), total = d3.sum(c);
      const higher = c[3] + c[4], same = c[2], lower = c[0] + c[1];
      const seg = c.map((v, i) => v ? `<span title="${BIN_NAMES[i]}: ${v} states" style="flex:${v};background:${cols[i]};color:${i === 0 || i === 4 ? "#fff" : C.ink}">${v}</span>` : "").join("");
      return `<div class="e-verdict"><div class="e-vh">State by state</div>
        <div class="e-vs">Among the ${total} states with enough incidents, Oct–Jan was <b>${L.adj === "fatal" ? "more often fatal" : "more often IMC"}</b> in <b>${higher}</b>, about the same in ${same}, and lower in ${lower}.</div>
        <div class="e-tally">${seg}</div></div>`;
    }
    function cardHtml() {
      const t = target(), other = sel.lens === "fatal" ? "imc" : "fatal";
      let top;
      if (!t.code) top = tallyHtml();
      else { const v = verdict(t); top = `<div class="e-verdict"><div class="e-vh"><span class="e-sw big" style="background:${v.color}"></span>${v.head}</div><div class="e-vs">${v.sub}</div></div>`; }
      return `<div class="e-cname">${t.name}</div>
        <div class="e-csub">${n(t.s.n)} incidents · ${n(t.s.W.n)} in Oct–Jan, ${n(t.s.S.n)} in Feb–Sep</div>
        ${top}
        ${barGroup(sel.lens, t, true)}${barGroup(other, t, false)}
        ${t.code ? `<div class="e-ckey"><i></i> U.S. overall</div>` : ""}`;
    }

    // ---------- redraw everything ----------
    function update() {
      lensBtns.forEach(b => b.setAttribute("aria-pressed", b.dataset.k === sel.lens));
      const ex = activeExample();
      exBtns.forEach((b, i) => b.setAttribute("aria-pressed", EXAMPLES[i] === ex));
      pick.value = sel.state || "";
      $(".e-back").style.display = sel.state ? "" : "none";
      $(".e-caption").innerHTML = ex ? ex.text(ST.get(ex.state)) : "";
      $(".e-caption").style.display = ex ? "" : "none";
      $(".e-legend").innerHTML = legendHtml();
      $(".e-card").innerHTML = cardHtml();
      drawStates();
      if (!zoomG.node().__transition) drawDots();
    }

    let lastW = 0;
    new ResizeObserver(() => { if (el.clientWidth !== lastW) { lastW = el.clientWidth; el.classList.toggle("e-wide", lastW >= 820); } }).observe(el);
    update();

    d3.json(ATLAS_URL).then(topo => {
      const states = topo.objects.states, path = d3.geoPath();
      const shapes = topojson.feature(topo, states).features.filter(f => CODE_OF.has(f.properties.name))
        .map(f => ({ code: CODE_OF.get(f.properties.name), feature: f, d: path(f) }));
      base = { shapes, byCode: new Map(shapes.map(s => [s.code, s])), borders: path(topojson.mesh(topo, states, (a, b) => a !== b)) };
      $(".e-msg").style.display = "none";
      if (sel.state) { view = viewOf(sel.state); zoomG.attr("transform", tf(view)); }
      update();
    }).catch(err => { console.error(err); $(".e-msg").textContent = "Could not load the map outline."; });
  };
})();