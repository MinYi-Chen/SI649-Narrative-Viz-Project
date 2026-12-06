// Shared colors (from the color spec) and data loading. D3 only aggregates and draws.
window.COLORS = {
  ink:"#1F2A37", gray:"#5B6470", line:"#E5E7EB", panel:"#F5F6F8",
  dusk:"#EFF0F2",   // Oct–Jan band: neutral gray (purple is reserved for poor visibility)
  slate:"#5F7285", brick:"#B5412F", oxblood:"#7A261C",
  sky:"#3F8FC4", storm:"#6E4E8E", mist:"#B8BCC2"
};
window.MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
window.fmt = d3.format(",");

// Flight types, keyed by the value in the CSV (PurposeGroup). Names on screen come from that value.
window.TYPE_COLORS = {
  "Personal": "#B0437A",
  "Instructional": "#A8741F",
  "Aerial application": "#5F8C34",
  "Other work use": "#97AA3C",
  "Airline (Part 121/129)": "#1D2A63",
  "Business / Corporate": "#6176C6",
  "Commuter / air taxi (Part 135)": "#34489C",
  "Positioning / Ferry": "#2B7F6C",
  "Flight test": "#D99A26",
  "Public aircraft": "#14503A",
  "Air race / show": "#D2639F"
};
window.typeLabel = v => v.replace(/ \(.*\)$/, "");          // drop the "(Part ...)" note
window.UNCLASSIFIED = ["Multiple aircraft (mixed)", "Unknown"];   // shown together as one group
window.UNCLASSIFIED_LABEL = "Not classified";
// The CSV only has the codes VMC / IMC / Unknown; the longer names are written here once.
window.WEATHER = [
  ["VMC", "VMC (visual conditions)", COLORS.sky],
  ["IMC", "IMC (instrument conditions)", COLORS.storm],
  ["Unknown", "Weather unknown", COLORS.mist]
];

window.loadEvents = async function () {
  const rows = await d3.csv("data/clean/aviation_events.csv", d => ({
    id: d.NtsbNo,
    date: d.EventDate,
    year: +d.Year,
    month: +d.Month,
    eventType: d.EventType,
    city: d.City,
    state: d.State,
    lat: d.Latitude === "" ? null : +d.Latitude,
    lon: d.Longitude === "" ? null : +d.Longitude,
    deaths: +d.FatalInjuryCount,
    fatal: +d.IsFatal === 1,
    far: d.FARGroup,
    purpose: d.PurposeGroup,
    weather: d.Weather            // "VMC" | "IMC" | "Unknown"
  }));
  // Self-check against the numbers verified in the EDA notebook.
  const fatal = rows.filter(r => r.fatal).length;
  console.assert(rows.length === 24542, "expected 24,542 incidents, got", rows.length);
  console.assert(fatal === 4114, "expected 4,114 fatal incidents, got", fatal);
  const unlisted = rows.filter(r => !(r.purpose in TYPE_COLORS) && !UNCLASSIFIED.includes(r.purpose));
  console.assert(!unlisted.length, "flight type without a color:", unlisted.length && unlisted[0].purpose);
  console.log(`Loaded ${rows.length} incidents, ${fatal} fatal`);
  return rows;
};