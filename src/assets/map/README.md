# Nysa regional atlas

`nysa-atlas.json`, `nysa-relief.webp`, and `nysa-atlas-sources.json` are copied from the local Aegis Relay dataset. The JSON source manifest records the original downloads, checksums, projection, coverage and layer counts. The OpenStreetMap/Geofabrik snapshot is from 1 January 2024 and is distributed under ODbL 1.0 (© OpenStreetMap contributors). The regional road extract principally covers Opolskie, not all neighbouring territory. This generalized atlas is not for navigation.

`nysa-relief-light.webp` is a tonal adaptation of the Mapzen Terrain Tiles / Copernicus EU-DEM / USGS relief for this light basemap, not satellite imagery. No geographic resampling: each 8-bit channel is remapped to `clamp(round(243 + 3.6 × (channel − 30)), 166, 255)` and encoded with cwebp at quality 87. The contour interval is 20 m, with index contours at 100 m. Dated satellite imagery and observed flood geometry are supplied separately by the evidence module.
