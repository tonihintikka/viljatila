#!/usr/bin/env python3
"""Generate crisp PNG icons for the Viljatila PWA without external image assets."""

from __future__ import annotations

import struct
import zlib
from pathlib import Path


def write_png(path: Path, width: int, height: int, pixel) -> None:
    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    raw = bytearray()
    for y in range(height):
        raw.append(0)
        for x in range(width):
            raw.extend(pixel(x, y, width, height))
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")
    path.write_bytes(png)


def lerp(a: int, b: int, t: float) -> int:
    return int(a + (b - a) * t)


def icon_pixel(x: int, y: int, w: int, h: int) -> tuple[int, int, int, int]:
    nx = x / (w - 1)
    ny = y / (h - 1)
    r, g, b = 61, 122, 50
    # sky band
    if ny < 0.38:
        t = ny / 0.38
        r, g, b = lerp(126, 90, t), lerp(196, 168, t), lerp(232, 92, t)
    # field
    if ny >= 0.42:
        shade = 0.9 + 0.1 * ((x * 13 + y * 7) % 9) / 9
        r, g, b = int(52 * shade), int(118 * shade), int(46 * shade)
    # barn body
    if 0.28 * w < x < 0.72 * w and 0.46 * h < y < 0.78 * h:
        r, g, b = 180, 51, 42
    # barn roof
    roof_top = 0.30 * h
    roof_bot = 0.48 * h
    if roof_top < y < roof_bot:
        t = (y - roof_top) / (roof_bot - roof_top)
        half = 0.08 * w + t * 0.18 * w
        if abs(x - 0.5 * w) < half:
            r, g, b = 92, 48, 32
    # door
    if 0.44 * w < x < 0.56 * w and 0.58 * h < y < 0.78 * h:
        r, g, b = 245, 236, 210
    # wheat stalks
    for i, sx in enumerate((0.16, 0.22, 0.78, 0.84)):
        stem_x = sx * w
        if abs(x - stem_x) < 0.012 * w and 0.50 * h < y < 0.86 * h:
            r, g, b = 90, 150, 48
        head_y = 0.50 * h + (i % 2) * 0.03 * h
        if (x - stem_x) ** 2 / (0.03 * w) ** 2 + (y - head_y) ** 2 / (0.05 * h) ** 2 < 1:
            r, g, b = 232, 196, 58
    return (r, g, b, 255)


def main() -> None:
    out = Path(__file__).resolve().parents[1] / "public" / "icons"
    out.mkdir(parents=True, exist_ok=True)
    write_png(out / "icon-192.png", 192, 192, icon_pixel)
    write_png(out / "icon-512.png", 512, 512, icon_pixel)
    write_png(out / "apple-touch-icon.png", 180, 180, icon_pixel)
    print(f"Wrote icons to {out}")


if __name__ == "__main__":
    main()
