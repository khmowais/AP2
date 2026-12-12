# Public release checklist

PARS permission is recorded as granted in `src/data/compliance.json` (owner-attested). Record the
written approval and its exact scope outside the public repository. The public repository must never
contain the real operator dataset or real repeater records. The release gate below verifies the
permission record and required documentation.

## 1. Permission gate (hard stop)

`npm run release:check` is a hard gate. It fails unless:

- `publicReleaseApproved` is `true`,
- `parsPermission.status` is `"granted"`,
- `grantedBy`, `grantedAt`, `scope` and `evidenceReference` are filled in,
- the required data/live-activity/release documentation exists,
- the bundled dataset contains operators and sources.

Record the written permission evidence outside the repository if it contains personal or
commercial information, and put a stable reference in `evidenceReference` (for example a contract
ID and storage location). Do not paste private contact details into the app repository.

If permission is limited (for example "directory only, no repeater data" or "Pakistan only"), the
scope must say so and the build must be trimmed to match.

## 2. Data review

- [ ] Rebuild the dataset with `npm run data:build`.
- [ ] Build from the private source files; confirm the row/callsign counts and review the diff.
- [ ] Confirm all names, callsigns and cities are intended for publication.
- [ ] Confirm no precise addresses or coordinates were introduced.
- [ ] Confirm repeater entries are marked `pars-verified` only when evidence exists.
- [ ] Confirm `sources` includes attribution, licence and retrieval dates.
- [ ] Bump the dataset `version` and `generatedAt`.
- [ ] Process any operator/PARS removal requests before publishing.
- [ ] Confirm every published phone number has recorded operator consent.
- [ ] Confirm band lists are current and use only the supported band names.

## 3. Compliance and privacy

- [ ] Permission scope covers the operator data, repeater data, map and app distribution.
- [ ] Privacy notice in the app matches the actual behaviour (city-level only, on-device location,
      no analytics).
- [ ] Store privacy disclosures say location is used on-device and not collected (verify against the
      platform's definitions; do not mark it as collected if it is not transmitted).
- [ ] No PARS trademarks or logos are used without permission.
- [ ] The app identifies itself as an independent project, not an official PARS product.
- [ ] Takedown procedure is documented and someone is responsible for responding.

## 4. Security review

- [ ] No real operator/repeater data or secrets in the repository, `EXPO_PUBLIC_*` values, assets,
      or build profiles.
- [ ] Directory and activity endpoints are HTTPS (except local test builds).
- [ ] Endpoints are read-only and rate-limited at the adapter/proxy.
- [ ] Remote payloads still pass Zod validation; do not weaken schemas to accept a broken feed.
- [ ] `npm audit` reviewed; no unaddressed critical/high vulnerability in shipped code.
- [ ] Dependency versions are locked (`package-lock.json` committed).
- [ ] No debug logging of personal data or tokens.

## 5. Quality gates

Run and record actual results:

```bash
npm ci
npm run typecheck
npm run lint
npm test
npm run test:coverage
npx expo-doctor
npx expo export --platform web --output-dir /tmp/ap2-web-export
npm run release:check
```

`release:check` must pass before continuing.

## 6. Device QA matrix

Test on at least one small Android device and one iPhone (or a representative simulator) plus web:

- [ ] Map renders Pakistan, pan/pinch/zoom, reset control works.
- [ ] Operator clusters show correct counts; tapping opens the city list.
- [ ] Repeater pins open details; live dot appears only with real activity.
- [ ] Callsign lookup: exact, prefix, partial, slash-separated portable call.
- [ ] Band filter narrows results and combines with region and search.
- [ ] Contact sheet: copy writes the number, Call opens the dialler, WhatsApp opens click-to-chat.
- [ ] Operators without a number show no contact actions.
- [ ] Local numbers (`0300…`), `+92…`, `0092…` and overseas numbers all produce valid links.
- [ ] Name/city/region search and empty states.
- [ ] Nearby discovery with permission granted, denied, services off, and manual city selection.
- [ ] Distance values are plausible and labelled approximate.
- [ ] Offline mode: airplane mode, relaunch, search/lookup/repeaters still work.
- [ ] Permission prompt text is accurate; location is not requested on app launch.
- [ ] Live activity states: not configured, loading, live, stale, error, offline.
- [ ] Data update states: no endpoint, checking, success, invalid payload, timeout.
- [ ] Dark mode and large text remain legible; controls have adequate tap targets.
- [ ] Deep links to an operator and repeater work; deleted records show recoverable empty states.
- [ ] Back navigation returns to the expected tab; no duplicate stack entries.
- [ ] Web: browser back/forward, responsive layout, CORS-enabled endpoints.

## 7. Build and store submission

Identifiers in `app.json`:

- iOS bundle identifier: `org.ap2directory.app`
- Android package: `org.ap2directory.app`

Change these only before the first store submission; changing them later creates a new app.

```bash
npx eas-cli@latest build --profile production --platform all
npx eas-cli@latest submit --profile production --platform all
```

Before submitting:

- [ ] `app.json` version bumped; build number handled by EAS (`autoIncrement`).
- [ ] Icon, adaptive icon, splash and favicon replaced/verified (generated assets are included).
- [ ] Store screenshots reflect the current UI.
- [ ] Store listing clearly states data source, PARS permission scope and independence.
- [ ] Support contact and privacy policy URL are live.
- [ ] EAS secrets are not used to embed private data into the client.

## 8. Publishing the update endpoint

- [ ] Remote dataset is published only after the permission gate passes.
- [ ] `generatedAt` is newer than the bundled seed.
- [ ] CORS/HTTPS/caching configured as described in `docs/DATA-UPDATES.md`.
- [ ] The previous dataset is retained for rollback.
- [ ] The endpoint contains no secrets and no data outside the permission scope.

## 9. Rollback and incident response

- **Bad data update:** republish the previous dataset with a new `generatedAt`; clients replace the
  cached copy. Ship a new bundled seed if necessary.
- **Permission withdrawn:** remove the data from the bundled seed and remote endpoint, publish an app
  update, and use the store's removal/takedown process if required. Update `compliance.json` and set
  `publicReleaseApproved` to `false`.
- **Leaked secret:** rotate it immediately. Do not rely on removing it from the app bundle; client
  bundles are inspectable.
- **Live activity abuse:** disable the endpoint or rotate its public URL via a new app build; never
  put a privileged token in the app.

## 10. Post-release

- [ ] Monitor update failures and live-activity errors without collecting personal data.
- [ ] Review operator removal requests promptly.
- [ ] Re-verify repeater data with PARS/keepers periodically.
- [ ] Re-run the full quality gate for every release.
