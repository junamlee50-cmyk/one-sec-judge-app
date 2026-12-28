#!/usr/bin/env python3
"""1초 판결 (One-Sec Judge) — Android 런처 아이콘 생성기

만들어지는 파일 (android-assets/icons/ 아래, Capacitor android/ res 로 그대로 복사됨)
  mipmap-{mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/ic_launcher.png            (48/72/96/144/192)
  mipmap-{...}/ic_launcher_round.png                                 (원형 마스크)
  mipmap-{...}/ic_launcher_foreground.png                            (108dp 적응형 전경, 투명 배경)
  values/ic_launcher_background.xml                                  (먹색 #171614)

디자인은 scripts/make-assets.py 의 저울 심볼(draw_symbol)을 그대로 재사용한다.
적응형 아이콘 전경은 108dp 캔버스의 안전 영역(가운데 66dp) 안에 심볼이 들어오도록
512 좌표계 기준 배율 0.70 으로 줄여 중앙에 둔다(심볼 폭 ≈ 60.8dp < 66dp).

사용: python3 scripts/make-android-icons.py
"""
import importlib.util
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "android-assets" / "icons"

INK = (23, 22, 20)  # #171614

DENSITIES = {
    "mdpi": 1.0,
    "hdpi": 1.5,
    "xhdpi": 2.0,
    "xxhdpi": 3.0,
    "xxxhdpi": 4.0,
}
LEGACY_BASE = 48       # 48dp
FOREGROUND_BASE = 108  # 108dp adaptive foreground layer


def load_assets_module():
    spec = importlib.util.spec_from_file_location("make_assets", ROOT / "scripts" / "make-assets.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def render_foreground(assets, size_px):
    """투명 배경 위에 저울 심볼만, 108dp 안전 영역 안에 들어오도록 그린다."""
    S = assets.S
    canvas = 512 * S
    layer = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    scale = 0.70
    # (v + ox) * s 가 512 좌표계에서 중앙(256)에 오도록: (256 + ox) * s = 256
    s = S * scale
    ox = 256.0 / scale - 256.0
    assets.draw_symbol(d, ox=ox, oy=ox, s=s)
    return layer.resize((size_px, size_px), Image.LANCZOS)


def circle_mask(size):
    m = Image.new("L", (size * 4, size * 4), 0)
    d = ImageDraw.Draw(m)
    d.ellipse([0, 0, size * 4 - 1, size * 4 - 1], fill=255)
    return m.resize((size, size), Image.LANCZOS)


def main():
    assets = load_assets_module()
    master = assets.render_master(512).convert("RGBA")

    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "values").mkdir(parents=True, exist_ok=True)
    (OUT / "values" / "ic_launcher_background.xml").write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n'
        "<resources>\n"
        '    <color name="ic_launcher_background">#171614</color>\n'
        "</resources>\n",
        encoding="utf-8",
    )

    for name, scale in DENSITIES.items():
        d = OUT / ("mipmap-" + name)
        d.mkdir(parents=True, exist_ok=True)
        legacy_px = int(round(LEGACY_BASE * scale))
        fg_px = int(round(FOREGROUND_BASE * scale))

        legacy = master.resize((legacy_px, legacy_px), Image.LANCZOS)
        legacy.save(d / "ic_launcher.png", "PNG", optimize=True)

        rnd = Image.new("RGBA", (legacy_px, legacy_px), (0, 0, 0, 0))
        rnd.paste(legacy, (0, 0), circle_mask(legacy_px))
        rnd.save(d / "ic_launcher_round.png", "PNG", optimize=True)

        fg = render_foreground(assets, fg_px)
        fg.save(d / "ic_launcher_foreground.png", "PNG", optimize=True)

    for p in sorted(OUT.rglob("*")):
        if p.is_file() and p.suffix.lower() == ".png":
            with Image.open(p) as im:
                print(p.relative_to(ROOT), im.size, im.mode, p.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
