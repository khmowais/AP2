# Data sources

This folder documents the data pipeline. It is **not** a public copy of the directory.

## Committed

- `source/cities.json` — a city-level gazetteer with approximate OpenStreetMap coordinates,
  region/country mapping and aliases. It contains no operator names, callsigns or repeater
  frequencies.

## Private (never commit)

Place these files here for a production build:

- `source/pakhams_data.csv` — the 2023 PARS operator list.
- `source/repeaters.json` — curated repeater records.
- `source/operator-details.json` — optional phone numbers and band capabilities keyed by callsign.
  Copy `operator-details.example.json` and fill in only consented numbers.
- `../src/data/dataset.json` — the generated directory consumed by the app.

They are listed in `.gitignore`. Do not force-add them. Do not paste their contents into issues,
documentation, tests or screenshots.

## Build

```bash
npm run data:build
```

The build fails if a source city has no gazetteer alias, if callsigns are duplicated, or if the
schema is invalid. See `scripts/build-dataset.mjs` and [../docs/DATA.md](../docs/DATA.md).

## Demo fixture

`../src/data/dataset.demo.json` is synthetic and is the only directory data committed to Git. It
lets a fresh clone run the app and the test suite without exposing real operator or repeater
records. The postinstall script copies it to `src/data/dataset.json` only when that file is absent.
