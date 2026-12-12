# Architecture

## Goals

1. Work without a network for the operator directory, callsign lookup and repeater data.
2. Keep the map usable without online tiles or API keys.
3. Treat all remote data as untrusted.
4. Make optional integrations explicit: no fabricated repeater activity.
5. Keep operator locations at city level and device location on-device.
6. Make the PARS permission requirement impossible to overlook at release time.

## Layers

```
app/                 Expo Router routes and screen composition
  (tabs)/            Map, Directory, Repeaters, About
  operator/[callsign] detail
  repeater/[id]      detail

components/          Presentation
  map/               SVG map, projection and gestures
  directory/         Operator row, nearby explorer
  repeaters/         Repeater card, live activity banner
  ui/                Buttons, cards, badges, chips, banners, headers

providers/           Application state
  directory-provider Directory data, cache hydration, optional sync
  activity-provider  Optional live activity polling and cache
  contact-provider   Shared contact sheet (copy, call, WhatsApp)

services/            I/O boundaries
  directory-service  Bundled loading, remote fetch, validation
  activity-service   Live activity fetch and validation
  storage.ts         AsyncStorage read/write with defensive parsing

domain/              Pure, testable logic
  types.ts           Zod schemas and inferred types
  search.ts          Normalization and callsign-first ranking
  distance.ts        Haversine, formatting, radius filtering
  clusters.ts        Screen-space marker clustering
  activity.ts        Activity lookups and relative timestamps
  capabilities.ts    Band grouping, ordering and summaries
  phone.ts           Phone normalisation, tel: and WhatsApp URIs
  format.ts          Frequency/tone/location formatting

data/                Generated and curated data
  dataset.json       Operators + repeaters + sources
  map/*.ts           Simplified geoBoundaries geometry
  compliance.json    PARS permission and release state
```

Rules:

- Screens do not fetch directly.
- Providers own async state and expose narrow context values.
- `domain/` must not import React Native or Expo modules.
- Remote payloads are validated with Zod in `services/` before use.
- Cache reads validate again; corrupt cache never blocks the bundled seed.

## Data flow

```
data/source/*.csv/json
        │  scripts/build-dataset.mjs
        ▼
src/data/dataset.json ──bundled──► DirectoryProvider
        │                              │
        │                              ├─► Map clusters + pins
        │                              ├─► Directory search/nearby
        │                              └─► Repeater list/detail
        │
EXPO_PUBLIC_DIRECTORY_DATA_URL
        │  fetch + Zod validation
        ▼
AsyncStorage cache (last good, newer dataset only)
```

`DirectoryProvider` starts with the bundled dataset synchronously. It then hydrates a cached
dataset if it is newer, and optionally checks the remote endpoint when online. The automatic
check is throttled to once every six hours; failures keep the current data and surface a
non-destructive message in About.

`ActivityProvider` hydrates the last cached activity, then polls the configured endpoint every
20 seconds while the app is active and online. Activity older than 90 seconds is labelled stale.
No endpoint means a visible "not configured" state.

## Map

The map is intentionally not a tile map:

- `scripts/build-map-geometry.py` downloads geoBoundaries PAK ADM0/ADM1, simplifies the rings and
  writes `src/data/map/pakistan-geometry.ts`.
- `components/map/projection.ts` uses Web-Mercator latitude and fits Pakistan's bounding box into
  the viewport, preserving aspect ratio.
- `radio-map.tsx` renders province fills and the country outline with `react-native-svg`.
- Operator cities are grouped (`city | region | rounded coordinates`) and clustered in screen
  space so Islamabad/Rawalpindi do not become an unreadable pile at country zoom.
- Repeater pins at identical coordinates are spread slightly; live-active repeaters get a green dot.
- Pan/pinch/zoom updates a viewport state; geometry path strings are memoized, so gestures do not
  recompute thousands of points.
- Marker sizes and labels stay screen-constant by rendering them outside the transformed geometry
  group.
- Everything is bundled; there are no tile requests, API keys, or map-provider tracking.

Boundaries are approximate and explicitly labelled as not authoritative.

## Search and discovery

- `normalizeSearchText` uppercases, collapses whitespace and strips diacritics.
- Ranking is callsign-first: exact callsign, callsign prefix, callsign substring, name, city,
  region, country. Multi-token queries must match every token.
- Slash-separated calls (for example `AP2TEST/XY4TEST`) match either component exactly.
- Nearby discovery uses the Haversine distance from a stored city centre or the current foreground
  location. Results are sorted nearest-first with callsign tie-breaking.
- No geocoding service is called at runtime; the city gazetteer is part of the build.

## Offline and update strategy

- Bundled data is the baseline and cannot be lost.
- A downloaded update replaces the in-memory and cached dataset only when its `generatedAt` is
  newer and it passes validation.
- Writes are atomic from the app's perspective (single AsyncStorage key write).
- Cache schema changes require a new storage key version (`ap2.directory.cache.vN`).
- The map geometry is compiled into the bundle, so it is inherently offline.
- Live activity is the only network-dependent feature; it degrades to explicit unavailable/stale
  states.

## Security and privacy

- All remote payloads are untrusted: bounded array sizes, strict enums, numeric ranges and HTTP(S)
  source URLs are enforced by Zod.
- No credentials are stored in the app or in `EXPO_PUBLIC_*` values.
- Location is foreground-only, requested on user action, kept in memory and never uploaded.
- Operator data is city-level only; precise addresses are never requested or stored.
- External source links open in the system browser rather than an embedded webview.
- The app contains no analytics, advertising, or tracking SDKs.

## Error handling

- Fetch failures are converted to user-safe messages; internal details stay in development logs.
- Aborts are translated to timeouts, not crashes.
- Corrupt cache entries are logged and ignored.
- Missing screens (deleted callsign after an update) show a recoverable empty state with a path back.
- Invalid remote live activity is rejected rather than partially displayed.

## Accessibility

- Interactive controls use `accessibilityRole`, labels, hints and states.
- Map pins are supplementary; every operator and repeater is also reachable through accessible list
  screens with larger tap targets and text.
- Colour is not the only status signal: badges include text labels, and the live dot is paired with
  "Live"/"Active now" text.
- Dynamic type is respected because text sizes use system scaling rather than fixed heights.
