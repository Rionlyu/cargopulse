# CargoPulse

Built for the [12th CASSINI Hackathon: EU Space for Peace and Resilience](https://www.cassini.eu/hackathons/poland) in Warsaw, Poland, 27–29 November 2026.

When a truck's RFID hub stops reading a package, the operator needs two things: the tag ID and the last reported position of the **truck**. CargoPulse shows both, alongside dated satellite imagery and flood maps. The RFID reads and Kinéis reports are simulated; the maps use archived observations.

![CargoPulse workspace showing shipment CP-0421, the earlier RFID exception, the later truck position and the 100-package inventory.](docs/readme/workspace.png)

## Run on localhost

CargoPulse runs locally with React, TypeScript and Vite. No backend or API keys are required. With Node 26 and npm installed, run from the repository root:

```sh
npm ci
npm start
```

Open **http://localhost:5173/**. Edits reload automatically. `npm run dev` is equivalent; press Ctrl+C in the server terminal to stop it.

## What the hub reported

Across six simulated shipments, three tags need attention. CP-0421 is the only shipment with a tag marked **missing**: its reader missed `RF-0421-037` on two consecutive scans. That is a reason to investigate, not proof the package was stolen.

![RFID exceptions by shipment: CP-0421 has one missing and one unverified tag, CP-0412 has one unverified tag, and the other four shipments have none.](docs/readme/fleet-exceptions.svg)

For CP-0421, the incomplete scan happened at **09:29 UTC**. The hub recorded a later truck position at **09:42**; the operator received that fix at **09:46**. The map keeps the earlier scan location separate from the later truck position.

![Time-scaled timeline: all 100 tags read at 09:17, incomplete scan at 09:29, transport fix at 09:42, and report received at 09:46 UTC.](docs/readme/report-timeline.svg)

## Compare the evidence

| Sentinel-2 imagery · 15 Nov 2026 | Copernicus flood extent · 18 Sep 2024 |
| --- | --- |
| [![Satellite view of the route near Nysa with the scene acquisition date visible.](docs/readme/satellite.png)](docs/readme/satellite.png) | [![Historical flood polygons around Nysa with the observation date visible.](docs/readme/flood.png)](docs/readme/flood.png) |

These layers show the same area on **different dates**. The 2026 image is not a photograph of the 2024 flood, and neither layer confirms current road conditions. [Data sources and credits](docs/sources.md).

## Work an exception

1. Open CP-0421. Select the missing RFID tag **RF-0421-037** or search its full ID. A missing read does not establish physical loss. Arrow keys move within the 100-package manifest; Enter opens the tag.
2. Use **Locate transport**. The map distinguishes the earlier exception location from the hub’s last reported position. No independent position is assigned to an unread package.
3. Switch between **Standard**, **Satellite** and **Hazards**. The map’s evidence labels and **Simulated telemetry → Data sources** distinguish historical context from current conditions. The layers are not a live monitoring service.
4. Use **Dispatch incident** to prepare a partner-scoped record. An export or draft is recorded in the timeline; it does not certify sending or receipt.

<details>
<summary>Screenshot: prepare a partner handoff</summary>

![Dispatch dialog listing the two affected RFID tags, recipient choices, evidence packet and unsent email draft.](docs/readme/dispatch.png)

</details>

The timeline separates observation time from receipt time. Package status, transport and hub telemetry are seeded. A local operator handoff is a real user action and is stored in browser-local history where available. Handoffs are not synced between devices. Seeded identities are not an authorization service. No hardware integration, backend, simulation console or response-team tracking.

## License

The original CargoPulse application code is licensed under the [MIT License](LICENSE). Bundled map and terrain data, satellite imagery, flood observations, fonts and third-party dependencies retain their respective licenses and attribution requirements. See the [atlas notices](docs/atlas.md), [imagery and flood sources](docs/sources.md), and [Inter font license](docs/Inter-LICENSE.txt).

## Development

- `npm run build && npm run preview`: type-check, build the production assets and serve them at http://localhost:4173/.
- `npm test`: run the unit tests.
- `npm run qa`: exercise the running localhost app in Chromium. To test the production preview instead, run `APP_URL=http://localhost:4173/ npm run qa`. On macOS the harness prefers installed Google Chrome; elsewhere install Playwright Chromium or set `CHROME_PATH`.
- Optional file-only export: `npm run build:offline && npm run qa:offline`, then `python3 scripts/package.py` to package it. This is separate from the normal localhost workflow.

The local base map is a generalized regional OSM/terrain atlas, not a navigation service. OSM-derived database: Open Database License 1.0; see `docs/atlas.md`. See `docs/sources.md` for the remote-sensing evidence record. External source links are optional and require connectivity.
