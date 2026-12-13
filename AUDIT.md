# AP2 Directory — Android audit

## Current app

- **Stack:** Expo SDK 58 / React Native 0.88, Expo Router, TypeScript, React Native SVG, AsyncStorage, Expo SecureStore, Expo Location.
- **Target:** Android 6.0+ (API 23), portrait, `org.ap2directory.app`.
- **Version audited:** 1.7.0 (staging build from 1.6.0).
- **Distribution:** GitHub Releases; per-ABI APKs (`arm64-v8a`, `armeabi-v7a`), R8, resource shrinking.
- **Last measured APK:** 1.6.0 arm64 15.41 MB, arm32 14.52 MB; installed approximately 37–40 MB including extracted native libraries and dex optimisation.
- **Offline:** bundled terrain overview + Pakistan detail, bundled contours and boundaries. Network is only used by explicit directory updates and manual app-update checks.

## Screens

1. **Map** — custom SVG/terrain map, operator clusters, repeater pins, live user location, city labels, scale bar, compact zoom/reset controls.
2. **Callsigns** — one search-first screen for operators and repeaters, with inline band chips, region and mode filters, operator rows and repeater cards.
3. **Logbook** — local contact log with callsign, date, band, mode, frequency, RST and notes; add, edit and delete on the device.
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

## 1.6.0 changes

- Repeaters moved into the Callsigns tab behind an Operators/Repeaters switch. The old
  `/repeaters` route now redirects, so existing deep links keep working.
- Band filters live directly under the search field for both record types; region (operators)
  and mode (repeaters) filters are one tap away.
- Added a local logbook with callsign, date, band, mode, frequency, RST and notes. Entries are
  validated and stored in AsyncStorage; the editor supports add, edit and delete.
- Expanded map city labels from 14 to 80 cities and towns, with zoom-tiered label density and
  a dot anchor. Collision handling now keeps city labels clear of operator clusters.

## 1.7.0 changes

- The directory now has **All / Operators / Repeaters** views. All shows both record types with
  section headers; a region or band filter applies to both.
- Band counts follow the active search, and bands with no matches are hidden. Region filtering
  works for repeaters as well as operators.
- Search covers operator names, callsigns, cities, regions, notes, repeater frequencies, input
  frequencies, tones, modes and bands.
- Searching or filtering a city/region prepares a map focus. A header map button jumps there
  immediately; opening the Map tab later consumes the pending focus and zooms to the area.
- The logbook derives the band from the entered frequency (for example 144.000 MHz → 2 m,
  438.200 MHz → 70 cm) and shows a short detection note.
- Remote imports keep an app-private copy of the exact CSV. Settings shows its size and date and
  offers **Save to phone**, which writes a dated CSV to a folder chosen through Android SAF.

## Remaining constraints

- No Android device or emulator is available in this environment; device-only GPS, battery and frame-rate checks still need a phone.
- Detail terrain is about 0.75 km/pixel; contours stay vector-sharp but the raster softens at maximum zoom.
- The map is terrain-only: there are no street or building layers offline. City labels are for
  orientation, not navigation.
- The logbook is device-local with no export, backup or cloud sync yet.
- A remote CSV copy is kept in app-private storage. Moving it to Downloads or a cloud folder
  requires the user to pick a folder in the Android system picker; apps cannot write shared
  Downloads silently.
- Live repeater activity is optional and unconfigured by default.
- Settings theme override, favourites, A–Z index and backup/export from the broader brief are not implemented yet.
