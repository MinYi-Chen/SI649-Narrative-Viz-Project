// Chart D: fatal share in Feb–Sep and Oct–Jan, as it happened and with the same weather or purpose mix.
// "Same mix" = give each weather type (or flight purpose) the same weight in both seasons
// (its share of all incidents) and keep each season's own fatal share inside that type.
window.charts = window.charts || {};
(function () {
  const C = COLORS;
  const WINTER = [10, 11, 12, 1];            // calendar months, Oct to Jan
  const WX = [["IMC", C.storm], ["VMC", C.sky], ["Unknown", C.mist]];

  window.charts.d = function (incidents, el) {
    const isWinter = e => WINTER.includes(e.month);
    const winter = incidents.filter(isWinter), rest = incidents.filter(e => !isWinter(e));
    const rate = rows => rows.filter(e => e.fatal).length / rows.length * 100;
    const actual = rate(winter) - rate(rest);
    // fatal share of each season if both had the mix of all incidents
    function matched(key) {
      let s = 0, w = 0;
      d3.group(incidents, key).forEach(rows => {
        const share = rows.length / incidents.length;
        s += share * rate(rows.filter(e => !isWinter(e)));
        w += share * rate(rows.filter(isWinter));
      });
      return [s, w];
    }
    const real = [rate(rest), rate(winter)];
    const wx = matched(e => e.weather), pu = matched(e => e.purpose);
    const gap = v => v[1] - v[0];
    console.assert(Math.abs(actual - 3.6857) < 0.001 && Math.abs(gap(wx) - 1.9064) < 0.001 && Math.abs(gap(pu) - 3.4754) < 0.001, "D gaps differ from the notebook");

    const mix = rows => WX.map(([k]) => rows.filter(e => e.weather === k).length / rows.length * 100);
    const mixRest = mix(rest), mixWinter = mix(winter), mixAll = mix(incidents);
    const f1 = v => v.toFixed(1), pct = v => f1(v) + "%";
    const NAMES = ["Feb–Sep", "Oct–Jan"];

    const OPT = [
      { label: "What actually happened", v: real, mix: [mixRest, mixWinter], mixTitle: "Weather in each season",
        say: "A larger share of incidents were fatal in Oct–Jan than in Feb–Sep." },
      { label: "If both had the same weather", v: wx, mix: [mixAll, mixAll], mixTitle: "Weather, set to be the same",
        say: `The difference shrinks from ${f1(actual)} to ${f1(gap(wx))}. About half of it goes together with IMC being more common in Oct–Jan. The rest remains.` },
      { label: "If both had the same flight purposes", v: pu, mix: [mixRest, mixWinter], mixTitle: "Weather in each season", hideMix: true,
        say: `The difference stays about the same (${f1(actual)} to ${f1(gap(pu))}). The kinds of flying in each season do not account for it.` }
    ];
    const max = d3.scaleLinear().domain([0, real[1]]).nice(4).domain()[1] * 1.3;   // room for the labels

    el.innerHTML = `
      <div class="fig-title">With the same weather, the gap between the seasons is about half as large</div>
      <div class="fig-sub">Share of incidents that were fatal, 2008–2025</div>
      <div class="d-ctl" style="display:flex;gap:6px;flex-wrap:wrap;padding:0 0 18px"></div>
      <div class="d-main" style="display:flex;gap:28px">
        <div style="flex:1 1 0;min-width:0">
          ${NAMES.map(name => `
            <div class="d-bar" style="display:flex;align-items:center;gap:10px;margin-bottom:10px">
              <span style="width:64px;font-size:15px">${name}</span>
              <span style="flex:1;position:relative;height:34px;border-left:1px solid ${C.gray}">
                <span class="d-fill" style="position:absolute;left:0;top:0;height:34px;background:${C.brick};transition:width .5s"></span>
                <span class="d-val" style="position:absolute;top:0;line-height:34px;white-space:nowrap;transition:left .5s"></span>
              </span>
            </div>`).join("")}
          <div class="d-mixbox" style="border-top:1px solid ${C.line};margin-top:16px;padding-top:10px">
            <div class="d-mt fig-head" style="margin-bottom:8px"></div>
            <div style="display:flex;gap:10px;font-size:14px;font-weight:700;margin-bottom:2px">
              <span style="width:64px"></span><span style="width:54px;text-align:right;color:${C.storm}">IMC</span><span style="flex:1"></span><span style="width:54px;color:${C.sky}">VMC</span>
            </div>
            ${NAMES.map(name => `
              <div class="d-strip" style="display:flex;align-items:center;gap:10px;margin-bottom:6px">
                <span style="width:64px;font-size:15px">${name}</span>
                <span class="d-imc" style="width:54px;text-align:right;font-weight:700;font-size:15px;color:${C.storm}"></span>
                <span style="flex:1;display:flex;height:24px">${WX.map(([, col]) => `<span class="d-seg" style="display:block;height:24px;background:${col};transition:width .5s"></span>`).join("")}</span>
                <span class="d-vmc" style="width:54px;font-weight:700;font-size:15px;color:${C.sky}"></span>
              </div>`).join("")}
          </div>
        </div>
        <div class="d-side" aria-live="polite" style="flex:0 0 280px;background:${C.panel};padding:14px 18px;align-self:flex-start">
          <div style="font-size:15px">Oct–Jan is higher by</div>
          <div style="line-height:1.2;margin:2px 0 8px"><span class="d-big" style="font-size:44px;font-weight:700"></span> <span style="font-size:15px">percentage points</span></div>
          <div class="d-say" style="font-size:14px;line-height:1.55"></div>
        </div>
      </div>
      <button class="btn d-method-toggle" type="button" aria-expanded="false" aria-controls="d-method-note">Show calculation note</button>
      <section class="d-method" id="d-method-note" aria-labelledby="d-method-title" hidden>
        <h3 id="d-method-title">Matched fatal share for season <var>s</var></h3>
        <p class="d-equation"><var>R</var>(<var>s</var>) = Σ<sub><var>w</var></sub> <var>p</var>(<var>w</var>) × <var>r</var>(<var>s</var>, <var>w</var>)</p>
        <ul>
          <li><var>s</var> = season (Feb–Sep or Oct–Jan)</li>
          <li><var>w</var> = weather group (VMC, IMC, Unknown)</li>
          <li><var>p</var>(<var>w</var>) = share of <strong>all</strong> incidents in weather <var>w</var> (the same for both seasons)</li>
          <li><var>r</var>(<var>s</var>, <var>w</var>) = fatal incidents ÷ all incidents, in season <var>s</var> and weather <var>w</var></li>
        </ul>
        <h3>Gap</h3>
        <p class="d-equation">Gap = <var>R</var>(Oct–Jan) − <var>R</var>(Feb–Sep)</p>
        <h3>With the numbers (in %)</h3>
        <p class="d-rounding">Weights and rates below are rounded for display; results use unrounded data.</p>
        <p class="d-equation"><var>R</var>(Feb–Sep) = 0.944 × 14.2 <wbr>+ 0.046 × 58.6 <wbr>+ 0.011 × 24.7 <wbr>≈ 16.3%</p>
        <p class="d-equation"><var>R</var>(Oct–Jan) = 0.944 × 16.3 <wbr>+ 0.046 × 56.7 <wbr>+ 0.011 × 26.9 <wbr>≈ 18.2%</p>
        <p class="d-equation"><strong>Gap = 18.2 − 16.3 = 1.9 percentage points</strong></p>
      </section>
      <div class="fig-note">“Same” means each season is given the mix found in all incidents, while keeping its own fatal share within each group. Differences are calculated before rounding. Gray = weather unknown. A comparison of patterns, not proof of cause.<br>Source: NTSB CAROL.</div>`;

    const $ = s => el.querySelector(s);
    const noteToggle = $(".d-method-toggle"), note = $(".d-method");
    noteToggle.addEventListener("click", () => {
      note.hidden = !note.hidden;
      noteToggle.setAttribute("aria-expanded", String(!note.hidden));
      noteToggle.textContent = note.hidden ? "Show calculation note" : "Hide calculation note";
    });
    let pick = 1;                              // start on the weather comparison, the point of the title

    const btns = OPT.map((o, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = o.label;
      b.className = "btn";
      b.addEventListener("click", () => { pick = i; update(); });
      $(".d-ctl").appendChild(b);
      return b;
    });

    function update() {
      const o = OPT[pick];
      btns.forEach((b, k) => {
        const on = k === pick;
        b.setAttribute("aria-pressed", on);
      });
      el.querySelectorAll(".d-bar").forEach((bar, s) => {
        const w = o.v[s] / max * 100, val = bar.querySelector(".d-val");
        bar.querySelector(".d-fill").style.width = w + "%";
        val.style.left = `calc(${w}% + 8px)`;
        val.innerHTML = `<b style="font-size:20px">${pct(o.v[s])}</b>` + (pick ? ` <span style="font-size:13px;color:${C.gray}">actual ${pct(real[s])}</span>` : "");
      });
      el.querySelectorAll(".d-strip").forEach((strip, s) => {
        strip.querySelectorAll(".d-seg").forEach((seg, k) => { seg.style.width = o.mix[s][k] + "%"; });
        strip.querySelector(".d-imc").textContent = pct(o.mix[s][0]);   // each number sits at its own color's end
        strip.querySelector(".d-vmc").textContent = pct(o.mix[s][1]);
      });
      $(".d-mt").textContent = o.mixTitle;
      $(".d-mixbox").style.visibility = o.hideMix ? "hidden" : "";   // keeps its space, so nothing jumps
      $(".d-big").textContent = f1(gap(o.v));
      $(".d-say").textContent = o.say;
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
