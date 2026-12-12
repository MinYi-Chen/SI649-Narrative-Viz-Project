# SI 649 Narrative Visualization: When do aviation accidents turn deadly?

An article with five interactive D3 charts about U.S. aviation incidents investigated by the NTSB, 2008-2025.

## Files

- `index.html`: the article
- `js/common.js`: shared colors, names and data loading
- `js/chartA.js` to `js/chartE.js`: flight type, month, weather, same-weather comparison, map
- `css/styles.css`: page and chart styles
- `eda.ipynb`: data cleaning and exploratory analysis
- `data/raw/`: CAROL downloads; `data/clean/aviation_events.csv`: the file the charts read

## Run the website

Browsers block data loading from a `file://` page, so start a local server in this folder:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000. An internet connection is needed for D3, TopoJSON, the US map outline and the fonts.

## Run the notebook

```sh
python3 -m pip install -r requirements.txt
```

Open `eda.ipynb` and choose Run All. It rebuilds `data/clean/aviation_events.csv`.

## Sources

- National Transportation Safety Board, CAROL (aviation investigations, 2008-2025)
- US map outline: us-atlas (from U.S. Census Bureau boundaries)
- Libraries: D3, topojson-client
