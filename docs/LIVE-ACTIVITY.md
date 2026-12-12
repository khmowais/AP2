# Live repeater activity integration

The app supports an optional read-only HTTP endpoint that reports whether repeaters are currently
active. It never generates simulated activity. If no endpoint is configured, or the endpoint is
unavailable, the UI explicitly says so and continues to show the static repeater directory.

## Why an adapter

The existing PARS repeater control system may use a protocol, database, or authentication model that
is not suitable for direct use by a public mobile app. Put a small server-side adapter in front of
it that:

1. reads the control system using its native protocol;
2. maps its internal repeater identifiers to the directory's stable `repeater.id` values;
3. exposes only the minimum status fields over a public read-only endpoint;
4. never exposes control credentials, raw audio, operator personal data, or write operations.

Do not embed control-system credentials in the app. `EXPO_PUBLIC_*` values are visible in the client
bundle.

## Configuration

```bash
EXPO_PUBLIC_REPEATER_ACTIVITY_URL=https://example.org/ap2/activity
```

- Must be HTTPS except for localhost development.
- Must allow `GET` and return `application/json`.
- Enable CORS if the web build is hosted on another origin.
- The app sends `Accept: application/json` with a 12-second timeout.
- No authentication header is added. If the adapter needs protection, use a server-side proxy that
  exposes a safe public read-only view, rate-limited at the proxy.

## Behaviour

- Polled every 20 seconds while the app is active and online.
- Stopped when the app is backgrounded or offline.
- Data older than 90 seconds is labelled "Showing last known activity".
- Successful responses are cached locally; cached data is clearly marked stale when shown offline.
- The last successful activity is retained when a refresh fails.
- The About screen shows whether an endpoint is configured and whether the last poll succeeded.

## Response contract

```json
{
  "generatedAt": "2026-12-12T12:00:00.000Z",
  "source": "PARS repeater control adapter",
  "repeaters": [
    {
      "repeaterId": "demo-repeater-islamabad-2m",
      "status": "active",
      "lastHeardAt": "2026-12-12T11:59:42.000Z",
      "talkgroup": "Pakistan 1",
      "signalDbm": -92,
      "note": "Carrier detected"
    },
    {
      "repeaterId": "demo-repeater-2m",
      "status": "idle"
    }
  ]
}
```

### Rules

| Field | Rule |
| --- | --- |
| `generatedAt` | Required ISO date/time for the snapshot |
| `source` | Optional 1–120 char label shown in the UI |
| `repeaters` | Array, max 5,000 entries |
| `repeaterId` | Must match a `repeater.id` in the active directory dataset |
| `status` | `active`, `idle`, `offline`, `unknown` |
| `lastHeardAt` | Optional ISO date/time |
| `talkgroup` | Optional ≤ 60 chars, displayed as plain text |
| `signalDbm` | Optional number between −160 and 0 |
| `note` | Optional ≤ 200 chars, displayed as plain text |

Unknown repeaters in the response are ignored by the UI. A repeater missing from the response is
shown as "no recent activity reported", not as offline, because the control system may omit idle
repeaters.

### Mapping guidance

| Control-system state | Contract value |
| --- | --- |
| Carrier / valid transmission in progress | `active` |
| Powered, no current activity | `idle` |
| Known to be down or unreachable | `offline` |
| No telemetry or ambiguous state | `unknown` |

Do not infer activity from stale logs. Do not report `active` for a heartbeat or polling request.

## Security and privacy

- Never return audio, DTMF logs, user identities, IP addresses, or control credentials.
- Treat `note` and `talkgroup` as untrusted text. The app renders them as plain text, not HTML.
- Bound string lengths and numeric ranges server-side as well; the app validates again.
- Use rate limiting at the adapter to absorb retries from many clients.
- If the endpoint is abused, rotate the public URL and publish an app update. A static secret in the
  app is not a control.

## Local testing

```bash
cat > /tmp/activity.json <<'JSON'
{
  "generatedAt": "2026-12-12T12:00:00.000Z",
  "source": "Local test adapter",
  "repeaters": [
    { "repeaterId": "demo-repeater-islamabad-2m", "status": "active", "lastHeardAt": "2026-12-12T11:59:42.000Z", "talkgroup": "Test" },
    { "repeaterId": "demo-repeater-2m", "status": "idle" }
  ]
}
JSON
# Serve /tmp/activity.json at http://localhost:8000/activity
EXPO_PUBLIC_REPEATER_ACTIVITY_URL=http://localhost:8000/activity npx expo start --clear
```

The Repeaters tab should change to "Live" within one poll interval; the Islamabad repeater detail
should show "Active now". Stopping the server should switch the UI to a stale/error state without
losing static repeater data.
