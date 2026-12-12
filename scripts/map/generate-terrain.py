#!/usr/bin/env python3
"""Generate the offline terrain raster and contour vectors for the AP2 map.

The app ships without network map tiles. This script downloads public
Terrarium elevation tiles (SRTM-derived, hosted by AWS Open Data), builds a
hillshaded hypsometric image in Web Mercator, and extracts vector contour
lines so the map can render a real topographic base at any zoom.

Outputs (committed):
    assets/terrain/pakistan-terrain.jpg
    assets/terrain/pakistan-contours.json
    assets/terrain/pakistan-detail-terrain.jpg
    assets/terrain/pakistan-detail-contours.json

Usage:
    python3 scripts/map/generate-terrain.py
    python3 scripts/map/generate-terrain.py \
        --bounds 58,80,21,40 --width 3200 --prefix pakistan-detail
    python3 scripts/map/generate-terrain.py --preview /tmp/terrain-preview.jpg

Requires: numpy, Pillow, matplotlib. Tile downloads are cached in
``.cache/terrain-tiles`` (gitignored) and require internet access.
"""

from __future__ import annotations

import argparse
import json
import math
import sys
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_CACHE = ROOT / ".cache" / "terrain-tiles"
DEFAULT_OUT = ROOT / "assets" / "terrain"

TILE_SIZE = 256
TILE_URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
TILE_ZOOM = 8
OUTPUT_WIDTH = 2400
CONTOUR_INTERVAL_M = 250

# Wider than Pakistan so the initial portrait view, which fits the national
# bounding box with margins, is still covered by terrain.
DEFAULT_BOUNDS = {
    "minLongitude": 56.0,
    "maxLongitude": 82.0,
    "minLatitude": 13.0,
    "maxLatitude": 43.0,
}

# Hypsometric tint. Muted enough to sit behind labels and markers.
PALETTE = [
    (0, (193, 211, 178)),
    (300, (202, 212, 170)),
    (700, (215, 208, 163)),
    (1200, (224, 196, 152)),
    (2000, (212, 175, 130)),
    (3000, (190, 146, 105)),
    (4000, (166, 119, 92)),
    (5000, (149, 119, 106)),
    (6000, (171, 164, 160)),
    (7000, (220, 219, 216)),
    (8200, (248, 248, 247)),
]
SEA_COLOR = (166, 197, 207)
COAST_COLOR = (96, 128, 138)


@dataclass(frozen=True)
class Crop:
    lon_min: float
    lon_max: float
    lat_min: float
    lat_max: float

    @property
    def lon_span(self) -> float:
        return self.lon_max - self.lon_min


def mercator_fraction(latitude: float) -> float:
    """Return the Web Mercator Y fraction (0 at north pole, 1 at south)."""
    clamped = max(-85.0, min(85.0, latitude))
    radians = math.radians(clamped)
    return (1.0 - math.log(math.tan(radians) + 1.0 / math.cos(radians)) / math.pi) / 2.0


def gen_mercator(latitude: float) -> float:
    clamped = max(-85.0, min(85.0, latitude))
    radians = math.radians(clamped)
    return math.log(math.tan(math.pi / 4 + radians / 2))


def tile_range(crop: Crop, zoom: int) -> tuple[int, int, int, int]:
    count = 2**zoom
    x_min = int(math.floor((crop.lon_min + 180.0) / 360.0 * count))
    x_max = int(math.floor((crop.lon_max + 180.0) / 360.0 * count))
    y_min = int(math.floor(mercator_fraction(crop.lat_max) * count))
    y_max = int(math.floor(mercator_fraction(crop.lat_min) * count))
    return x_min, x_max, y_min, y_max


def download_tile(cache: Path, zoom: int, x: int, y: int) -> Path:
    path = cache / str(zoom) / str(x) / f"{y}.png"
    if path.exists() and path.stat().st_size > 0:
        return path
    path.parent.mkdir(parents=True, exist_ok=True)
    url = TILE_URL.format(z=zoom, x=x, y=y)
    last_error: Exception | None = None
    for _ in range(3):
        try:
            with urllib.request.urlopen(url, timeout=45) as response:
                path.write_bytes(response.read())
            return path
        except (urllib.error.URLError, TimeoutError) as error:  # pragma: no cover - network
            last_error = error
    raise RuntimeError(f"Could not download {url}: {last_error}")


def load_dem(crop: Crop, zoom: int, cache: Path) -> tuple[np.ndarray, int, int]:
    x_min, x_max, y_min, y_max = tile_range(crop, zoom)
    columns = x_max - x_min + 1
    rows = y_max - y_min + 1
    print(f"Tiles {columns}x{rows} at z{zoom} ({columns * rows} tiles)")

    paths: dict[tuple[int, int], Path] = {}
    with ThreadPoolExecutor(max_workers=16) as pool:
        futures = {
            pool.submit(download_tile, cache, zoom, x, y): (x, y)
            for x in range(x_min, x_max + 1)
            for y in range(y_min, y_max + 1)
        }
        for index, future in enumerate(as_completed(futures), start=1):
            tx, ty = futures[future]
            paths[(tx, ty)] = future.result()
            if index % 50 == 0 or index == len(futures):
                print(f"  downloaded {index}/{len(futures)}")

    mosaic = np.zeros((rows * TILE_SIZE, columns * TILE_SIZE), dtype=np.float32)
    for (tx, ty), path in paths.items():
        pixels = np.asarray(Image.open(path).convert("RGB"), dtype=np.float32)
        elevation = (
            pixels[:, :, 0] * 256.0 + pixels[:, :, 1] + pixels[:, :, 2] / 256.0
        ) - 32768.0
        row = (ty - y_min) * TILE_SIZE
        column = (tx - x_min) * TILE_SIZE
        mosaic[row : row + TILE_SIZE, column : column + TILE_SIZE] = elevation

    return mosaic, x_min * TILE_SIZE, y_min * TILE_SIZE


def sample_crop(
    dem: np.ndarray,
    source_x: int,
    source_y: int,
    crop: Crop,
    width: int,
    zoom: int,
) -> np.ndarray:
    """Sample the DEM onto an even lon/Mercator grid for the crop."""
    count = 2**zoom
    height = int(round(width * (mercator_fraction(crop.lat_min) - mercator_fraction(crop.lat_max)) / (crop.lon_span / 360.0)))
    longitude = np.linspace(crop.lon_min, crop.lon_max, width, dtype=np.float64)
    latitude_y = np.linspace(
        mercator_fraction(crop.lat_max),
        mercator_fraction(crop.lat_min),
        height,
        dtype=np.float64,
    )

    source_columns = (longitude + 180.0) / 360.0 * count * TILE_SIZE - source_x
    source_rows = latitude_y * count * TILE_SIZE - source_y

    x0 = np.floor(source_columns).astype(np.int32)
    y0 = np.floor(source_rows).astype(np.int32)
    fx = (source_columns - x0).astype(np.float32)
    fy = (source_rows - y0).astype(np.float32)
    x1 = np.clip(x0 + 1, 0, dem.shape[1] - 1)
    y1 = np.clip(y0 + 1, 0, dem.shape[0] - 1)
    x0 = np.clip(x0, 0, dem.shape[1] - 1)
    y0 = np.clip(y0, 0, dem.shape[0] - 1)

    top = dem[y0][:, x0] * (1 - fx) + dem[y0][:, x1] * fx
    bottom = dem[y1][:, x0] * (1 - fx) + dem[y1][:, x1] * fx
    return top * (1 - fy[:, None]) + bottom * fy[:, None]


def palette_color(elevation: np.ndarray) -> np.ndarray:
    elevations = np.array([stop[0] for stop in PALETTE], dtype=np.float32)
    colors = np.array([stop[1] for stop in PALETTE], dtype=np.float32)
    clipped = np.clip(elevation, elevations[0], elevations[-1])
    result = np.empty(elevation.shape + (3,), dtype=np.float32)
    for channel in range(3):
        result[:, :, channel] = np.interp(clipped, elevations, colors[:, channel])
    return result


def hillshade(dem: np.ndarray, crop: Crop) -> np.ndarray:
    height, width = dem.shape
    latitudes = np.linspace(crop.lat_max, crop.lat_min, height)
    metres_per_pixel = (
        111320.0
        * np.cos(np.radians(latitudes))
        * crop.lon_span
        / max(width - 1, 1)
    )

    dx = np.gradient(dem, axis=1) / metres_per_pixel[:, None]
    dy = np.gradient(dem, axis=0) / metres_per_pixel[:, None]
    slope = np.arctan(np.hypot(dx, dy))
    aspect = np.arctan2(-dx, dy)

    azimuth = math.radians(315.0)
    altitude = math.radians(45.0)
    illumination = (
        math.sin(altitude) * np.cos(slope)
        + math.cos(altitude) * np.sin(slope) * np.cos(azimuth - aspect)
    )
    return np.clip(illumination, 0.0, 1.0)


def render_terrain(dem: np.ndarray, crop: Crop) -> Image.Image:
    sea = dem <= 0.0
    land = palette_color(np.maximum(dem, 0.0))
    shade = hillshade(np.nan_to_num(dem, nan=0.0), crop)

    # Soft light: keep the hypsometric colours dominant and use the hillshade
    # mainly for shape, not contrast, so labels stay legible.
    factor = 0.62 + 0.55 * shade
    lit = np.clip(land * factor[:, :, None], 0, 255)
    lit[sea] = SEA_COLOR

    image = Image.fromarray(lit.astype(np.uint8), mode="RGB")
    return image


def simplify(points: np.ndarray, tolerance: float) -> np.ndarray:
    """Ramer-Douglas-Peucker simplification without recursion."""
    if len(points) < 3:
        return points
    keep = np.zeros(len(points), dtype=bool)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        start, end = stack.pop()
        if end <= start + 1:
            continue
        a = points[start]
        b = points[end]
        segment = b - a
        length = np.hypot(*segment)
        if length == 0:
            continue
        offsets = points[start + 1 : end] - a
        distances = np.abs(segment[0] * offsets[:, 1] - segment[1] * offsets[:, 0]) / length
        index = int(np.argmax(distances))
        if distances[index] > tolerance:
            pivot = start + 1 + index
            keep[pivot] = True
            stack.append((start, pivot))
            stack.append((pivot, end))
    return points[keep]


def extract_contours(dem: np.ndarray, width: int, crop: Crop) -> tuple[list[dict], list[dict]]:
    """Return contour paths and a small set of elevation labels."""
    height = dem.shape[0]
    step = max(1, dem.shape[1] // width)
    sampled = dem[::step, ::step]
    # Cartographic smoothing: raw DEM contours are extremely noisy at national
    # scale. A light blur keeps ridges readable without inventing terrain.
    sampled = gaussian_filter(sampled.astype(np.float32), sigma=1.2)
    sample_height, sample_width = sampled.shape
    x_coordinates = np.arange(sample_width)
    y_coordinates = np.arange(sample_height)

    levels = list(range(CONTOUR_INTERVAL_M, 8001, CONTOUR_INTERVAL_M))
    figure, axes = plt.subplots()
    contour_set = axes.contour(x_coordinates, y_coordinates, sampled, levels=levels)
    plt.close(figure)

    scale = 10000 / max(sample_width - 1, 1)
    label_candidates: dict[int, list[dict]] = {}
    paths: list[dict] = []

    for level_index, level in enumerate(levels):
        segments: list[str] = []
        total_points = 0
        for segment in contour_set.allsegs[level_index]:
            if len(segment) < 3:
                continue
            simplified = simplify(segment, tolerance=1.0)
            if len(simplified) < 2:
                continue
            coordinates = []
            for x, y in simplified:
                coordinates.append(f"{round(x * scale)} {round(y * scale)}")
            # Explicit L commands keep Android SVG path parsers happy even
            # though the SVG spec allows implicit lineto after moveto.
            segments.append("M" + coordinates[0] + "".join("L" + c for c in coordinates[1:]))
            total_points += len(simplified)

            if level % 1000 == 0 and level >= 1000:
                label_candidates.setdefault(level, []).extend(
                    candidate_labels(simplified, level)
                )

        if not segments:
            continue

        paths.append(
            {
                "m": level,
                "major": level % 1000 == 0,
                "index": level % 2000 == 0,
                "d": "".join(segments),
                "points": total_points,
            }
        )

    labels = choose_labels(
        label_candidates,
        scale,
        crop,
        normalized_height=round(10000 * sample_height / sample_width),
    )
    return paths, labels


def candidate_labels(
    segment: np.ndarray, level: int
) -> list[dict]:
    """Pick a few relaxed anchor points where the line is fairly straight."""
    if len(segment) < 12:
        return []
    results: list[dict] = []
    for index in range(6, len(segment) - 6, max(8, len(segment) // 3)):
        previous = segment[index - 5]
        following = segment[index + 5]
        direction = following - previous
        length = float(np.hypot(*direction))
        if length < 6:
            continue
        angle = math.degrees(math.atan2(direction[1], direction[0]))
        if angle > 90:
            angle -= 180
        elif angle < -90:
            angle += 180
        results.append(
            {
                "x": float(segment[index][0]),
                "y": float(segment[index][1]),
                "angle": round(angle, 1),
                "m": level,
            }
        )
    return results


LABEL_TARGETS = [
    (63.0, 27.0),  # Balochistan ranges
    (66.5, 30.5),  # Sulaiman / Toba Kakar
    (70.0, 32.0),  # Waziristan and the western Indus rim
    (72.5, 34.0),  # Hazara and the Himalayan front
    (74.5, 35.2),  # Nanga Parbat
    (76.5, 35.8),  # K2 and the central Karakoram
]


def choose_labels(
    candidates: dict[int, list[dict]],
    scale: float,
    crop: Crop,
    normalized_height: int,
) -> list[dict]:
    """Place a few labels near high-ground areas that are visible on the map.

    Picking the first contour segments in drawing order clusters every label
    on the northern edge. Select the segment closest to each target region
    instead, then enforce spacing so labels do not collide.
    """
    def project(lon: float, lat: float) -> tuple[float, float]:
        x = (lon - crop.lon_min) / crop.lon_span * 10000
        y = (
            (gen_mercator(lat) - gen_mercator(crop.lat_max))
            / (gen_mercator(crop.lat_min) - gen_mercator(crop.lat_max))
            * normalized_height
        )
        return x, y

    targets = [project(lon, lat) for lon, lat in LABEL_TARGETS]
    chosen: list[dict] = []
    chosen_points: list[tuple[float, float]] = []

    for level in sorted(candidates):
        placed = 0
        for target_x, target_y in targets:
            if placed >= 3:
                break
            best: dict | None = None
            best_distance = 1e9
            for candidate in candidates[level]:
                x = candidate["x"] * scale
                y = candidate["y"] * scale
                distance = math.hypot(x - target_x, y - target_y)
                if distance < best_distance:
                    best_distance = distance
                    best = candidate
            if best is None or best_distance > 3200:
                continue

            x = best["x"] * scale
            y = best["y"] * scale
            if any(math.hypot(x - px, y - py) < 650 for px, py in chosen_points):
                continue
            chosen.append(best)
            chosen_points.append((x, y))
            placed += 1

    return [
        {
            "x": round(label["x"] * scale),
            "y": round(label["y"] * scale),
            "angle": label["angle"],
            "m": label["m"],
        }
        for label in chosen
    ]


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--width", type=int, default=OUTPUT_WIDTH)
    parser.add_argument("--contour-width", type=int, default=None)
    parser.add_argument("--zoom", type=int, default=TILE_ZOOM)
    parser.add_argument("--cache", type=Path, default=DEFAULT_CACHE)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    parser.add_argument("--preview", type=Path, default=None)
    parser.add_argument(
        "--bounds",
        default=",".join(str(value) for value in DEFAULT_BOUNDS.values()),
        help="minLon,maxLon,minLat,maxLat",
    )
    parser.add_argument("--prefix", default="pakistan")
    args = parser.parse_args()

    try:
        min_lon, max_lon, min_lat, max_lat = [float(value) for value in args.bounds.split(",")]
    except ValueError as error:
        parser.error(f"--bounds must be minLon,maxLon,minLat,maxLat: {error}")
    bounds = {
        "minLongitude": min_lon,
        "maxLongitude": max_lon,
        "minLatitude": min_lat,
        "maxLatitude": max_lat,
    }
    crop = Crop(
        lon_min=bounds["minLongitude"],
        lon_max=bounds["maxLongitude"],
        lat_min=bounds["minLatitude"],
        lat_max=bounds["maxLatitude"],
    )
    args.cache.mkdir(parents=True, exist_ok=True)
    args.out.mkdir(parents=True, exist_ok=True)

    dem_source, source_x, source_y = load_dem(crop, args.zoom, args.cache)

    terrain_dem = sample_crop(dem_source, source_x, source_y, crop, args.width, args.zoom)
    contour_width = args.contour_width or args.width
    print(f"Terrain grid {terrain_dem.shape[1]}x{terrain_dem.shape[0]}")
    image = render_terrain(terrain_dem, crop)
    image_path = args.out / f"{args.prefix}-terrain.jpg"
    image.save(image_path, quality=82, optimize=True, progressive=True)
    print(f"Wrote {image_path} ({image_path.stat().st_size / 1024 / 1024:.2f} MB)")

    contour_dem = terrain_dem if contour_width >= args.width else sample_crop(
        dem_source, source_x, source_y, crop, contour_width, args.zoom
    )
    paths, labels = extract_contours(contour_dem, contour_width, crop)
    points = sum(path["points"] for path in paths)
    contours = {
        "bounds": bounds,
        "intervalM": CONTOUR_INTERVAL_M,
        "width": 10000,
        "height": round(10000 * contour_dem.shape[0] / contour_dem.shape[1]),
        "levels": paths,
        "labels": labels,
    }
    contour_path = args.out / f"{args.prefix}-contours.json"
    contour_path.write_text(json.dumps(contours, separators=(",", ":")) + "\n")
    print(
        f"Wrote {contour_path} ({contour_path.stat().st_size / 1024 / 1024:.2f} MB, "
        f"{points} points, {len(labels)} labels)"
    )

    if args.preview:
        args.preview.parent.mkdir(parents=True, exist_ok=True)
        image.save(args.preview, quality=90)
        print(f"Preview {args.preview}")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        sys.exit(130)
