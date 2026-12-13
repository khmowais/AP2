# AP2 Directory

A Pakistan-wide amateur radio directory and offline-first terrain map for Android phones.

The app **ships with no operator or repeater data**. Directories are imported at runtime from a
single CSV file — either from phone storage or from a remote data source. Imported records are stored on the device and remain available offline.

> **Data & privacy.** The repository
> contains no operator dataset or repeater records. See
> [docs/DATA.md](docs/DATA.md) and [docs/CSV-IMPORT.md](docs/CSV-IMPORT.md).

## Features

- **Import from phone:** pick a CSV with the system file picker (no storage permission needed).
- **Remote import:** apply a private configuration link, then download the latest CSV over HTTPS
  with a bearer token. Updating the CSV in the private Cloudflare KV store is enough: users press **Update directory** when you
  tell them; the app never polls for data in the background. The downloaded CSV is kept on the
  device, and **Settings → Save to phone** writes a dated copy to a folder you choose.
- **Manual update check** — Settings can read the latest GitHub Release on request. The app never
  contacts GitHub automatically at launch.
- **Secure token storage:** the shared token is stored with `expo-secure-store` (Android Keystore),
  never in the bundle or AsyncStorage.
- **All / Operators / Repeaters directory** — one Callsigns tab shows both record types together,
  with an inline type switch. Search matches callsigns, names, cities, regions, frequencies, notes,
  tones and bands.
- **Band filters in the search layer** — tap a band chip (2 m, 70 cm, HF, …) directly under the
  search field. Counts follow the active search, and bands with no matches disappear.
- **Location-aware map** — searching a city or region (or filtering by region) prepares the map
  focus. A map button jumps straight there; the next visit to the Map tab zooms to it automatically.
- **Local logbook** — record contacts with callsign, date, band, mode, frequency, RST and notes.
  Typing a frequency fills in the band automatically (144–148 MHz → 2 m, 430–440 MHz → 70 cm).
  Entries are stored only on the device and can be edited or deleted at any time.
- **Real offline terrain** — a bundled hillshaded elevation model with natural terrain colours and
  vector contour lines (250–2000 m by zoom). A detailed Pakistan layer is mounted only at close
  zoom, keeping one bitmap in memory. City clusters and repeater pins stay on top. No map tiles,
  API keys or network calls at runtime.
- **City-level map labels** — more than 70 named cities and towns appear as you zoom, so a
  bird's-eye view of each district keeps its bearings. Labels are collision-filtered, never
  overlapping operator clusters.
- **Live location** — tap **My location** on the map to show a blue position dot. The map follows
  you while the screen is active; pan the map to stop following. Location stays on the device.
- **Swipe navigation** — swipe from the left or right screen edge to move between Map, Callsigns,
  Logbook and Settings without taking over the map's normal pan gesture.
- **Local discovery** — use foreground location or pick a city, then find operators within
  25/50/100/250 km.
- **Contact actions** — copy a number, open the dialler, or start a WhatsApp chat where the operator
  consented to publish a number.
- **Operating bands** — HF through 23 cm, with inline band filtering for operators and repeaters.
- **Live repeater activity (optional)** — a read-only PARS control-system endpoint, with explicit
  "not configured"/stale states. No fabricated activity.

## Quick start

Requirements: Node.js 20+ (tested with 22), npm, and the Expo tooling.

```bash
npm install
npx expo start           # development server
```

The app starts empty. Open **Settings** and either import a CSV or set up the private source. See
[docs/CSV-IMPORT.md](docs/CSV-IMPORT.md) for the file format.

### Useful commands

```bash
npm run typecheck       # TypeScript, no emit
npm run lint            # Expo ESLint flat config
npm test                # Vitest unit/integration tests
npm run test:coverage   # coverage with thresholds
npm run map:build       # regenerate bundled map geometry (downloads geoBoundaries)
npm run map:terrain     # regenerate the overview terrain layer
# detailed layer:
python3 scripts/map/generate-terrain.py --bounds 58,80,21,40 --width 3200 \
  --contour-width 2400 --prefix pakistan-detail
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
src/app        Expo Router screens (map, callsigns + repeaters, logbook, settings, details, configure)
src/components UI primitives, map renderer, directory/repeater/log rows, contact actions
src/providers  Directory, contact, logbook, map-focus, connectivity and optional activity state
src/services   CSV parsing/import/export, file picking, remote fetch, storage, secure credentials
src/domain     Pure types, search, distance, clustering, bands, phone, release parsing
src/data       Compliance metadata, map geometry and contour data (no operator data)
src/test       Synthetic fixture used only by tests
scripts        Map/terrain/icon builders and the release gate
assets/terrain Overview + detail hillshade and contour assets
docs           CSV contract, live activity, architecture, privacy and release documentation
```

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). The Cloudflare Worker/KV setup and
token rotation are documented in [docs/CLOUDFLARE.md](docs/CLOUDFLARE.md).

## Offline behaviour

- Imported records are written to AsyncStorage and survive restarts.
- A downloaded CSV is validated before it replaces or extends the local directory.
- Corrupt saved data is ignored rather than crashing the app.
- Live activity is optional; when it is not configured no live-status banner or polling appears.
- The map uses bundled overview/detail terrain and geoBoundaries geometry; it never requests tiles.
- App updates are manual. With no network, the directory, map and contacts remain usable.

## Testing and quality

- Vitest tests cover CSV parsing, import/merge rules, error handling, remote-link parsing,
  schema validation, search, distance, bands, phone normalisation, map projection and terrain layers.
- Coverage thresholds: 90% statements/lines/functions, 85% branches.
- TypeScript strict mode and Expo ESLint pass.
- All network payloads are validated before they reach app state or storage.

## Android release

- Package: `org.ap2directory.app`; Android-only release builds are split per ABI (`arm64-v8a`,
  `armeabi-v7a`), with R8, resource shrinking and bundle compression. Each APK is roughly 15 MB and
  installs to about 37 MB; the in-app updater picks the APK matching the phone.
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
- Icons: generated for this project; no PARS trademark is used.

This is an independent community project, not an official PARS application.
