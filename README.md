# SI 649 Narrative Visualization: When do aviation accidents turn deadly?

An article with five interactive D3 charts about U.S. aviation incidents investigated by the NTSB, 2008-2025.

[View the deployed site](https://minyi-chen.github.io/SI649-Narrative-Viz-Project/)

## Files

```text
.
├── index.html                 # Article
├── css/
│   └── styles.css             # Page and chart styles
├── js/
│   ├── common.js              # Shared colors, labels and CSV loading
│   ├── main.js                # Initializes the five charts
│   ├── chartA.js              # Flight types: investigation share and fatal share
│   ├── chartB.js              # Monthly counts and fatal shares
│   ├── chartC.js              # Weather mix and fatal shares by weather
│   ├── chartD.js              # Seasonal comparisons within weather categories
│   └── chartE.js              # State map, seasonal differences and event details
├── data/
│   ├── raw/                   # Five original CAROL CSV downloads
│   └── clean/
│       └── aviation_events.csv # Cleaned event data used by the charts
├── eda.ipynb                  # Exploratory data analysis
├── requirements.txt           # Python dependencies for the notebook
├── README.md
└── .gitignore
```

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
