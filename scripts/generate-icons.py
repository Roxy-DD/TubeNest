"""Generate the TubeNest extension icon and a preview sheet.

Run with the bundled Python (requires Pillow + numpy):
    python scripts/generate-icons.py
"""

from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter


ROOT = Path(__file__).resolve().parent.parent
ICONS = ROOT / "extension" / "icons"
PREVIEWS = ROOT / "previews"
S = 4
SIZE = 512
W = SIZE * S


def px(value: float) -> int:
    return round(value * S)


def rounded_mask(box, radius: float) -> Image.Image:
    mask = Image.new("L", (W, W), 0)
    draw = ImageDraw.Draw(mask)
    draw.rounded_rectangle(tuple(px(v) for v in box), radius=px(radius), fill=255)
    return mask


def folder_mask(dx: int = 0, dy: int = 0) -> Image.Image:
    tab = rounded_mask((96 + dx, 148 + dy, 264 + dx, 286 + dy), 40)
    body = rounded_mask((96 + dx, 194 + dy, 416 + dx, 420 + dy), 46)
    return ImageChops.lighter(tab, body)


def build_master() -> Image.Image:
    # Diagonal red gradient with a soft top-left glow.
    yy, xx = np.mgrid[0:W, 0:W].astype(np.float32) / (W - 1)
    t = np.clip((xx * 0.62 + yy * 0.38), 0, 1)
    top = np.array([255, 74, 86], dtype=np.float32)
    bottom = np.array([190, 0, 44], dtype=np.float32)
    rgb = top[None, None, :] * (1 - t[..., None]) + bottom[None, None, :] * t[..., None]
    glow = np.clip(1 - np.sqrt((xx - 0.18) ** 2 + (yy - 0.10) ** 2) / 0.72, 0, 1) ** 2
    rgb = rgb + (255 - rgb) * (glow[..., None] * 0.24)
    rgb = rgb * (1 - np.clip((xx + yy - 1.15) * 0.45, 0, 0.16))[..., None]
    bg_mask = rounded_mask((20, 20, 492, 492), 118)
    bg = np.zeros((W, W, 4), dtype=np.uint8)
    bg[..., :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    bg[..., 3] = np.array(bg_mask)
    canvas = Image.fromarray(bg, "RGBA")

    # Subtle inner rim.
    rim = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    rim_draw = ImageDraw.Draw(rim)
    rim_draw.rounded_rectangle(
        (px(27), px(27), px(485), px(485)),
        radius=px(112),
        outline=(255, 255, 255, 40),
        width=px(2.5),
    )
    canvas = Image.alpha_composite(canvas, rim)

    # Two nested folder layers behind the main folder.
    for dx, dy, alpha in ((36, -34, 66), (18, -17, 118)):
        layer = Image.new("RGBA", (W, W), (255, 255, 255, 0))
        layer.putalpha(folder_mask(dx, dy).point(lambda value: round(value * alpha / 255)))
        canvas = Image.alpha_composite(canvas, layer)

    # Soft shadow under the front folder.
    front = folder_mask()
    shadow_mask = front.filter(ImageFilter.GaussianBlur(px(12)))
    shadow = Image.new("RGBA", (W, W), (70, 0, 16, 0))
    shadow.putalpha(shadow_mask.point(lambda value: round(value * 0.30)))
    shadow = ImageChops.offset(shadow, 0, px(12))
    canvas = Image.alpha_composite(canvas, shadow)

    # Play triangle is cut out of the white folder, revealing the red gradient.
    triangle = Image.new("L", (W, W), 0)
    ImageDraw.Draw(triangle).polygon(
        [(px(224), px(238)), (px(224), px(382)), (px(360), px(310))],
        fill=255,
    )
    front_alpha = ImageChops.subtract(front, triangle)

    # Slightly warm white gradient on the folder surface.
    yy_white = np.linspace(0, 1, W, dtype=np.float32)[:, None]
    white = np.empty((W, W, 4), dtype=np.uint8)
    white[..., 0] = 255
    white[..., 1] = np.clip(255 - yy_white * 10, 0, 255).astype(np.uint8)
    white[..., 2] = np.clip(255 - yy_white * 14, 0, 255).astype(np.uint8)
    white[..., 3] = np.array(front_alpha)
    canvas = Image.alpha_composite(canvas, Image.fromarray(white, "RGBA"))
    return canvas


def main() -> None:
    ICONS.mkdir(parents=True, exist_ok=True)
    PREVIEWS.mkdir(parents=True, exist_ok=True)
    master = build_master()
    for size in (128, 48, 16):
        master.resize((size, size), Image.Resampling.LANCZOS).save(ICONS / f"icon{size}.png")
    icon512 = master.resize((512, 512), Image.Resampling.LANCZOS)

    # Preview sheet on light and dark backgrounds.
    sheet = Image.new("RGBA", (1280, 760), "#ffffff")
    draw = ImageDraw.Draw(sheet)
    draw.rectangle((0, 0, 640, 760), fill="#ffffff")
    draw.rectangle((640, 0, 1280, 760), fill="#0f0f0f")
    for offset, bg in ((0, "#ffffff"), (640, "#0f0f0f")):
        big = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
        big.alpha_composite(icon512)
        sheet.alpha_composite(big, (offset + 64, 58))
        x = offset + 64
        y = 610
        for size in (128, 64, 48, 32, 16):
            icon = master.resize((size, size), Image.Resampling.LANCZOS)
            sheet.alpha_composite(icon, (x, y + (128 - size) // 2))
            x += size + 28
    sheet.convert("RGB").save(PREVIEWS / "icon-preview.png")
    print("icons generated:", ", ".join(f"icon{size}.png" for size in (128, 48, 16)))
    print("preview:", PREVIEWS / "icon-preview.png")


if __name__ == "__main__":
    main()
