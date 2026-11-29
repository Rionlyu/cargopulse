# Nysa evidence layers

These are **two different historical observations**. The 2026 true-colour image is a geographic reference, not imagery of the 2024 flood. Neither layer establishes current water levels, road access, or shipment conditions.

## Sentinel-2B colour image — 15 November 2026 UTC

Both tiles belong to datatake `GS2B_20261115T100209_050627_N05.13`. `scene.source` returns the two original Earth Search STAC records. `scene.acquired` is the earlier contributing tile's acquisition timestamp, not the processing or download time.[1][2]

| Earth Search Sentinel-2 L2A item | Tile acquisition (UTC) | Georeferenced `visual` asset |
| --- | --- | --- |
| `S2B_33UXS_20261115_0_L2A` | `2026-11-15T10:06:33.196Z` | [North TCI.tif](https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/33/U/XS/2026/11/S2B_33UXS_20261115_0_L2A/TCI.tif) |
| `S2B_33UXR_20261115_0_L2A` | `2026-11-15T10:06:47.534Z` | [South TCI.tif](https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/33/U/XR/2026/11/S2B_33UXR_20261115_0_L2A/TCI.tif) |

**Selection.** The dated regional listing through `2026-11-29T11:46:48Z` yielded 31 intersecting granules from seven passes. We sampled their `scl` assets (nearest neighbour on a 530 × 451 local grid). The November 15 pass was the newest with mostly unobscured ground across both towns and the region. Later November 19, 20, 22, 25 and 27 passes had at most 8% regional vegetation/bare-land/water samples (SCL 4/5/6). For the two delivered tiles, these classes account for 91.4% of the region, 99.9% of the Nysa window `[17.30,50.45,17.37,50.49]` and 99.3% of the Otmuchów window `[17.14,50.45,17.20,50.48]`. This is a local usability check, not a claim of cloud-free coverage or a continuously updated feed.[1][2][3]

**Registration.** `src/assets/observations/nysa-s2b-2026-11-15.webp` is a north-up, 2923 × 2491 pixel WebP. Its **outer pixel edges** are `[west, south, east, north] = [16.89, 50.20, 17.92, 50.76]` in WGS84 longitude/latitude. Rasterio warped the 20 m overviews of both 10 m RGB COGs from EPSG:32633 onto this EPSG:4326 grid with bilinear resampling. The northern tile supplies valid pixels in the overlap. No relief, synthetic fill, cross-date imagery, or colour adjustment was added. Clouds remain visible, especially in the southwest; 36 no-data output pixels are transparent. Encoded at WebP quality 86. Attribution: **Contains modified Copernicus Sentinel data 2026**; COG distribution via Element 84 / AWS.[1][2][6]

The `.webp.aux.xml` is a GDAL georeferencing sidecar for the local file, not a browser dependency. Place the image at the projected *northwest* corner with SVG width `(east−west) × 7095` and height `(north−south) × 11120` (`preserveAspectRatio="none"`). Reopening the WebP with its sidecar verified the CRS and bounds. Native UTM RGB patch checks at six independent points (both towns, both named reservoirs, north and south) differed by less than 4 levels per mean colour channel from the final image. Both reservoir label positions fell in native SCL class 6 (water).

## Copernicus Emergency Management Service — 18 September 2024 UTC

**EMSR756, AOI03 Nysa, Delineation Monitoring 01, v1.** Product 1043 records Sentinel-2 acquisition at `2024-09-18T09:50:00Z`; the product was delivered on September 19. The vector records the **observed flooded area**, not modelled risk, maximum flood extent, the larger AOI polygon, or an image footprint. An area outside the path is not necessarily known to have been dry. Credit: Copernicus Emergency Management Service (© 2024 European Union).[4][5]

The input was `../aegis-relay/data/EMSR756_AOI03_DEL_MONIT01_observedEventA_v1.json`. Its bytes matched the same member of the official ZIP, which also passed CRC validation. All **607** CRS84 Polygon features have `notation = Flooded area` and `dmg_src_id = 3`. The layer extends beyond the atlas: original geographic extent `[16.638397, 50.296113, 17.963620, 50.649894]`. Features outside the displayed bounds are retained; the SVG viewport can clip them.[4]

`emsr756-aoi03-monit01.path.txt` stores one polygon per line, with holes wound opposite their exteriors. Geometry was projected directly into atlas units: `x = (lon−16.89) × 7095`, `y = (50.76−lat) × 11120`. GEOS `make_valid` resolved 22 source polygons with self-touching rings without changing their area. Then topology-preserving simplification (0.7 map units, about 7 m) and coordinate rounding (0.1 units; 0.01 for two polygons to preserve validity) produced 607 valid polygons with 968 rings. The net area change is −0.019%; the sum of the per-feature symmetric differences is 2.81% of source area. Use the original member, not the generalized display path, for boundary analysis.[4]

### Offline checks

`node --test tests/evidence.test.mjs` verifies the bundle import, image integrity/dimensions/bounds and acquisition identity, and the flood path against original wet-point and hole controls using the SVG winding rule. SHA-256:

| File | Digest |
| --- | --- |
| Official CEMS ZIP | `af94844c808f71636d11892ce9d876ffb6ebe118598e01a7ffe2165cd91c5bfc` |
| Original `observedEventA` GeoJSON | `dbb457290f52bdce7b2644ce55c464527875563d531401fde9156143157fbb9d` |
| Bundled SVG path text | `5204eb5f81bbf078a0b74ce4490162ff32cbdc37dfdcbba732e609fface15b39` |
| Bundled WebP | `97d6408d7fbfb13dbb9432c4f84bb7818da89146c60b8214020c1f89ce79c0b1` |

## Sources

[1] https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_33UXS_20261115_0_L2A
[2] https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_33UXR_20261115_0_L2A
[3] https://earth-search.aws.element84.com/v1/search?collections=sentinel-2-l2a&bbox=16.89,50.2,17.92,50.76&datetime=2026-11-14T00%3A00%3A00Z%2F2026-11-29T11%3A46%3A48Z&sortby=-properties.datetime&limit=100
[4] https://rapidmapping.emergency.copernicus.eu/backend/EMSR756/AOI03/DEL_MONIT01/EMSR756_AOI03_DEL_MONIT01_v1.zip
[5] https://rapidmapping.emergency.copernicus.eu/backend/dashboard-api/public-activations/?code=EMSR756
[6] https://registry.opendata.aws/sentinel-2-l2a-cogs
