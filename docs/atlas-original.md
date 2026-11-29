# Nysa offline atlas

The presentation is self-contained: `src/MapView.jsx` uses local geometry, a local shaded-relief image and inline SVG; `src/hazards.js` imports the dated GeoJSON at build time. No tiles, GIS server, geocoding, imagery service, accounts or map tokens are required. Shipments and their locations are fictional. This is not a navigational map.

## Basemap and terrain

- **© OpenStreetMap contributors**. Geofabrik Opolskie snapshot, 2024-01-01T21:21:15Z. Roads, railways, stations, label candidates, land use, larger buildings and hydrography are generalized from the regional shapefiles. The OSM-derived cartographic database in `nysa-atlas.json` is available under Open Database License 1.0: https://opendatacommons.org/licenses/odbl/1-0/. Source: https://download.geofabrik.de/europe/poland/opolskie-240101-free.shp.zip . Basemap vintage does not establish the condition of infrastructure on the flood observation date.
- **Mapzen Terrain Tiles**. Europe terrain data produced using Copernicus data and information funded by the European Union – EU-DEM layers; SRTM and GMTED2010 data courtesy of the U.S. Geological Survey. Two public Skadi elevation tiles underlie `nysa-relief.webp` and the contours. See https://registry.opendata.aws/terrain-tiles/ and https://github.com/tilezen/joerd/blob/master/docs/attribution.md . The local file is derived shaded relief, not satellite imagery. Minor contours are at 20 m, heavier contours at 100 m; both are simplified for regional display.
- The included `nysa-atlas-sources.json` records the exact source URLs, SHA-256 digests, coverage and geometry counts. Offline format: groups of SVG paths and label anchors; local equirectangular coordinates in units of approximately ten metres. Projection origin, scale and extents are in `nysa-atlas.json`. The OSM vector extract principally covers Opolskie; neighbouring territory is not exhaustively mapped.

## Copernicus observation

**Copernicus Emergency Management Service (© 2024 European Union), [EMSR756] Nysa (AOI03): Delineation, Monitoring 01, v1.** This is the regional AOI03, not a product for AOI16. Only public derived vector layers are distributed, not the original satellite imagery. Official activation: https://mapping.emergency.copernicus.eu/activations/EMSR756/ . Official ZIP: https://rapidmapping.emergency.copernicus.eu/backend/EMSR756/AOI03/DEL_MONIT01/EMSR756_AOI03_DEL_MONIT01_v1.zip . Archive SHA-256: `af94844c808f71636d11892ce9d876ffb6ebe118598e01a7ffe2165cd91c5bfc`.

- **Observed:** Sentinel-2, 2024-09-18 09:50 UTC. `EMSR756_AOI03_DEL_MONIT01_observedEventA_v1.json` contains all 607 original WGS84/CRS84 flood features, with unchanged coordinates and holes. The small accompanying `imageFootprintA` and `areaOfInterestA` files preserve coverage context; pre-event footprints are not post-event observations.
- **Published:** 19 September 2024. The product PDF `Maps/EMSR756_AOI03_DEL_MONIT01_191000_map_v1.pdf` gives a release date, no release clock time. Producer e-GEOS; releaser SERTIT. Separately, the official dashboard's product `1043`, `version.deliveryTime` is `2024-09-19T02:49:43.003893`, not the satellite acquisition or the PDF release clock time. Dashboard record: https://rapidmapping.emergency.copernicus.eu/backend/dashboard-api/public-activations/?code=EMSR756 .
- **Loaded:** local app load/import time, generated separately. An overlap with the polygons is evidence of overlap with that historical delineation only. It does not verify current conditions or a closure. No positive clearance is inferred outside a polygon or footprint.
- **Exercise point:** A verified interior point of original zero-based feature 604, near Nysa. The adapter tests ground it against the full polygon layer. Imported local polygons never inherit the bundled provider, date or verified classification; imports outside the local atlas have no simulated placement point.

## Reproduction and checks

From the project root:

```sh
uv run --python 3.12 --with pyshp==2.3.1 --with shapely --with numpy --with scipy --with pillow --with contourpy tools/build_map.py --cache /path/to/map-source-cache
python3 tools/restore-copernicus.py /path/to/EMSR756_AOI03_DEL_MONIT01_v1.zip
node --test tools/hazards.test.mjs
npm run build
node tools/verify-map.mjs
```

The basemap builder reads cached sources or downloads missing ones. The Copernicus restore tool verifies archive and member hashes and ZIP CRC; omit the path to fetch the canonical archive. Neither script runs inside the browser. For a system-installed Chrome, run `CHROME_CHANNEL=chrome node tools/verify-map.mjs`. This opens the production `dist/index.html` directly from disk with the browser offline and writes screenshots and the interaction report under `tools/map-qa/`.
