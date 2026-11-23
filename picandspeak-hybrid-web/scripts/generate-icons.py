"""Generate app icons with the main sticker scaled per platform.

- Web/PWA: larger sticker (~75%) so it reads clearly on home screens.
- Android: ~66% safe zone for adaptive / round masks.
"""

from __future__ import annotations

from collections import deque
from pathlib import Path

from PIL import Image


BASE = Path(__file__).resolve().parents[1]
ORIGINAL = BASE / "assets" / "app-icon-original.png"
WEB_CONTENT_RATIO = 0.75
ANDROID_CONTENT_RATIO = 0.66
WHITE_THRESHOLD = 242


def center_crop_square(image: Image.Image) -> Image.Image:
    side = min(image.width, image.height)
    left = (image.width - side) // 2
    top = (image.height - side) // 2
    return image.crop((left, top, left + side, top + side))


def is_near_white(color: tuple[int, ...], threshold: int = WHITE_THRESHOLD) -> bool:
    r, g, b, a = color[0], color[1], color[2], color[3] if len(color) > 3 else 255
    return a < 10 or (r >= threshold and g >= threshold and b >= threshold)


def edge_connected_whites(image: Image.Image) -> list[list[bool]]:
    """Flood-fill near-white pixels connected to the canvas edge (corner padding)."""
    rgba = image.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    visited = [[False] * w for _ in range(h)]
    queue: deque[tuple[int, int]] = deque()

    def try_enqueue(x: int, y: int) -> None:
        if x < 0 or y < 0 or x >= w or y >= h or visited[y][x]:
            return
        if not is_near_white(px[x, y]):
            return
        visited[y][x] = True
        queue.append((x, y))

    for x in range(w):
        try_enqueue(x, 0)
        try_enqueue(x, h - 1)
    for y in range(h):
        try_enqueue(0, y)
        try_enqueue(w - 1, y)

    while queue:
        x, y = queue.popleft()
        try_enqueue(x - 1, y)
        try_enqueue(x + 1, y)
        try_enqueue(x, y - 1)
        try_enqueue(x, y + 1)

    return visited


def sticker_bbox(image: Image.Image) -> tuple[int, int, int, int]:
    """Bounding box of the main sticker (inner white outline + nearby dark hair)."""
    rgba = image.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    edge_white = edge_connected_whites(rgba)

    xs: list[int] = []
    ys: list[int] = []
    for y in range(h):
        for x in range(w):
            if edge_white[y][x]:
                continue
            r, g, b, a = px[x, y]
            if a < 200:
                continue
            if r >= 245 and g >= 245 and b >= 245:
                xs.append(x)
                ys.append(y)

    if not xs:
        return 0, 0, w, h

    pad = 4
    min_x = max(0, min(xs) - pad)
    max_x = min(w - 1, max(xs) + pad)
    min_y = max(0, min(ys) - pad)
    max_y = min(h - 1, max(ys) + pad)

    for y in range(max(0, min_y - 24), min(h, max_y + 25)):
        for x in range(max(0, min_x - 24), min(w, max_x + 25)):
            r, g, b, a = px[x, y]
            if a < 200:
                continue
            if r < 140 and g < 120 and b < 110:
                min_x = min(min_x, x)
                max_x = max(max_x, x)
                min_y = min(min_y, y)
                max_y = max(max_y, y)

    return min_x, min_y, max_x + 1, max_y + 1


def sample_gradient_stops(
    image: Image.Image,
) -> tuple[tuple[int, int, int], tuple[int, int, int]]:
    px = image.load()
    w, h = image.size

    def find(y_start: int, y_end: int, step: int) -> tuple[int, int, int]:
        for y in range(y_start, y_end, step):
            for x in (20, 30, 40, w - 40, w - 30, w - 20):
                c = px[x, y]
                if not is_near_white(c, 235):
                    return c[0], c[1], c[2]
        return (252, 211, 157) if y_start < h // 2 else (175, 223, 211)

    return find(0, h // 3, 1), find(h - 1, 2 * h // 3, -1)


def fill_edge_whites(image: Image.Image) -> Image.Image:
    """Replace rounded-corner white margins with the vertical gradient."""
    img = image.convert("RGBA")
    w, h = img.size
    px = img.load()
    top_c, bottom_c = sample_gradient_stops(img)
    edge_white = edge_connected_whites(img)

    for y in range(h):
        t = y / max(h - 1, 1)
        fill = (
            int(top_c[0] * (1 - t) + bottom_c[0] * t),
            int(top_c[1] * (1 - t) + bottom_c[1] * t),
            int(top_c[2] * (1 - t) + bottom_c[2] * t),
            255,
        )
        for x in range(w):
            if edge_white[y][x]:
                px[x, y] = fill
    return img


def scale_content_to_ratio(image: Image.Image, ratio: float) -> Image.Image:
    """Zoom so the sticker's max side becomes `ratio` of the canvas."""
    filled = fill_edge_whites(image)
    w, h = filled.size
    box = sticker_bbox(filled)
    sticker_side = max(box[2] - box[0], box[3] - box[1])
    current_ratio = sticker_side / w
    if current_ratio <= 0:
        return filled

    # Zoom > 1 enlarges sticker; < 1 shrinks it (with gradient padding via canvas).
    zoom = ratio / current_ratio
    if abs(zoom - 1.0) < 0.01:
        return filled

    if zoom >= 1.0:
        crop_side = max(1, int(round(w / zoom)))
        left = (w - crop_side) // 2
        top = (h - crop_side) // 2
        cropped = filled.crop((left, top, left + crop_side, top + crop_side))
        return cropped.resize((w, h), Image.Resampling.LANCZOS)

    # Shrink: draw scaled image centered on gradient canvas.
    top_c, bottom_c = sample_gradient_stops(filled)
    canvas = Image.new("RGBA", (w, h))
    px = canvas.load()
    for y in range(h):
        t = y / max(h - 1, 1)
        color = (
            int(top_c[0] * (1 - t) + bottom_c[0] * t),
            int(top_c[1] * (1 - t) + bottom_c[1] * t),
            int(top_c[2] * (1 - t) + bottom_c[2] * t),
            255,
        )
        for x in range(w):
            px[x, y] = color
    nw = max(1, int(round(w * zoom)))
    nh = max(1, int(round(h * zoom)))
    scaled = filled.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas.paste(scaled, ((w - nw) // 2, (h - nh) // 2), scaled)
    return canvas


def compose_icon(source: Image.Image, size: int, ratio: float) -> Image.Image:
    square = center_crop_square(source.convert("RGBA"))
    work = square.resize((1024, 1024), Image.Resampling.LANCZOS)
    composed = scale_content_to_ratio(work, ratio)
    if size != 1024:
        composed = composed.resize((size, size), Image.Resampling.LANCZOS)
    return composed.convert("RGB")


def save_icon(source: Image.Image, dest: Path, size: int, ratio: float) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    compose_icon(source, size, ratio).save(dest, format="PNG")


def main() -> None:
    if not ORIGINAL.exists():
        raise SystemExit(f"Missing icon source: {ORIGINAL}")
    source = Image.open(ORIGINAL)

    work = center_crop_square(source.convert("RGBA")).resize((1024, 1024), Image.Resampling.LANCZOS)
    filled = fill_edge_whites(work)
    box = sticker_bbox(filled)
    before = max(box[2] - box[0], box[3] - box[1]) / 1024

    web_targets = {
        BASE / "public" / "app-icon.png": 128,
        BASE / "public" / "apple-touch-icon.png": 180,
        BASE / "public" / "pwa-192x192.png": 192,
        BASE / "public" / "pwa-512x512.png": 512,
    }
    for path, size in web_targets.items():
        save_icon(source, path, size, WEB_CONTENT_RATIO)

    android_sizes = {
        "mipmap-mdpi": (48, 108),
        "mipmap-hdpi": (72, 162),
        "mipmap-xhdpi": (96, 216),
        "mipmap-xxhdpi": (144, 324),
        "mipmap-xxxhdpi": (192, 432),
    }
    for folder, (launcher, foreground) in android_sizes.items():
        res = BASE / "android" / "app" / "src" / "main" / "res" / folder
        save_icon(source, res / "ic_launcher.png", launcher, ANDROID_CONTENT_RATIO)
        save_icon(source, res / "ic_launcher_round.png", launcher, ANDROID_CONTENT_RATIO)
        save_icon(source, res / "ic_launcher_foreground.png", foreground, ANDROID_CONTENT_RATIO)

    web_img = scale_content_to_ratio(filled, WEB_CONTENT_RATIO)
    web_box = sticker_bbox(web_img)
    web_after = max(web_box[2] - web_box[0], web_box[3] - web_box[1]) / 1024
    android_img = scale_content_to_ratio(filled, ANDROID_CONTENT_RATIO)
    android_box = sticker_bbox(android_img)
    android_after = max(android_box[2] - android_box[0], android_box[3] - android_box[1]) / 1024
    print(f"Source sticker: {before:.1%}")
    print(f"Web/PWA: {web_after:.1%} (target {WEB_CONTENT_RATIO:.0%})")
    print(f"Android: {android_after:.1%} (target {ANDROID_CONTENT_RATIO:.0%})")
    print("Icons generated")


if __name__ == "__main__":
    main()
