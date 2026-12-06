// Each chart file registers itself: window.charts.<name> = (incidents, el) => { ... }
window.charts = window.charts || {};
loadEvents().then(incidents => {
  document.querySelectorAll("figure.chart").forEach(el => {
    const draw = window.charts[el.dataset.chart];
    if (draw) { el.innerHTML = ""; draw(incidents, el); }
  });
}).catch(err => {
  console.error(err);
  document.querySelectorAll("figure.chart .loading").forEach(el => el.textContent = "Could not load the data. Serve this folder with a local server.");
});