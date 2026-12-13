# Architecture

## Goals

1. Ship no operator or repeater data, and no credentials, inside the app binary.
2. Import the directory at runtime from one CSV, locally or remotely.
3. Keep the imported directory usable offline.
4. Store the remote token in platform-backed secure storage.
5. Validate every external input before it reaches app state or storage.
6. Keep the map usable without online tiles or API keys.
7. Make the PARS permission requirement visible at release time.

## Layers

```
app/                 Expo Router routes and screen composition
  (tabs)/            Map, Callsigns (operators + repeaters), Logbook, Settings
  operator/[callsign] detail
  repeater/[id]      detail
  log-entry          new/edit contact form
  configure          landing screen for configuration links

components/          Presentation
  map/               SVG map, projection and gestures
  directory/         Operator row, band chips, nearby explorer
  repeaters/         Repeater row, live status line
  logbook/           Contact row and editor form
  contact/           Copy / call / WhatsApp actions
  operators/         Band badges
  ui/                Buttons, cards, badges, chips, banners, headers

providers/           Application state
  directory-provider Directory, import, remote sync, configuration
  activity-provider  Optional live activity polling and cache
  contact-provider   Shared contact sheet
  logbook-provider   Device-local contact log
  map-focus-provider Pending location focus shared by Callsigns and the map
  update-provider    Manual GitHub release check and cached update state

services/            I/O boundaries
  csv.ts             RFC 4180 parser and writer
  csv-import.ts      Validation, mapping, upsert and import summary
  csv-export.ts      App-private CSV copy and Android SAF export
  local-import.ts    Document picker + file read
  remote-source.ts   Authorised CSV download
  logbook-storage.ts Defensive AsyncStorage persistence for the logbook
  remote-storage.ts  Non-secret remote config and sync metadata
  secure-credentials Token storage via expo-secure-store
  storage.ts         Dataset cache (AsyncStorage)

domain/              Pure, testable logic
  types.ts           Zod schemas and inferred types
  remote-config.ts   Configuration-link parsing, base64url, masking
  search.ts          Normalization and callsign-first ranking
  distance.ts        Haversine, formatting, radius filtering
  capabilities.ts    Band ordering, grouping and parsing
  clusters.ts        Screen-space marker clustering
  activity.ts        Activity lookups and relative timestamps
  phone.ts           Number normalisation, tel: and WhatsApp URIs
  format.ts          Frequency/tone/location formatting

data/                Compliance metadata, map geometry and contour data
test/fixtures/       Synthetic dataset used only by unit tests
```

Rules:

- Screens do not fetch or parse files directly.
- Providers own async state and expose narrow context values.
- `domain/` must not import React Native or Expo modules.
- Every external payload is validated before use.
- The app-start dataset is empty; nothing private is bundled.

## Import pipeline

```
DocumentPicker ─► File.text() ─┐
                               ├─► parseCsv ─► row mapping ─► Zod ─► upsert ─► AsyncStorage
fetch(endpoint) ─► response ───┘                                      │
  Authorization: Bearer <token>                                       └─► ImportSummary (UI)
```

`importCsvIntoDataset` is a pure function: it takes the CSV text, the current dataset, an origin and
a timestamp, and returns the merged dataset plus a summary. That makes the rules testable without
native modules.

Key behaviours:

- Operators are keyed by callsign; repeaters by `id` (generated when absent).
- Invalid rows are collected with physical line numbers; the rest still import.
- A file is rejected when the header is missing `record_type`/`callsign`, exceeds 5 MB or 20,000 rows,
  or contains no valid records.
- Excel-style spreadsheets are out of scope; CSV only.

## Remote source

The client only implements the consumer side:

1. The configuration link carries `{ endpoint, token, label }` as base64url JSON in the URL fragment,
   so the token never reaches the Worker or CDN logs.
2. `parseRemoteConfigLink` validates the endpoint (HTTPS, no embedded credentials) and the token.
3. The endpoint/label/date are stored in AsyncStorage; the token goes to `expo-secure-store`
   (Android Keystore).
4. **Update directory** fetches the endpoint with `Authorization: Bearer …`, validates the content
   type and size, then runs the same import pipeline.
5. Data is only fetched when the user presses **Update directory**. There is no periodic sync and
   no launch-time data request. Replacing the KV value publishes new data without a new link or
   APK; users are told when to update.
6. Clearing the configuration deletes both the token and the endpoint. Imported records remain.

Server side: a Cloudflare Worker and a private Workers KV namespace (see [CLOUDFLARE.md](CLOUDFLARE.md)).

## App updates

- Updates are checked only when the user presses **Check now** in Settings; launch is offline.
- Build numbers are parsed from the release asset name (`…-b<build>.apk`) and compared with
  `expo-application`'s `nativeBuildVersion`.
- Pre-releases (staging) and drafts are ignored.
- A newer release shows a card in Settings; the APK is downloaded through the system browser so
  Android can confirm the install.
- No background task, push service, or device identifier is used.

See [RELEASING.md](RELEASING.md).

## Map

- `scripts/build-map-geometry.py` downloads geoBoundaries ADM0/ADM1, simplifies the rings and writes
  `src/data/map/pakistan-geometry.ts`.
- `scripts/map/generate-terrain.py` builds the offline hillshade and contour assets from public
  Terrarium elevation tiles. See [TERRAIN.md](TERRAIN.md).
- `components/map/projection.ts` uses Web-Mercator latitude and fits Pakistan's bounding box; the
  terrain raster and contours use the same projection.
- Cities are grouped (`city | region | rounded coordinates`) and clustered in screen space.
- Two terrain layers share the projection: a regional overview and a higher-resolution Pakistan
  detail layer. The detail layer is mounted only when it can cover the viewport, so only one large
  bitmap is decoded at a time.
- Contour detail steps from 2000 m at the national view to 250 m at close zoom; path lists are
  memoized by interval so panning does not rebuild them. Contours and the raster live in the same
  transformed SVG group, which keeps them synchronized during pan and zoom.
- Marker sizes and labels stay screen-constant; geometry paths are memoized.
- City names come from a curated landmark list ordered by importance and are revealed in tiers as
  the map zooms. Collision checks keep labels clear of each other, operator clusters and the
  fixed map controls.
- Callsigns resolves a typed city/region or an active region filter into a map focus target. A
  provider holds the target until the map gains focus, so searching does not interrupt the
  results list; an explicit map button applies it immediately.
- Nothing is requested from a tile provider at runtime. The app does not check GitHub on launch.

## Security and privacy

- Remote CSV content, configuration payloads and cached data are all validated with Zod or explicit
  parsers.
- Tokens are never rendered in full, logged, or embedded in the bundle; the UI shows a mask.
- The endpoint must be HTTPS except for localhost development.
- No analytics, advertising or tracking SDKs.
- Operator phone numbers are optional and consent-based; contact actions only run on tap.
- Device location stays in memory and is never uploaded.
- Logbook entries are stored only in AsyncStorage on the device. There is no export, sync or
  network path for them.
- The last remote CSV is kept in app-private storage. Exporting it uses the Android folder picker,
  so the user chooses the destination and grants access explicitly.

## Error handling

- Import failures are converted to user-safe messages; row-level problems are listed with line
  numbers.
- 401/403 from the Worker produce a "request a new link" message instead of a generic failure.
- Corrupt saved state is ignored and the app starts empty rather than crashing.
- Live activity and remote import failures never remove already-imported records.

## Accessibility

- Controls expose roles, labels, hints and states.
- Map pins are supplementary: every record is reachable from accessible list screens.
- Status is never colour-only; badges and labels carry the meaning.
