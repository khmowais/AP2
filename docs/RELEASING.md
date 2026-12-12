# Releasing, staging builds and app updates

The app is distributed to a closed group through **GitHub Releases**. GitHub Actions builds the
APKs; nothing is uploaded to a store.

## Branches

| Branch | Purpose | What happens on push |
| --- | --- | --- |
| `staging` | Work in progress and device testing | CI runs; a **debug-signed** APK is published as a GitHub **pre-release** (`staging` tag) |
| `main` | Production | CI runs; a **release-signed** APK is published as the **latest** GitHub release |

The in-app update checker (run from Settings) reads the latest **published** release, so staging pre-releases are
ignored by users.

Recommended flow:

```bash
git switch staging
git merge --ff-only main        # keep staging current
# ...edit, commit, push
git push origin staging         # Actions builds the staging APK
# install it on your phone, test, fix, repeat
git switch main
git merge staging
git push origin main            # Actions builds and publishes the production APK
```

Protect `main` in GitHub settings (require the CI check, no force pushes). Only merge after the
staging APK has been tested on a device.

> Staging and production APKs use different signatures. Uninstall the staging build before
> installing the production APK, otherwise Android refuses the install
> (`INSTALL_FAILED_UPDATE_INCOMPATIBLE`).

## One-time setup: signing keystore

Production builds must all share one keystore, otherwise Android rejects updates.

```bash
keytool -genkeypair -v \
  -keystore ap2-release.keystore \
  -alias ap2directory \
  -keyalg RSA -keysize 4096 -validity 10000 \
  -storepass '<STORE_PASSWORD>' -keypass '<KEY_PASSWORD>' \
  -dname "CN=AP2 Directory, O=AP2 Directory, C=PK"
```

Keep the keystore file and passwords somewhere safe and backed up. **If it is lost, existing users
cannot update without uninstalling and losing imported data.**

Add these repository secrets (Settings → Secrets and variables → Actions):

| Secret | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | `base64 -w0 ap2-release.keystore` output |
| `ANDROID_KEYSTORE_PASSWORD` | store password |
| `ANDROID_KEY_ALIAS` | `ap2directory` |
| `ANDROID_KEY_PASSWORD` | key password |

Until the keystore secret exists, the production workflow **skips the build with a notice** instead
of publishing an APK with the wrong signature. The staging workflow always builds with the debug
key, so it needs no secrets.

## Versioning

- `app.json` `expo.version` is the user-facing version (e.g. `1.1.0`). Bump it when users should see
  a new version.
- The Android `versionCode` is set automatically to `1000 + GitHub run number`, so every build
  increases and updates install over the previous one.
- Production releases are tagged `v<version>-b<build>` and the APK is named
  `ap2-directory-v<version>-b<build>.apk`.
- The app reads the build number from the release asset name, so keep that naming convention.

## What users see

- The app checks `https://api.github.com/repos/khmowais/AP2/releases/latest` at most **once per
  day**, on launch, and only when the previous check is older than 24 hours.
- If the release is newer than the installed build, the Map screen shows an "Update available" card
  and the Settings screen shows the release notes with a **Download update** button.
- No push notifications, no background service, no identifiers. The user opens the APK to install;
  imported directory data is kept.
- Users can also tap **Check now** in Settings → App updates.

There is no silent self-install: Android requires the user to confirm an APK install, and the app
deliberately avoids the sensitive `REQUEST_INSTALL_PACKAGES` permission.

The public repository is required for unauthenticated release checks. If the repository becomes
private, the client would need a token, which is out of scope.

## CI notes

- The repository uses SHA-256 object IDs, which `actions/checkout` cannot fetch by commit id yet.
  The workflows initialise Git with SHA-256 and fetch the branch/PR ref directly.
- The production workflow skips the APK build with a notice until the signing secrets exist, so a
  merge to `main` before setup does not publish a wrongly signed build.
- CI also fails if a directory dataset ever reappears in the exported Android bundle.

## Staging builds

- Published as a single GitHub pre-release tagged `staging`; each push replaces it (and its old
  assets) with `ap2-directory-staging-v<version>-b<build>.apk`.
- This is a minified **release build** signed with the debug key, so it runs standalone (no Metro).
  Uninstall the previous staging build (or the production build) before installing it.
- Both staging and production publish one APK per ABI: `arm64-v8a` and `armeabi-v7a`. R8, resource
  shrinking, bundle compression and ABI splits keep each download near 15 MB and the installed app
  near 37 MB. The app selects the matching APK with `react-native-device-info`.
- Installed size will always be larger than the download because Android extracts native libraries;
  split APKs avoid carrying the other architecture.
- Never enable "latest" for it; pre-releases are excluded by the app's update check.

## Updating directory data

The app **does not sync data automatically**. Data updates are a deliberate action:

1. Update the CSV and replace the KV value (or hand the CSV to users).
2. Tell users to open **Settings → Update directory** (or import the file).
3. The last successful sync date and import summary are shown on the Settings screen.

No background polling, no periodic requests to the data source.

## Rollback

- **Bad app release:** publish a new build with a higher run number. Android does not support
  downgrades without uninstalling.
- **Bad data:** restore the previous KV value and ask users to download again.
- **Broken CI build:** fix forward on `staging`, then merge to `main`.
