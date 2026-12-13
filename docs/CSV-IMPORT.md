# CSV import contract

The app ships with **no operator or repeater records**. All directory data is imported at runtime
through a single CSV file, either from phone storage or from the configured remote source.

## Single-file format

One CSV holds both record types. The first row must be a header row. Column order is flexible;
unknown columns are ignored. Fields containing commas, quotes or newlines must be quoted, as usual
for RFC 4180 CSV.

```csv
record_type,callsign,name,city,region,country,country_code,latitude,longitude,location_precision,phone,capabilities,notes,output_frequency_mhz,input_frequency_mhz,offset_mhz,tone_type,tone_value,mode,band,status,verification_status,source_name,source_url,last_checked_at,id
operator,AP2TEST,Demo Operator One,Islamabad,Islamabad Capital Territory,Pakistan,PK,33.6938,73.0652,city,+92 300 0000001,HF|40m|2m,, ,,,,,,,,,,,op-demo-1
repeater,AP2TEST,,Islamabad,Islamabad Capital Territory,Pakistan,PK,33.6938,73.0652,city,,,145.725,145.125,-0.6,ctcss,88.5 Hz,FM,2m,reported-operational,unverified,Repeater register,https://example.org/repeaters,2026-12-12,demo-repeater-islamabad-2m
```

### Columns

| Column | Used by | Required | Notes |
| --- | --- | --- | --- |
| `record_type` | both | yes | `operator` or `repeater` (case-insensitive) |
| `callsign` | both | yes | Uppercase `A–Z`, `0–9`, `/`; 3–32 chars |
| `id` | both | no | Stable unique ID. Generated from the callsign when omitted |
| `name` | operator | yes | 1–120 chars |
| `city` | both | yes | 1–120 chars |
| `region` | both | no | 1–120 chars; blank is allowed for repeaters |
| `country` | both | yes | 1–120 chars |
| `country_code` | both | yes | ISO alpha-2, e.g. `PK` |
| `latitude`, `longitude` | both | operator: no / repeater: yes | Decimal degrees |
| `location_precision` | both | no | `city`, `approximate`, `exact`, `none` |
| `phone` | operator | no | `+`, digits, spaces, `-`, `(`, `)`; 7–24 chars |
| `capabilities` | operator | no | Bands separated by `\|`, `;` or spaces, e.g. `HF\|40m\|2m` |
| `notes` | both | no | ≤ 500 chars |
| `output_frequency_mhz` | repeater | yes | Positive number |
| `input_frequency_mhz` | repeater | no | Positive number |
| `offset_mhz` | repeater | no | May be negative |
| `tone_type` | repeater | no | `ctcss` or `color-code` |
| `tone_value` | repeater | no | Required when `tone_type` is set |
| `mode` | repeater | yes | `FM`, `DMR`, `C4FM`, `D-STAR`, `NXDN`, `P25`, `M17` |
| `band` | repeater | yes | `6m`, `2m`, `70cm`, `23cm`, `13cm` |
| `status` | repeater | no | `reported-operational`, `unknown`, `reported-offline` |
| `verification_status` | repeater | no | `unverified` (default), `maintainer-verified`, `pars-verified` |
| `source_name` | repeater | no | Defaults to the import origin |
| `source_url` | repeater | no | HTTP(S) link shown on the repeater screen |
| `last_checked_at` | repeater | no | ISO date; defaults to the import time |

### Supported bands

`HF`, `160m`, `80m`, `60m`, `40m`, `30m`, `20m`, `17m`, `15m`, `12m`, `10m`, `6m`, `2m`, `70cm`,
`23cm`, `13cm`. Labels like `80 m` and `70 cm` are normalised automatically.

## Import behaviour

- **Upsert, not truncate.** Operators are matched by callsign, repeaters by `id`. Importing a newer
  CSV updates changed records and adds new ones; records missing from the CSV are left untouched.
- **Duplicates inside one file:** the last row wins and is counted once.
- **Invalid rows are skipped**, not fatal, and reported with their row number. A file is rejected
  outright only when the header is unreadable, the file is too large, or it contains no valid
  records.
- **Limits:** 5 MB and 20,000 data rows per file.
- Imported data is written to the on-device database (AsyncStorage) and survives restarts. It is
  never bundled into the APK.

## Remote source

The remote CSV is served by a Cloudflare Worker in front of a private Workers KV namespace:

1. The user opens the privately distributed configuration link.
2. The app extracts the endpoint and the shared token. The token is stored with
   `expo-secure-store` (Android Keystore); the endpoint is stored in AsyncStorage.
3. **Download / Update Data** performs `GET <endpoint>` with `Authorization: Bearer <token>` and
   imports the CSV with the same validation as a local file. The downloaded CSV is also written to
   app-private storage; **Settings → Save to phone** exports a dated copy through the Android
   folder picker.
4. Replacing the KV value changes what the Worker serves. Users do not need a new link or a new
   APK; the next manual download imports the new content. The app never polls for data in the
   background.

### Configuration link format

The link is an HTTPS URL whose fragment carries the configuration. Fragments are never sent to the
Worker or its CDN, so the token does not appear in server logs.

```
https://data.example.org/setup#<base64url(JSON)>
```

where the JSON is:

```json
{
  "v": 1,
  "endpoint": "https://data.example.org/ap2/directory.csv",
  "token": "shared-secret-from-worker",
  "label": "AP2 Directory"
}
```

Accepted link forms:

- any URL with a `#<base64url>` fragment,
- any URL with `#config=<base64url>` or `?config=<base64url>`,
- the app scheme, e.g. `ap2directory://configure#<base64url>`.

The token is masked in the UI. Clearing the remote configuration removes both the token from the
keystore and the endpoint from storage.

## Local import on Android

The file picker uses the Storage Access Framework, so no storage permissions are requested or
needed. The chosen file is copied to the app cache directory before it is read.

The generated Android manifest blocks `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE` and
`SYSTEM_ALERT_WINDOW`. If you add a feature that genuinely needs shared-storage access, remove the
corresponding entry from `android.blockedPermissions` in `app.json` and justify it in the release
checklist.
