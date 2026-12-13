# AP2 Directory — Android audit

## Current app

- **Stack:** Expo SDK 58 / React Native 0.88, Expo Router, TypeScript, React Native SVG, AsyncStorage, Expo SecureStore, Expo Location.
- **Target:** Android 6.0+ (API 23), portrait, `org.ap2directory.app`.
- **Version audited:** 1.5.0 (staging build b1021).
- **Distribution:** GitHub Releases; per-ABI APKs (`arm64-v8a`, `armeabi-v7a`), R8, resource shrinking.
- **Last measured APK:** 1.5.0 arm64 15.39 MB, arm32 14.51 MB; installed approximately 37–40 MB including extracted native libraries and dex optimisation.
- **Offline:** bundled terrain overview + Pakistan detail, bundled contours and boundaries. Network is only used by explicit directory updates and manual app-update checks.

## Screens

1. **Map** — custom SVG/terrain map, operator clusters, repeater pins, live user location, city labels, scale bar, compact zoom/reset controls.
2. **Callsigns** — search-first directory, All/Nearby modes, filter sheet (band, region), operator rows and contact actions.
3. **Repeaters** — card list with frequency, offset, mode/band, tone and verification state.
4. **Settings** — directory data, private source, offline map status, manual app updates, About.
5. **Details** — operator and repeater records; About/credits.

## Known issues fixed in this pass

- User location could be hidden under an operator cluster. The dot now renders above the marker layer and is backed by a foreground `watchPositionAsync` stream.
- Map now follows the device while location tracking is active; a manual pan stops following. The watcher stops on tab blur, app background and unmount.
- Tab navigation now supports edge swipes without stealing the map's normal one-finger pan.
- Settings/About/detail screens could stop scrolling because the ScrollView content inherited `flex: 1`. Scroll content now uses `flexGrow: 1`.
- Map zoom/reset controls were oversized; they are now a compact 36 dp stack with 48 dp hit areas.
- Added city labels, a scale bar, maximum zoom 10 and a detailed terrain layer.
- Added a branded splash image: PARS · AP2 Directory.
- Added active-tab pills, filled rounded search field, repeater cards and tighter typography.

## Remaining constraints

- No Android device or emulator is available in this environment; device-only GPS, battery and frame-rate checks still need a phone.
- Detail terrain is about 0.75 km/pixel; contours stay vector-sharp but the raster softens at maximum zoom.
- Live repeater activity is optional and unconfigured by default.
- Settings theme override, favourites, A–Z index and backup/export from the broader brief are not implemented yet.
