"""Create the browser's compact data asset from the merged CSV (standard library only)."""
import csv,json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
columns=['NtsbNo','EventDate','City','State','FAR','PurposeOfFlight','WeatherCondition','FatalInjuryCount','Latitude','Longitude']
with (root/'data/carol_2008_2025.csv').open(newline='') as f:
    rows=[[r[c] for c in columns] for r in csv.DictReader(f)]
(root/'data/preview-data.js').write_text('window.CAROL_DATA='+json.dumps({'columns':columns,'rows':rows},separators=(',',':'))+';\n')
print(f'Prepared {len(rows):,} incidents.')
