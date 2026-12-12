# Directory update contract

The app can refresh the operator and repeater directory from a static HTTPS JSON endpoint. The
bundled seed remains the fallback, so a missing, invalid, slow or older response never blocks the
app.

## Configuration

Set at build time:

```bash
EXPO_PUBLIC_DIRECTORY_DATA_URL=https://example.org/ap2/dataset.json
```

- `https://` is required except for local development on `localhost` / `127.0.0.1` (and the
  Android emulator host `10.0.2.2`).
- The URL is embedded in the client bundle. It must be public read-only data.
- No secrets, API keys, or personal data may be placed in `EXPO_PUBLIC_*` values.
- The app requests with `Accept: application/json`, a 12-second timeout, and no credentials.

## Behaviour

1. On startup, the bundled dataset is shown immediately.
2. A validated cached dataset is used if it is newer.
3. When online and the last check is older than six hours, the app fetches the endpoint.
4. The response is validated against `directoryDatasetSchema` (Zod).
5. The update is applied only when `generatedAt` is newer than the active dataset.
6. A valid newer dataset is written to AsyncStorage under `ap2.directory.cache.v1`.
7. Older, invalid, timed-out or failed responses are ignored; the current data stays intact.

Manual refresh is available in **About → Offline**.

## Response shape

The example below uses synthetic records. `schemaVersion` is currently `1`; unknown versions are
rejected.

```json
{
  "schemaVersion": 1,
  "version": "2026.06.1",
  "generatedAt": "2026-06-01T09:00:00.000Z",
  "title": "Pakistan amateur radio operator directory",
  "stats": {
    "sourceRows": 0,
    "operators": 2,
    "pakistanOperators": 2,
    "mappedOperators": 2,
    "cities": 2,
    "repeaters": 1
  },
  "sources": [
    {
      "name": "PARS operator list",
      "publisher": "Pakistan Amateur Radio Society",
      "url": "https://example.org/pars-source",
      "license": "Used with permission; see release evidence",
      "retrievedAt": "2026-06-01",
      "note": "Published with written PARS permission."
    }
  ],
  "operators": [
    {
      "id": "op-demo-1",
      "callsign": "AP2TEST/XY4TEST",
      "name": "Demo Operator One",
      "city": "Islamabad",
      "region": "Islamabad Capital Territory",
      "country": "Pakistan",
      "countryCode": "PK",
      "location": { "latitude": 33.6938, "longitude": 73.0652 },
      "locationPrecision": "city",
      "notes": "Synthetic example, not a real operator."
    }
  ],
  "repeaters": [
    {
      "id": "demo-repeater-islamabad-2m",
      "callsign": "AP2TEST",
      "outputFrequencyMHz": 145.725,
      "inputFrequencyMHz": 145.125,
      "offsetMHz": -0.6,
      "tone": { "type": "ctcss", "value": "88.5 Hz" },
      "mode": "FM",
      "band": "2m",
      "city": "Islamabad",
      "region": "Islamabad Capital Territory",
      "country": "Pakistan",
      "countryCode": "PK",
      "location": { "latitude": 33.6938, "longitude": 73.0652 },
      "locationPrecision": "approximate",
      "status": "reported-operational",
      "verificationStatus": "unverified",
      "source": {
        "name": "Synthetic repeater fixture",
        "publisher": "AP2 Directory project",
        "url": "https://example.org/ap2/demo-repeaters",
        "license": "Synthetic demo data",
        "retrievedAt": "2026-06-01"
      },
      "lastCheckedAt": "2026-06-01",
      "notes": "Synthetic example, not a real repeater."
    }
  ]
}
```

## Field rules

### Dataset

| Field | Rule |
| --- | --- |
| `schemaVersion` | Must be the integer `1` |
| `version` | 1–64 characters, human-readable version |
| `generatedAt` | ISO date/time; must advance when data changes |
| `title` | 1–200 characters |
| `stats` | Optional; used only for display/diagnostics |
| `sources` | 0–50 entries; include attribution and retrieval date |
| `operators` | 1–10,000 entries |
| `repeaters` | 0–5,000 entries |

### Operator

| Field | Rule |
| --- | --- |
| `id` | Stable unique string (1–64 chars) |
| `callsign` | Uppercase `A–Z`, `0–9`, `/`; 3–32 chars |
| `name` | 1–120 chars |
| `city` | 1–120 chars |
| `region` | 1–120 chars or `null` |
| `country`, `countryCode` | Country name + ISO alpha-2 |
| `location` | `{latitude, longitude}` or `null` |
| `locationPrecision` | `city`, `approximate`, `exact` or `none` |
| `phone` | Optional; digits with `+`, spaces, `-`, `(`, `)`; 7–24 chars |
| `capabilities` | Optional array of bands: `HF`, `160m`…`10m`, `6m`, `2m`, `70cm`, `23cm`, `13cm` |
| `sourceRow`, `sourceCity`, `notes` | Optional traceability fields |

Do not send precise home addresses or coordinates unless PARS and the operator have approved that
publication. City-level is the intended default. Only include a `phone` value when the operator has
consented to being contacted on it.

### Repeater

| Field | Rule |
| --- | --- |
| `id` | Stable unique string; live activity references this value |
| `callsign` | 1–32 chars |
| `outputFrequencyMHz` | Positive, ≤ 30,000 |
| `inputFrequencyMHz`, `offsetMHz` | Optional numeric |
| `tone` | `{type: "ctcss" \| "color-code", value}` or `null` |
| `mode` | `FM`, `DMR`, `C4FM`, `D-STAR`, `NXDN`, `P25`, `M17` |
| `band` | `6m`, `2m`, `70cm`, `23cm`, `13cm` |
| `location` | Required coordinate |
| `locationPrecision` | `city`, `approximate`, `exact` |
| `status` | `reported-operational`, `unknown`, `reported-offline` |
| `verificationStatus` | `unverified`, `maintainer-verified`, `pars-verified` |
| `source` | Name + HTTP(S) URL + optional licence/retrieval date |
| `lastCheckedAt` | ISO date |
| `notes` | Optional, ≤ 500 chars |

Keep IDs stable across releases:

- Changing an operator's ID breaks deep links/bookmarks.
- Changing a repeater's ID breaks live activity matching and deep links.

## Hosting guidance

- Serve static JSON with `Content-Type: application/json`.
- Use `Cache-Control: public, max-age=300` or an ETag; the app checks at most every six hours.
- Enable CORS for the web build (`Access-Control-Allow-Origin`) if the app is hosted on a different
  origin. Mobile requests are not subject to CORS.
- Keep the previous dataset available for rollback.
- Publish only after `npm run release:check` passes.
- Do not put mutable operational secrets behind this URL.

## Local testing

```bash
mkdir -p /tmp/ap2-data
# place a valid dataset.json there
npx serve /tmp/ap2-data -l 8000
EXPO_PUBLIC_DIRECTORY_DATA_URL=http://localhost:8000/dataset.json npx expo start --clear
```

Then open **About → Offline → Check for data updates**. An invalid payload should show an update
error while the existing directory remains usable.
