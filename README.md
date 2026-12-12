# AP2 Directory

A Pakistan-wide amateur radio directory and offline-first map for Android, iOS and web.

The app **ships with no operator or repeater data**. Directories are imported at runtime from a
single CSV file — either from phone storage or from a private remote source behind a Cloudflare
Worker. Imported records are stored on the device and remain available offline.

> **Data & privacy.** Phone numbers and locations are only published with consent. The repository
> contains no operator dataset, repeater records or production credentials. See
> [docs/DATA.md](docs/DATA.md) and [docs/CSV-IMPORT.md](docs/CSV-IMPORT.md).

## Features

- **Import from phone** — pick a CSV with the system file picker (no storage permission needed).
- **Remote import** — apply a private configuration link, then download the latest CSV over HTTPS
  with a bearer token. Updating the CSV in the private Cloudflare KV store is enough: users press **Download / update** when you
  tell them; the app never polls for data in the background.
- **Update checks** — at most once a day on launch, the app reads the latest GitHub Release and
  shows a dismissible "update available" card with the APK link.
- **Secure token storage** — the shared token is stored with `expo-secure-store` (Android Keystore /
  iOS Keychain), never in the bundle or AsyncStorage.
- **Operator directory** — callsign-first lookup plus name, city, region and band search.
- **Real offline terrain** — a bundled hillshaded elevation model with hypsometric tints and vector
  contour lines (250–2000 m by zoom), plus city clusters, repeater pins, labelled peak heights and an
  optional Maidenhead grid. No map tiles, API keys or network calls at runtime.
- **Local discovery** — use foreground location or pick a city, then find operators within
  25/50/100/250 km.
- **Contact actions** — copy a number, open the dialler, or start a WhatsApp chat where the operator
  consented to publish a number.
- **Operating bands** — HF through 23 cm, with a band filter in the directory.
- **Live repeater activity (optional)** — a read-only PARS control-system endpoint, with explicit
  "not configured"/stale states. No fabricated activity.

## Quick start

Requirements: Node.js 20+ (tested with 22), npm, and the Expo tooling.

```bash
npm install
npx expo start          # Expo Go / development server
npx expo start --web    # browser preview
```

The app starts empty. Open **Data** and either import a CSV or apply a configuration link. See
[docs/CSV-IMPORT.md](docs/CSV-IMPORT.md) for the file format.

### Useful commands

```bash
npm run typecheck       # TypeScript, no emit
npm run lint            # Expo ESLint flat config
npm test                # Vitest unit/integration tests
npm run test:coverage   # coverage with thresholds
npm run map:build       # regenerate bundled map geometry (downloads geoBoundaries)
npm run map:terrain     # regenerate terrain raster + contours (downloads AWS elevation tiles)
npm run release:check   # public-release permission gate
npm run verify          # typecheck + lint + tests
```

## Configuration

Only the optional live-activity endpoint is configured at build time. Copy `.env.example` to
`.env.local` if you use it.

| Variable | Purpose |
| --- | --- |
| `EXPO_PUBLIC_REPEATER_ACTIVITY_URL` | Optional HTTPS endpoint returning live repeater activity. |

`EXPO_PUBLIC_*` values are embedded in the client bundle. Never put credentials or secrets there.
The directory endpoint and token are configured at runtime and stored on the device.

## Data flow

```
CSV (phone storage)  ─┐
                      ├─► validation ─► on-device database (AsyncStorage) ─► UI + offline cache
CSV (Worker + KV) ────┘
```

- Upsert by callsign (operators) and ID (repeaters); records missing from a CSV are untouched.
- Invalid rows are skipped and reported with line numbers; duplicates keep the last row.
- Limits: 5 MB and 20,000 rows per file.

Full contract: [docs/CSV-IMPORT.md](docs/CSV-IMPORT.md).

## Architecture

```
src/app        Expo Router screens (map, callsigns, repeaters, data/settings, details, configure)
src/components UI primitives, map renderer, directory and repeater rows, contact actions
src/providers  Directory state + remote-source state, contact sheet
src/services   CSV parsing/import, file picking, remote fetch, storage, secure credentials
src/domain     Pure types, search, distance, clustering, bands, phone, remote-config parsing
src/data       Compliance metadata, map geometry and contour data (no operator data)
src/test       Synthetic fixture used only by tests
scripts        Map/terrain/icon builders and the release gate
assets/terrain Generated hillshade and contour assets
docs           CSV contract, live activity, architecture, privacy and release documentation
```

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). The Cloudflare Worker/KV setup and
token rotation are documented in [docs/CLOUDFLARE.md](docs/CLOUDFLARE.md).

## Offline behaviour

- Imported records are written to AsyncStorage and survive restarts.
- A downloaded CSV is validated before it replaces or extends the local directory.
- Corrupt saved data is ignored rather than crashing the app.
- Live activity is optional; it degrades to explicit unavailable/stale states.
- The map uses bundled terrain and geoBoundaries geometry; it never requests tiles.

## Testing and quality

- Vitest tests cover CSV parsing, import/merge rules, error handling, remote-link parsing,
  schema validation, search, distance, bands, phone normalisation, map projection and terrain data.
- Coverage thresholds: 90% statements/lines/functions, 85% branches.
- TypeScript strict mode and Expo ESLint pass.
- All network payloads are validated before they reach app state or storage.

## Android release

- Package: `org.ap2directory.app`; release builds are split per ABI (`arm64-v8a`, `armeabi-v7a`),
  with R8, resource shrinking and bundle compression. Each APK is roughly 15 MB and installs to
  about 35 MB; the in-app updater picks the APK matching the phone.
- No private data or credentials are bundled. Verify with `npm run release:check` and by inspecting
  the exported bundle.
- CSV import uses the Storage Access Framework, so the app does not request storage permissions.
- The generated manifest explicitly removes legacy `READ/WRITE_EXTERNAL_STORAGE` and
  `SYSTEM_ALERT_WINDOW`. Remaining permissions: location (nearby discovery), internet, vibrate.
- Keystore-backed token storage requires a development or release build; Expo Go is fine for QA.

Distribution is through GitHub Releases, built by GitHub Actions:

```bash
git push origin staging   # staging pre-release APK for device testing
git push origin main      # production release (latest) after testing
```

Workflows live in `.github/workflows/`. One-time keystore setup, branch flow and update behaviour:
[docs/RELEASING.md](docs/RELEASING.md).

Step-by-step release checklist, including device QA and permission evidence:
[docs/RELEASE.md](docs/RELEASE.md).

## Repository data policy

The repository must not contain operator names, phone numbers, callsigns tied to private records,
repeater records, addresses, or production secrets. The old private dataset is archived outside this
repository. `src/test/fixtures/dataset.json` is synthetic and used only by tests.

## Attribution

- Terrain: Mapzen / Tilezen Terrain Tiles via AWS Open Data (SRTM, GMTED2010, NED/3DEP, ETOPO1 and
  other public sources). Hillshade and contours are generated locally; see
  [docs/TERRAIN.md](docs/TERRAIN.md).
- Map boundaries: geoBoundaries PAK ADM0/ADM1, ODbL 1.0. Simplified and not authoritative.
- City gazetteer used by earlier builds: © OpenStreetMap contributors, ODbL 1.0.
- Icons: generated for this project; no PARS trademark is used.

This is an independent community project, not an official PARS application.
