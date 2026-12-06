// Chart A: what kinds of flights are these? Static. Two panels, each with its own scale.
window.charts = window.charts || {};
(function () {
  const C = COLORS;
  const HIGHLIGHT = ["Personal", "Airline (Part 121/129)"];   // values in the data

  function summarize(incidents, values, label) {
    const rows = incidents.filter(e => values.includes(e.purpose));
    const fatal = rows.filter(e => e.fatal).length;
    return { label, n: rows.length, fatal, share: fatal / rows.length * 100 };
  }

  window.charts.a = function (incidents, el) {
    const total = incidents.length;
    const allShare = incidents.filter(e => e.fatal).length / total * 100;
    const rows = Object.keys(TYPE_COLORS).map(v => ({ value: v, ...summarize(incidents, [v], typeLabel(v)) })).sort((a, b) => b.n - a.n);
    const other = summarize(incidents, UNCLASSIFIED, UNCLASSIFIED_LABEL + "²");
    const maxShare = d3.max(rows, d => d.n / total * 100);
    const sMax = d3.scaleLinear().domain([0, d3.max([...rows, other], d => d.share)]).nice(4).domain()[1];
    // numbers used in the footnotes
    const smallest = rows[rows.length - 1];   // footnote 1 goes on the smallest group
    smallest.label += "¹";
    const nUnknown = incidents.filter(e => e.purpose === "Unknown").length;
    const nMixed = incidents.filter(e => e.purpose === "Multiple aircraft (mixed)").length;


    function render() {
      const W = Math.max(560, el.getBoundingClientRect().width);
      const labelW = 170, gap = 28, panelW = (W - labelW - gap) / 2;   // the two panels are the same width
      const x0 = labelW, x1 = labelW + panelW + gap;
      const top = 40, rh = 28, bottom = 4;
      const all = [...rows, other];
      const rowY = i => top + i * rh;
      const yEnd = rowY(all.length);
      const H = yEnd + bottom;
      const xN = d3.scaleLinear([0, maxShare], [0, Math.max(30, panelW - 65)]);
      const xS = d3.scaleLinear([0, sMax], [0, panelW - 4]);

      el.innerHTML = `
        <div class="fig-title">Airlines account for few investigated incidents, and few of those are fatal</div>
        <div class="fig-sub">${fmt(total)} U.S. aviation incidents investigated by the NTSB, 2008–2025</div>
        <div class="fig-key">
          <span style="display:flex;align-items:center;gap:6px"><span style="width:10px;height:10px;background:${C.brick}"></span>Fatal (at least one death)</span>
          <span style="display:flex;align-items:center;gap:6px"><span style="width:10px;height:10px;background:${C.slate}"></span>Not fatal</span>
        </div>
        <svg id="a-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="display:block;overflow:visible"></svg>
        <div class="fig-note">
          ¹ Only ${smallest.n} incidents, the smallest group, so this share is less reliable.<br>
          ² Purpose not recorded (${fmt(nUnknown)} incidents), or several aircraft with different or incomplete information (${fmt(nMixed)}).<br>
          Airline = Parts 121/129; business/corporate and commuter/air taxi are separate categories. Left: share of all investigations; right: fatal share within each type. Hover a row for counts.<br>
          Source: NTSB CAROL.</div>`;

      const svg = d3.select(el).select("#a-svg");
      // shaded rows for the two types the story contrasts
      rows.forEach((d, i) => { if (HIGHLIGHT.includes(d.value)) svg.append("rect").attr("x", -8).attr("y", rowY(i)).attr("width", W + 8).attr("height", rh).attr("fill", C.panel); });
      // zero baselines only: every bar is labelled, so no gridlines or axis ticks
      [x0, x1].forEach(x => svg.append("line").attr("x1", x).attr("x2", x).attr("y1", top).attr("y2", yEnd).attr("stroke", C.gray));
      // column headers
      svg.append("text").attr("x", x0).attr("y", 12).attr("font-size", 15).attr("font-weight", 600).attr("fill", C.ink).text("Share of all incidents");
      svg.append("text").attr("x", x1).attr("y", 12).attr("font-size", 15).attr("font-weight", 600).attr("fill", C.ink).text("Share that were fatal");
      // reference line: share of all incidents that were fatal
      svg.append("line").attr("x1", x1 + xS(allShare)).attr("x2", x1 + xS(allShare)).attr("y1", top - 6).attr("y2", yEnd).attr("stroke", C.ink).attr("stroke-dasharray", "4 3");
      svg.append("text").attr("x", x1 + xS(allShare) + 5).attr("y", top - 10).attr("font-size", 13).attr("fill", C.gray).text(`all incidents ${allShare.toFixed(1)}%`);

      all.forEach((d, i) => {
        const row = svg.append("g");
        row.append("title").text(`${d.label}: ${fmt(d.n)} incidents, ${fmt(d.fatal)} fatal; ${(d.n / total * 100).toFixed(1)}% of all incidents; ${d.share.toFixed(1)}% of this group were fatal.`);
        const y = rowY(i), by = y + (rh - 14) / 2, cy = y + rh / 2 + 4;
        row.append("text").attr("x", 0).attr("y", cy).attr("font-size", 14)
          .attr("font-weight", HIGHLIGHT.includes(d.value) ? 700 : 400)
          .attr("fill", d === other || d === smallest ? C.gray : C.ink).text(d.label);   // gray name: row with a footnote caveat
        const w = Math.max(1.5, xN(d.n / total * 100)), wf = d.fatal ? Math.max(1, xN(d.fatal / total * 100)) : 0;
        row.append("rect").attr("x", x0).attr("y", by).attr("width", w).attr("height", 14).attr("fill", C.slate);
        if (wf) row.append("rect").attr("x", x0).attr("y", by).attr("width", wf).attr("height", 14).attr("fill", C.brick);
        if (wf && w > wf) row.append("rect").attr("x", x0 + wf).attr("y", by).attr("width", 1.5).attr("height", 14).attr("fill", "#fff");
        row.append("text").attr("x", x0 + w + 6).attr("y", cy).attr("font-size", 13).attr("fill", C.ink).text((d.n / total * 100).toFixed(1) + "%");
        row.append("rect").attr("x", x1).attr("y", by).attr("width", Math.max(1.5, xS(d.share))).attr("height", 14)
          .attr("fill", C.brick);
        row.append("text").attr("x", x1 + xS(d.share) + 6).attr("y", cy).attr("font-size", 13).attr("fill", C.ink).attr("stroke", "#fff").attr("stroke-width", 6).attr("stroke-linejoin", "round").attr("paint-order", "stroke").text(d.share.toFixed(1) + "%");
      });
    }
    render();
    let t; window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(render, 120); });
  };
})();