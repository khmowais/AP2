# AP2 Directory

A Pakistan-wide amateur radio directory and offline-first map for Android, iOS and web.
It ships the 2023 PARS operator list (101 source rows), city-level operator locations,
a bundled vector map of Pakistan, and publicly listed repeaters with an optional live
activity integration.

> **Data and permission.** PARS permission is recorded as granted in
> `src/data/compliance.json` (owner-attested); keep the written approval on file. The public Git
> repository deliberately excludes the real operator CSV, repeater source and generated dataset.
> A fresh clone uses a clearly-labelled synthetic fixture instead. `npm run release:check`
> validates the permission record before a public build. See [docs/RELEASE.md](docs/RELEASE.md).

## Features

- **Operator directory** — callsign-first lookup plus name, city, region and country search.
- **Interactive map** — bundled vector map of Pakistan with pan, pinch zoom, city clusters and
  repeater pins. No online map tiles are required, so the map itself works offline.
- **Local discovery** — use foreground location or pick a city you are travelling to, then find
  operators within 25/50/100/250 km.
- **Contact actions** — where an operator has consented to publish a number, copy it, open the
  dialler, or start a WhatsApp chat. Nothing is sent automatically.
- **Operating bands** — each operator can list the bands they work (HF through 23 cm), with a band
  filter in the directory.
- **Repeater directory** — frequency, input/offset, tone, mode, band, location, source and
  verification state. Listings are explicitly marked unverified.
- **Live repeater activity (optional)** — polls a configured PARS repeater control endpoint and
  shows active/idle/offline status. When no endpoint is configured the app says so and never
  invents activity.
- **Offline support** — bundled dataset + validated AsyncStorage cache; directory, callsign lookup
  and repeater data remain available without a connection.
- **Data updates** — a validated remote JSON endpoint can replace the bundled seed while retaining
  the last good offline copy.
- **Privacy by design** — city-level locations only; device location stays in memory and is never
  uploaded. No analytics or tracking SDKs.

## Quick start

Requirements: Node.js 20+ (tested with 22), npm, and the Expo tooling.

```bash
npm install
npx expo start          # Expo Go / development server
npx expo start --web    # browser preview
```

The app runs in Expo Go. Location, gesture handling, SVG map rendering and AsyncStorage are all
supported there. A development build is only needed if you add native modules later.

### Useful commands

```bash
npm run typecheck       # TypeScript, no emit
npm run lint            # Expo ESLint flat config
npm test                # Vitest unit/integration tests
npm run test:coverage   # coverage with thresholds
npm run data:init       # create a local dataset from the synthetic demo fixture
npm run data:build      # regenerate src/data/dataset.json from private data/source files
npm run map:build       # regenerate bundled map geometry (downloads geoBoundaries)
npm run release:check   # public-release permission gate
```

## Configuration

Copy `.env.example` to `.env.local` only if you need network integrations:

| Variable | Purpose |
| --- | --- |
| `EXPO_PUBLIC_DIRECTORY_DATA_URL` | Optional HTTPS endpoint serving an updated `schemaVersion: 1` dataset. |
| `EXPO_PUBLIC_REPEATER_ACTIVITY_URL` | Optional HTTPS endpoint returning live repeater activity. |

`EXPO_PUBLIC_*` values are embedded in the client bundle. Never put credentials or secrets there.
Leave both unset for a fully offline build.

Contracts:

- [docs/DATA-UPDATES.md](docs/DATA-UPDATES.md)
- [docs/LIVE-ACTIVITY.md](docs/LIVE-ACTIVITY.md)

## Data

The real directory is generated from private source files that are **not committed** (including
optional `data/source/operator-details.json` for phone numbers and bands):

- The 2023 PARS list has 101 source rows.
- Two rows each contain two operators, producing **103 callsign records** in the private build.
- 100 are Pakistan-based; three are overseas members.
- 102 records have approximate city-centre coordinates; one overseas record has no location.

The public repository contains only `src/data/dataset.demo.json`, a synthetic fixture with five
fictional operators and one fictional repeater. A fresh clone can run the app and tests with it,
but it must never be presented as a real directory.

Locations are city-level only and are **not** precise station positions. City coordinates were
geocoded with OpenStreetMap Nominatim. Real repeater listings are unverified and must be confirmed
with PARS or the keeper before operational use.

Full provenance, normalization decisions, the repository data policy, licences and takedown
guidance: [docs/DATA.md](docs/DATA.md).

## Architecture

```
src/app        Expo Router screens (tabs, operator detail, repeater detail)
src/components UI primitives, map renderer, directory and repeater cards
src/providers  Directory + live-activity state, caching and polling
src/services   Fetch, validation and AsyncStorage persistence
src/domain     Pure types, search, distance, clustering, formatting, activity helpers
src/data       Generated dataset, map geometry, compliance metadata
data/source    Raw CSV and curated source JSON used by the build scripts
scripts        Dataset/map/icon builders and the release gate
docs           Data, update, live-activity, architecture and release documentation
```

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Offline behaviour

- The bundled dataset is validated at startup and is always available.
- A downloaded dataset is cached only if it passes schema validation and is newer than the
  bundled/cached copy.
- A corrupt or older cache is ignored; the app falls back to the last good copy.
- Live activity is optional and requires a connection. The last known activity may be shown with
  a clear "stale" label; it is never presented as live.
- The map uses bundled geoBoundaries geometry, not online tiles.

## Testing and quality

- 96 Vitest tests cover the data contract, schema validation, search ranking, distance maths,
  clustering, formatting, activity states, band grouping, phone normalisation and map projection.
- Coverage thresholds are enforced at 90% statements/lines/functions and 85% branches.
- TypeScript strict mode and Expo ESLint pass.
- Network integrations are validated with Zod before entering app state or the cache.

## Privacy and security

- Only city-level operator locations from the source data are stored.
- Phone numbers are included only with operator consent; calling, messaging and copying happen only
  when the user taps the action.
- Foreground location permission is requested only when the user taps "Near me"/"Use my location".
- Coordinates are kept in memory for the session and are never persisted or transmitted.
- Remote payloads are untrusted and schema-validated.
- Source links open in the system browser.
- No analytics, advertising, or third-party tracking.

## Status and limitations

- The public repo ships synthetic demo data only; the real directory is built privately.
- Repeater data is sparse and unverified; it needs a PARS feed or keeper verification.
- Clicking "open source" opens third-party sites whose availability and content are outside the
  app's control.
- The live activity adapter is implemented against a documented HTTP contract; it must be pointed
  at an adapter for the existing repeater control system.

## Repository data policy

The following paths are intentionally ignored and must never be committed:

- `data/source/pakhams_data.csv`
- `data/source/repeaters.json`
- `src/data/dataset.json`

The committed `src/data/dataset.demo.json` is synthetic. See [docs/DATA.md](docs/DATA.md).

## Attribution

- Operator list: PARS 2023 list via the Kaggle mirror by Mohammad Owais (CC0 metadata), used
  with PARS permission for the private production build.
- City coordinates: © OpenStreetMap contributors, ODbL 1.0, via Nominatim.
- Repeater listings: OpenAPRS public listings, marked unverified.
- Map boundaries: geoBoundaries PAK ADM0/ADM1, ODbL 1.0. Simplified and not authoritative.
- Icons: generated for this project; no PARS trademark is used.

This is an independent community project, not an official PARS application.
