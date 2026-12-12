#!/usr/bin/env python3
"""Generate app icon, adaptive icon, splash and favicon assets.

The mark is an antenna with radiating signal arcs: simple enough to stay legible
at small sizes and independent of any PARS trademarks.

Run with: python3 scripts/generate-icons.py
"""
from __future__ import annotations

import math
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
IMAGES = ROOT / "assets/images"
SCALE = 4
SIZE = 1024


def make_background(size: int) -> Image.Image:
    image = Image.new("RGB", (size, size), "#0B6B4F")
    pixels = image.load()
    centre = size / 2
    for y in range(size):
        for x in range(size):
            distance = math.hypot(x - centre, y - centre) / centre
            blend = max(0.0, min(1.0, 1.0 - distance))
            r = int(11 + 14 * blend)
            g = int(107 + 35 * blend)
            b = int(79 + 24 * blend)
            pixels[x, y] = (r, g, b)
    return image


def draw_mark(draw: ImageDraw.ImageDraw, size: int, colour: str) -> None:
    centre_x = size / 2
    mast_top = size * 0.28
    mast_bottom = size * 0.72

    draw.rounded_rectangle(
        [centre_x - size * 0.026, mast_top, centre_x + size * 0.026, mast_bottom],
        radius=size * 0.026,
        fill=colour,
    )

    base_y = mast_bottom
    draw.polygon(
        [
            (centre_x - size * 0.12, base_y + size * 0.075),
            (centre_x - size * 0.075, base_y + size * 0.075),
            (centre_x - size * 0.02, base_y - size * 0.01),
            (centre_x + size * 0.02, base_y - size * 0.01),
            (centre_x + size * 0.075, base_y + size * 0.075),
            (centre_x + size * 0.12, base_y + size * 0.075),
            (centre_x, base_y - size * 0.05),
        ],
        fill=colour,
    )

    arc_centre_y = size * 0.52
    stroke = max(2, int(size * 0.026))
    for index, radius in enumerate((size * 0.13, size * 0.21, size * 0.29), start=1):
        width = int(stroke * (1.1 - index * 0.18))
        draw.arc(
            [
                centre_x - radius,
                arc_centre_y - radius,
                centre_x + radius,
                arc_centre_y + radius,
            ],
            start=-62,
            end=62,
            fill=colour,
            width=width,
        )
        draw.arc(
            [
                centre_x - radius,
                arc_centre_y - radius,
                centre_x + radius,
                arc_centre_y + radius,
            ],
            start=118,
            end=242,
            fill=colour,
            width=width,
        )

    dot_radius = size * 0.035
    draw.ellipse(
        [
            centre_x - dot_radius,
            size * 0.20 - dot_radius,
            centre_x + dot_radius,
            size * 0.20 + dot_radius,
        ],
        fill=colour,
    )


def render_mark(size: int, background: bool, mark_scale: float = 1.0) -> Image.Image:
    canvas_size = size * SCALE
    if background:
        canvas = make_background(canvas_size)
        draw = ImageDraw.Draw(canvas)
        draw_mark(draw, canvas_size, "#FFFFFF")
        return canvas.resize((size, size), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
    glyph_size = int(canvas_size * mark_scale)
    glyph = Image.new("RGBA", (glyph_size, glyph_size), (0, 0, 0, 0))
    draw_mark(ImageDraw.Draw(glyph), glyph_size, "#FFFFFF")
    offset = (canvas_size - glyph_size) // 2
    canvas.alpha_composite(glyph, (offset, offset))
    return canvas.resize((size, size), Image.Resampling.LANCZOS)


def main() -> None:
    IMAGES.mkdir(parents=True, exist_ok=True)

    render_mark(1024, background=True).save(IMAGES / "icon.png")
    render_mark(1024, background=False, mark_scale=0.72).save(
        IMAGES / "android-icon-foreground.png"
    )
    make_background(1024).save(IMAGES / "android-icon-background.png")
    render_mark(1024, background=False, mark_scale=0.72).save(
        IMAGES / "android-icon-monochrome.png"
    )
    render_mark(512, background=False, mark_scale=0.86).save(IMAGES / "splash-icon.png")
    render_mark(64, background=True).save(IMAGES / "favicon.png")

    print("Generated icon, adaptive icon, splash and favicon assets in", IMAGES)


if __name__ == "__main__":
    main()
