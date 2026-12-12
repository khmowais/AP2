# Data provenance and handling

## Permission status

PARS permission is recorded as granted in `src/data/compliance.json` (owner-attested), and
`npm run release:check` enforces that record. Keep the written approval and its exact scope on file,
outside the public repository if it contains personal or commercial information.

The operator list originates from the Pakistan Amateur Radio Society and was mirrored on Kaggle.
Kaggle metadata lists the mirror as CC0, but that does not replace permission from PARS. Do not
claim PARS endorsement or use PARS branding.

## Repository data policy

The public Git repository deliberately does **not** contain the real operator CSV, the real
repeater source file, or the generated `src/data/dataset.json`. Those files are ignored by Git.
A fresh clone gets a clearly-labelled synthetic fixture (`src/data/dataset.demo.json`) so the app
and tests still run. Maintainers build the real dataset locally from the private source files.

Never commit real operator names, callsigns tied to private records, addresses, precise
coordinates, or real repeater details. The synthetic fixture is the only data committed.

## Operator seed

Source file: `data/source/pakhams_data.csv`

- URL: https://www.kaggle.com/datasets/khawajamohammadowais/pakistan-amateurham-radio-operators-dataset
- Publisher metadata: Mohammad Owais, 2023, CC0 1.0 per Kaggle metadata, scraped from the PARS
  website.
- The CSV has three columns: `Call Sign`, `Name`, `City`.
- The file contains 101 data rows.

### Normalization decisions

The build script (`scripts/build-dataset.mjs`) is deterministic and traceable:

- **Combined rows are split.** Two source rows each contain two operators. The build splits them,
  producing **103 callsign records** from 101 source rows. Both records keep the same `sourceRow`
  value so the transformation is auditable. The actual callsigns and names stay in the private
  source file and are not listed in this repository.
- **Callsigns** are uppercased, whitespace is removed, and only `A–Z`, `0–9` and `/` are accepted.
- **Names** are title-cased with title handling (`Dr.`, `Mrs.`) and initial handling (`M.`, `S.`).
  The original spelling is otherwise preserved.
- **Cities** are matched through an explicit alias table (`data/source/cities.json`). The build
  fails if a source city has no alias, instead of silently dropping or guessing a location.
- **City suffixes** such as `LAHORE 54700`, `LAHORE -II`, `KARACHI-29`, `WAH CANTT.` and
  `HARI PUR` are aliases of their cities.
- **Islamabad/Nashville** is represented as Islamabad with a note that Nashville is a secondary
  QTH. **USA** has no city coordinate and is retained without a map position.
- **Overseas members** (Oslo, Toronto, USA) remain in the directory but are not plotted on the
  Pakistan map.

Resulting counts:

| Metric | Value |
| --- | ---: |
| Source data rows | 101 |
| Callsign records | 103 |
| Pakistan-based operators | 100 |
| Records with a map position | 102 |
| Overseas records | 3 (Oslo, Toronto, USA) |
| Unmapped records | 1 (USA) |
| Distinct cities | 24 |

### Contact details and bands

Contact numbers and operating bands live in a **separate private file**,
`data/source/operator-details.json`, keyed by callsign:

```json
{
  "operators": {
    "AP2TEST": {
      "phone": "+92 300 0000000",
      "capabilities": ["HF", "40m", "2m", "70cm"]
    }
  }
}
```

- The file is gitignored; `data/source/operator-details.example.json` documents the shape.
- The build fails if the file names a callsign that is not in the operator list, contains an
  unsupported band, or has a malformed phone number.
- **Only publish a number with that operator's consent.** Record how consent was obtained.
- Phone numbers are optional. Operators without a number simply have no contact actions.
- Supported bands: `HF`, `160m`, `80m`, `60m`, `40m`, `30m`, `20m`, `17m`, `15m`, `12m`, `10m`,
  `6m`, `2m`, `70cm`, `23cm`, `13cm`.

### Locations

Coordinates are **city-centre approximations**, retrieved from OpenStreetMap Nominatim on
2026-12-12. They are not station coordinates, addresses, or precise QTHs. The UI labels them as
city-level and displays only three decimal places.

The app does not geocode at runtime and does not request precise operator positions.

## Repeater seed

Source: the private `data/source/repeaters.json`, compiled from public OpenAPRS listings. The
public repository does not include the real repeater records; it ships one synthetic repeater in
the demo fixture.

Every real entry is marked `verificationStatus: "unverified"` and carries its source URL, retrieval
date and last-checked date. OpenAPRS labels the listings as "Aging"; this is surfaced in the UI.
Listings with internally inconsistent location data are excluded until PARS or the repeater keeper
confirms them.

Repeater data is intentionally not fabricated or interpolated. A verified PARS repeater feed or a
maintainer import should replace this seed.

## Updating the data

1. Replace the private CSV or curated JSON under `data/source/` (not committed).
2. Update aliases in `data/source/cities.json` for new cities; the build fails on unknown cities.
3. Run `npm run data:build`.
4. Run `npm test` and inspect the generated `src/data/dataset.json` diff.
5. Bump the dataset `version` in `scripts/build-dataset.mjs` and set a new `generatedAt`.
6. For remote distribution, publish the dataset to the update endpoint described in
   [DATA-UPDATES.md](DATA-UPDATES.md).

Never edit `src/data/dataset.json` by hand; it is generated.

## Privacy and takedown

- Public data contains operator names, callsigns and city-level locations from the source list.
- Exact addresses, phone numbers, emails and precise coordinates are not collected.
- Device location is never stored or uploaded.
- Phone numbers are personal data. Never publish one without consent, and remove it immediately on
  request. Withdrawal means deleting the entry from `data/source/operator-details.json` and
  rebuilding.
- If an operator or PARS requests removal, remove the record in `data/source` (or mark it excluded in
  the build script), rebuild, publish a new dataset version, and let clients replace their cache.
  Because clients keep a cached copy, a removal should also bump the remote dataset `generatedAt`
  and be included in the next app build's bundled seed.
- Record the removal request and date in the compliance evidence trail. Do not keep the removed
  record in a public repository history if that would defeat the request.

## Licences

- Operator list: CC0 1.0 per the Kaggle mirror metadata; PARS permission recorded.
- Phone numbers and band lists: supplied by operators/keepers with consent; not redistributed
  outside the private build.
- Demo fixture: synthetic, created for this project.
- City coordinates: © OpenStreetMap contributors, ODbL 1.0 (via Nominatim).
- Repeater listings: consult OpenAPRS terms; the app does not relicense them.
- Map boundaries: geoBoundaries PAK ADM0/ADM1, ODbL 1.0. Simplified and not authoritative.
