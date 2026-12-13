# Data handling and privacy

## No bundled directory data

The application does not bundle operator or repeater records. It starts empty and imports a CSV at
runtime (see [CSV-IMPORT.md](CSV-IMPORT.md)). The public repository also contains no live dataset;
`src/test/fixtures/dataset.json` is synthetic and used only by unit tests.

The earlier 2023 PARS seed, its repeater list and the generated JSON dataset were archived **outside**
the repository before this change. They are not part of the APK or Git history
going forward.

## Permission status

PARS permission is recorded as granted in `src/data/compliance.json` (owner-attested), and
`npm run release:check` enforces that record. Keep the written approval and its exact scope on file,
outside the public repository if it contains personal or commercial information.

Kaggle metadata lists the 2023 PARS mirror as CC0; that does not replace permission from PARS. Do not
claim PARS endorsement or use PARS branding.

## Personal data in imports

An imported CSV may contain operator names, callsigns, phone numbers and city-level coordinates.

- **Phone numbers** may be published only with the operator's consent. Remove a number immediately on
  request, rebuild/publish the CSV, and let clients re-import.
- **Locations** should be city-level unless PARS and the operator approved a more precise location.
- Do not import addresses, email addresses or other contact data the operator did not agree to
  publish.
- The app never uploads imported data. It stays in the device's app storage.

Operators without a phone number simply have no contact actions.

## Logbook

The optional logbook is personal working data, not directory data. Entries are stored only in this
device's AsyncStorage and are never uploaded, merged into the directory or shared. Users can delete
individual entries or clear the app's storage to remove them.

## Downloaded CSV copy

A successful remote import writes the exact CSV to the app's private document directory. The file
is not visible to other apps until the user chooses **Settings → Save to phone** and picks a folder
through Android's Storage Access Framework. The copy is the downloaded source data, not the merged
on-device dataset, so it can be reused for spreadsheets or re-imported later.

## Remote source

The token distributed in the configuration link is a **shared read-only secret** for the Worker. It
is stored with `expo-secure-store` (Android Keystore). It is never bundled in the APK,
never written to AsyncStorage, never logged, and only shown masked.

Rotating the Worker secret requires distributing a new configuration link. The endpoint stays the
same, so no app update is needed.

If a token leaks: rotate the Worker secret, publish a new link, and ask users to re-apply it. A
static secret embedded in a client bundle cannot be protected, which is why the app does not do that.

## Repository data policy

Never commit:

- operator names, phone numbers or callsigns tied to private records,
- repeater locations, frequencies or tones,
- `dataset.json`, CSV exports or backups,
- Worker tokens, Cloudflare credentials or `.env` files.

`.gitignore` blocks the historical data paths and local environment files. `release:check` fails if
required permission/documentation files are missing.

## Removal requests

1. Remove the record from the source CSV and from the private KV store.
2. Publish the updated CSV with a fresh timestamp.
3. Clients update on the next download; ask the requester to refresh if needed.
4. Record the request and date in the compliance evidence trail.
5. If the data appears in a public build artifact, rebuild and republish.

## Licences

- Terrain: Mapzen / Tilezen Terrain Tiles via AWS Open Data (SRTM, GMTED2010, NED/3DEP, ETOPO1
  and other public sources). Hillshade and contours are generated locally; see
  [TERRAIN.md](TERRAIN.md). Not for navigation.
- Map boundaries: geoBoundaries PAK ADM0/ADM1, ODbL 1.0. Simplified and not authoritative.
- City gazetteer from earlier builds: © OpenStreetMap contributors, ODbL 1.0.
- Imported CSVs: the publisher is responsible for having the rights to distribute the contents.
