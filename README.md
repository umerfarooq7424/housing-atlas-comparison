# Housing Atlas v2

[Live application](https://umerfarooq7424.github.io/housing-atlas-comparison/)

Select two or more locations and set a reference state. The first chart shows each selected estimate minus that reference in the gap column. The matrix compares all indicators. Toggle 90% margins and switch between one home and 100 occupied homes. Export comparison writes both periods as a CSV for all chosen locations. Copy link preserves settings for users who already have site access. Explore map opens the separate map and rankings view.

## Map and rankings

Compare residents, children and students per occupied home across the US. Select a state or Puerto Rico, a housing profile, an indicator and a five-year period. The map uses six equal intervals across available estimates for that selection. The table ranks all 52 geographies. Use the profile panel to check precision and download the comparison with all indicators and standard errors.

## Run

Open index.html in a modern browser after extracting the whole project. For a local web server run `python -m http.server 8000` and open http://localhost:8000. All runtime assets are bundled.

## Files

- atlas.js drives the map, state profile, ranking and period comparison.
- common.js contains shared definitions, uncertainty calculations and CSV export.
- The root directory has one file per period, building category and tenure. The remaining three key digits identify bedrooms, year built and price tier. Each row contains the raw sample, weighted homes, 17 estimates and 17 standard errors in manifest order.
- METHODS.md defines the analytic universe and interpretation. The companion Multiplier Lab project contains the complete Python rebuild pipeline.
- map.js contains SVG paths derived from [US Atlas](https://cdn.jsdelivr.net/npm/us-atlas@3/states-albers-10m.json) via topojson-client and d3-geo, with Alaska and Hawaii insets. Puerto Rico appears separately. See map-LICENSE.txt and OFL.txt in the project root for map and Manrope font credits.

## Check

Run `node verify.mjs` with Node 20+. In the interface, select New Jersey, 5–49 units, renter, 2 BR, all years, all prices, public K–12 and 2020–24. Expect 0.398 per occupied home and 5,499 sampled homes.


## Hosting

GitHub Pages serves the root folder on the main branch.
