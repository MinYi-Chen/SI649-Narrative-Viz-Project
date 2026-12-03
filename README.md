# SI 649 Narrative Visualization Project

Data: NTSB CAROL aviation investigations (2008-2025)

1. Raw CSV files are in `data/raw/`.
2. Open `final.ipynb` and click Run All.

# Local D3 preview

Open `index.html` in your browser. D3 loads from https://d3js.org/d3.v7.min.js and requires an internet connection. The compact data asset is included locally; no package installation or HTTP server is required.

Charts follow the references in `reference/`, ordered **A, C, B, D**. Click a month in C, B, or D to link the selection. Use the purpose chips to filter B and the map, and the checkbox to show only fatal incidents on the map. Hover chart marks and map points for details. Chart marks also support keyboard focus and Enter/Space selection.

The original CSV is unchanged. To rebuild the browser data after updating it:

```sh
python3 scripts/prepare_preview.py
```

The generated `data/preview-data.js` retains only the columns needed for the visualizations. Counts and percentages are calculated in `app.js`; they are not copied from the reference screenshots. Semicolon-separated categorical fields use their first value, consistent with the existing notebook's weather-cleaning approach. Unknown weather is retained in monthly totals. A fatal incident has `FatalInjuryCount > 0`.

The weather calculation is descriptive: `(winter IMC share − other-month IMC share) × (pooled IMC fatal share − pooled VMC fatal share)`. It does not establish a causal effect. The map uses D3's Albers USA projection with Alaska and Hawaii insets and reports records that cannot be drawn.

D3 v7 loads directly from its hosted library URL in `index.html`; the `vendor/` folder is not required to run the website.

## Setup requirements

For optional Python notebook dependencies, run `python3 -m pip install -r requirements.txt`. The website itself requires no package installation.
