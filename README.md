# CargoPulse

A single-screen logistics security workspace built with React, TypeScript and Vite. All runtime data and map assets are local; no backend or API key is required.

## Run on localhost

With Node 26 and npm installed, run from the repository root:

```sh
npm ci
npm start
```

Open **http://localhost:5173/**. Edits reload automatically. `npm run dev` is equivalent; press Ctrl+C in the server terminal to stop it.

## Work an exception

1. Open CP-0421. Select the missing RFID tag **RF-0421-037** or search its full ID. A missing read does not establish physical loss. Arrow keys move within the 100-package manifest; Enter opens the tag.
2. Use **Locate transport**. The map distinguishes the earlier exception location from the hub’s last reported position. No independent position is assigned to an unread package.
3. Switch between **Standard**, **Satellite** and **Hazards**. The map’s evidence labels and **Simulated telemetry → Data sources** distinguish historical context from current conditions. The layers are not a live monitoring service.
4. Use **Dispatch incident** to prepare a partner-scoped record. An export or draft is recorded in the timeline; it does not certify sending or receipt.

The timeline separates observation time from receipt time. Package status, transport and hub telemetry are seeded. A local operator handoff is a real user action and is stored in browser-local history where available. Handoffs are not synced between devices. Seeded identities are not an authorization service. No hardware integration, backend, simulation console or response-team tracking.

## License

The original CargoPulse application code is licensed under the [MIT License](LICENSE). Bundled map and terrain data, satellite imagery, flood observations, fonts and third-party dependencies retain their respective licenses and attribution requirements. See the [atlas notices](docs/atlas.md), [imagery and flood sources](docs/sources.md), and [Inter font license](docs/Inter-LICENSE.txt).

## Development

- `npm run build && npm run preview`: type-check, build the production assets and serve them at http://localhost:4173/.
- `npm test`: run the unit tests.
- `npm run qa`: exercise the running localhost app in Chromium. To test the production preview instead, run `APP_URL=http://localhost:4173/ npm run qa`. On macOS the harness prefers installed Google Chrome; elsewhere install Playwright Chromium or set `CHROME_PATH`.
- Optional file-only export: `npm run build:offline && npm run qa:offline`, then `python3 scripts/package.py` to package it. This is separate from the normal localhost workflow.

The local base map is a generalized regional OSM/terrain atlas, not a navigation service. OSM-derived database: Open Database License 1.0; see `docs/atlas.md`. See `docs/sources.md` for the remote-sensing evidence record. External source links are optional and require connectivity.
