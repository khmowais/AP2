# Offline terrain and contours

The map renders a real topographic base instead of flat land colours and
mountain icons:

- A hillshaded **elevation raster** with hypsometric tints (green lowlands,
  ochre plateaus, brown ranges, grey/white snow).
- Vector **contour lines** every 250–2000 m, depending on zoom, with sparse
  elevation labels.
- City clusters, repeater pins and province boundaries remain on top. The
  old peak markers and Maidenhead grid were removed as unnecessary clutter.

Everything is generated ahead of time and bundled. The app makes no map-tile
requests at runtime.

## Data source

Terrain comes from the public **Mapzen / Tilezen Terrain Tiles** distribution
on [AWS Open Data](https://registry.opendata.aws/terrain-tiles/), using the
Terrarium encoding. The tiles compose SRTM, GMTED2010, NED/3DEP, ETOPO1 and
other public elevation sources.

Attribution shown in the app and About screen: *Mapzen / Tilezen Terrain
Tiles, AWS Open Data*. See the [Mapzen attribution page](https://www.mapzen.com/rights/)
and the AWS registry entry for the full source list and terms.

The generated raster is a derived work for display; it is not survey data and
must not be used for navigation, flight planning or emergencies.

## Generated assets

| Asset | Purpose | Size |
| --- | --- | --- |
| `assets/terrain/pakistan-terrain.jpg` | Regional hillshade + tint, 2000 px wide | about 0.3 MB |
| `assets/terrain/pakistan-contours.json` | Overview contour paths | about 0.7 MB |
| `assets/terrain/pakistan-detail-terrain.jpg` | Pakistan detail hillshade + tint, 3200 px wide | about 0.8 MB |
| `assets/terrain/pakistan-detail-contours.json` | Detailed contour paths (2400 px grid) | about 0.9 MB |

The overview image and contours cover:

```
56°E – 82°E, 13°N – 43°N
```

That is deliberately wider than Pakistan. The initial map fits the national
bounding box and leaves margins on tall screens; the larger terrain region
covers those margins and shows the surrounding geography.

The detailed layer covers `58°E – 80°E, 21°N – 40°N`. It is rendered only when
the zoom level is 3× or more **and** its projected box fully contains the
visible map area. The overview layer is unmounted at that point, so a phone
holds one large decoded bitmap rather than two. If the viewport crosses the
detail edge, the map falls back to the overview instead of showing a sharp
island with blurry surroundings.

## Contour detail

| Map zoom | Contour interval |
| --- | --- |
| 1.0 – 1.79 | 2000 m (index contours) |
| 1.8 – 3.49 | 1000 m |
| 3.5 – 5.99 | 500 m |
| 6.0 – 8.0 | 250 m |

For readability, minor lines are faint; 1000 m and 2000 m lines are stronger
and get a light halo. Elevation labels are generated only for 1000 m
multiples, near high-ground regions, and are filtered by the active interval.

## Regenerating

Requirements: Python 3.11+, `numpy`, `Pillow`, `matplotlib`, `scipy`, and
internet access for the first download.

```bash
python3 -m venv .venv-terrain
. .venv-terrain/bin/activate
pip install numpy Pillow matplotlib scipy

npm run map:terrain
python3 scripts/map/generate-terrain.py \
  --bounds 58,80,21,40 --width 3200 --contour-width 2400 --prefix pakistan-detail
```

Tiles are cached in `.cache/terrain-tiles/` (gitignored). The script writes
both generated assets in place. Keep the image and contour JSON in sync: the
app reads the shared bounds and normalized dimensions from the contour file.

Useful options:

```bash
python3 scripts/map/generate-terrain.py --preview /tmp/terrain.jpg
python3 scripts/map/generate-terrain.py --width 3000
```

A wider image improves close-zoom sharpness at the cost of APK size and decoded
bitmap memory (RGBA). The default 2400 px is a deliberate balance for older
32-bit phones.

## Extending to other regions

`BOUNDS` in `scripts/map/generate-terrain.py` defines the current crop. To add
another region later:

1. Generate a second raster and contour file with different bounds.
2. Register both in a small region table instead of the single
   `TERRAIN_BOUNDS`/`TERRAIN_IMAGE` pair.
3. Render only the raster whose bounds intersect the viewport.

Do not download tiles at runtime. The app is offline-first, and the private
directory data must stay independent of map providers.

## Runtime integration

- `src/data/map/terrain.ts` exposes both layers, contour helpers, layer
  selection helpers and the legend.
- `src/data/map/terrain-image.ts` owns the Metro asset imports, keeping the data
  module testable in Node.
- `src/components/map/radio-map.tsx` draws the active image inside the existing
  Mercator map group, then contours, boundaries, markers and labels.
- Dark mode dims the raster with a translucent background rectangle and uses
  light contour colours; light mode uses dark brown lines.

Contour arrays are memoized by zoom interval so panning does not rebuild path
lists every frame. The raster and contours are children of the same transformed
group. Never use `vectorEffect="non-scaling-stroke"` here: react-native-svg's
Android implementation transforms the path and resets the canvas matrix, which
detaches contours from the moving map.
