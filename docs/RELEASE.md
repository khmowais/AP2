# Public release checklist

The app ships without directory data or credentials. This checklist covers permission evidence,
data handling, the two import paths, and the Android build.

## 1. Permission gate (hard stop)

`npm run release:check` must pass. It verifies:

- `publicReleaseApproved` is `true`,
- `parsPermission.status` is `"granted"`, with `grantedBy`, `grantedAt`, `scope` and
  `evidenceReference`,
- required documentation exists,
- no directory dataset, CSV, or repeater source is bundled under `src/`,
- `.env` does not contain secrets.

Record the written approval outside the repository if it contains personal or commercial
information, and keep a stable reference in `compliance.json`.

## 2. No private data in the build

- [ ] `src/data/` contains only `compliance.json`, map geometry and contour data.
- [ ] `assets/terrain/` contains only public terrain raster/contour assets.
- [ ] No `dataset.json`, `dataset.demo.json`, CSV exports or repeater lists in the repository.
- [ ] `src/test/fixtures/dataset.json` is synthetic and imported only by tests.
- [ ] No Worker token, Cloudflare credential, or `.env` with secrets in the repo or build profile.
- [ ] `git grep -nE "AP2[0-9A-Z]|callsign" -- src` shows no real records.
- [ ] Exported Android bundle (`npx expo export --platform android`) contains no operator/repeater data.
- [ ] The app starts empty on a fresh install and shows the "no directory data" state.

## 3. CSV import QA (device)

Local:

- [ ] "Choose CSV file" opens the Android system picker and does not request storage permission.
- [ ] The built manifest has no `READ/WRITE_EXTERNAL_STORAGE` or `SYSTEM_ALERT_WINDOW`
      (`npx expo prebuild --platform android --no-install` then inspect `AndroidManifest.xml`).
- [ ] Valid file imports and the counts match the CSV.
- [ ] Re-importing an updated file updates changed records and leaves missing ones untouched.
- [ ] Duplicate rows keep the last value and are reported.
- [ ] Invalid rows (bad band, bad phone, missing coordinates, bad country code) are skipped and
      listed with line numbers.
- [ ] A non-CSV file, an empty file, and a file over 5 MB fail with a clear message.
- [ ] Imported data survives an app restart and works in airplane mode.

Remote:

- [ ] Applying the configuration link stores the token (status shows "Android Keystore").
- [ ] "Update directory" succeeds against the Worker with the bearer token.
- [ ] Wrong/revoked token shows the "request a new link" message (HTTP 401/403).
- [ ] Missing CSV (404), wrong content type, and oversized files are rejected.
- [ ] Replacing the CSV in the KV store is picked up by the next download without changing the link or APK.
- [ ] The Worker deployment, token rotation and KV update steps in [CLOUDFLARE.md](CLOUDFLARE.md) were followed.
- [ ] Clearing the configuration removes the token and endpoint but keeps imported records.
- [ ] Replacing the configuration with a new link works.
- [ ] The endpoint is rejected if it is plain HTTP (except localhost testing).

## 4. Security review

- [ ] Token is not in AsyncStorage, logs, screen text (only masked), or the JS bundle.
- [ ] Configuration links are not stored after being applied.
- [ ] Endpoint must be HTTPS (localhost exempt for development).
- [ ] Remote CSV is size-limited and content-type checked before parsing.
- [ ] CSV row and file limits are enforced.
- [ ] No secrets in `EXPO_PUBLIC_*` values.
- [ ] `npm audit` reviewed; no unaddressed critical/high issue in shipped code.
- [ ] `package-lock.json` committed.

## 5. Quality gates

Run and record actual results:

```bash
npm ci
npm run typecheck
npm run lint
npm test
npm run test:coverage
npx expo-doctor
npm run release:check
npx expo export --platform android --output-dir /tmp/ap2-android-export
```

## 6. Device QA matrix

Test on at least one low-end Android device or emulator:

- [ ] Empty states on Map, Callsigns and Repeaters point to Settings.
- [ ] Callsign lookup: exact, prefix, partial, slash-separated portable call.
- [ ] Band filter combines with region and search.
- [ ] Contact sheet: copy, call, WhatsApp; operators without numbers show no actions.
- [ ] Nearby discovery with permission granted, denied, services off, and manual city selection.
- [ ] Map pins, clusters, zoom and reset work with imported data.
- [ ] Contours stay aligned while panning and zooming; no grid or peak overlays are present.
- [ ] Map is usable in dark mode and with the device offline (airplane mode).
- [ ] The staging APK installs and opens without a Metro server; the correct ABI APK is under ~18 MB
      and the installed app is around 37 MB.
- [ ] Repeaters list and detail show frequencies, tones and live states correctly.
- [ ] Settings shows directory status, offline-map status, manual update check and import summaries.
- [ ] Dark mode and large text remain legible; controls have adequate tap targets.
- [ ] Deep link `ap2directory://configure#…` opens the app and applies the configuration.

## 7. Android build and distribution

Distribution uses GitHub Actions and GitHub Releases (see [RELEASING.md](RELEASING.md)):

- Push to `staging` → debug-signed **pre-release** `staging` APK for device testing.
- Merge and push to `main` → release-signed **latest** release with the APK asset.

Identifiers in `app.json`:

- Android package: `org.ap2directory.app`
- Version name: bump `expo.version` for user-visible releases
- Version code: set automatically from the workflow run number

Before merging to `main`:

- [ ] `npm run release:check` passes on the exact commit being built.
- [ ] The CI workflow is green (typecheck, lint, tests, coverage, export).
- [ ] The staging APK was installed and tested on a phone.
- [ ] The release keystore secrets are configured and backed up.
- [ ] `expo.version` is bumped if users should see a new version.
- [ ] No import data is baked into assets; a fresh install starts empty.
- [ ] The GitHub release contains the APK asset named `ap2-directory-v<version>-b<build>.apk`.
- [ ] Settings shows an available update after a manual check on an older build.
- [ ] The privacy policy and support contact are current.

Users install updates by opening the APK from the release. No store listing is involved.

## 8. Publishing CSV updates

- [ ] New CSV is validated by importing it on a test device first.
- [ ] The KV value is replaced (same key); the Worker serves the new content.
- [ ] No new configuration link is needed; tell users to press **Settings → Update directory**.
- [ ] Keep the previous CSV for rollback.
- [ ] The CSV contains no records outside the permission scope.

## 9. Rollback and incidents

- **Bad CSV:** restore the previous KV value and ask users to download again.
- **Bad app release:** publish a new build with a higher run number; Android does not support
  downgrades without uninstalling.
- **Token leak:** rotate the Worker secret and distribute a new configuration link. Do not try to
  hide a secret inside an app build.
- **Permission withdrawn:** remove the KV value, invalidate the Worker token, set
  `publicReleaseApproved` to `false`, remove the release assets and publish a notice.
- **Removal request:** edit the CSV, replace the KV value, record the request, and confirm clients
  receive the update.

## 10. Post-release

- [ ] Monitor Worker errors and 401 rate without collecting personal data.
- [ ] Re-verify permission scope periodically.
- [ ] Process removal requests promptly.
- [ ] Re-run the full quality gate for every release.
