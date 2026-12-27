#!/usr/bin/env python3
"""1초 판결 (One-Sec Judge) — 스토어/PWA 에셋 생성기

만들어지는 파일
  store-assets/icon-512.png                512×512  Play 스토어 아이콘 (불투명)
  store-assets/apple-touch-icon-180.png    180×180  iOS 홈 화면 아이콘 (불투명)
  store-assets/feature-graphic-1024x500.png 1024×500 Play 스토어 그래픽 이미지
  www/icons/icon-512.png, icon-192.png, maskable-512.png, apple-touch-icon.png

디자인: 먹색(#171614) 바탕 위에 묵직한 저울 심볼.
  - 기둥·빔·접시 테두리: 크림(#F7F1E6)
  - 왼쪽 접시: A 선택 색(#FF5533) · 오른쪽 접시: B 선택 색(#0F8B78)
  - 꼭지: 골드(#E0A100)
AI 과잉 광택 없는 플랫(flat) 2색 + 크림 디자인. 4배 슈퍼샘플링으로 안티에일리어싱.

사용: python3 scripts/make-assets.py
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
WWW_ICONS = ROOT / "www" / "icons"
STORE = ROOT / "store-assets"

FONT_DIRS = [
    ROOT.parent / "_build" / "fonts",                 # revenue-kit/_build/fonts
    Path("/usr/share/fonts/pickle-hwp"),
    Path("/usr/share/fonts/truetype/noto"),
]

INK = (23, 22, 20)        # #171614
CREAM = (247, 241, 230)   # #F7F1E6
MUTED = (233, 225, 210)
CORAL = (255, 85, 51)     # #FF5533
TEAL = (15, 139, 120)     # #0F8B78
GOLD = (224, 161, 0)      # #E0A100
GOLD_SOFT = (51, 41, 18)
WHITE = (255, 255, 255)

S = 4  # supersample factor


def font(name, size):
    for d in FONT_DIRS:
        p = d / name
        if p.exists():
            return ImageFont.truetype(str(p), size)
    raise FileNotFoundError(name + " not found in " + ", ".join(str(d) for d in FONT_DIRS))


def sc(v):
    return int(round(v * S))


def draw_symbol(draw, ox=0.0, oy=0.0, s=S, color_body=CREAM):
    """512×512 좌표계 기준 저울 심볼을 (ox, oy) 오프셋으로 그린다. s=배율."""
    def X(v): return int(round((v + ox) * s))
    def Y(v): return int(round((v + oy) * s))
    def R(x0, y0, x1, y1, r, fill):
        draw.rounded_rectangle([X(x0), Y(y0), X(x1), Y(y1)], radius=int(round(r * s)), fill=fill)

    # 꼭지 (gold)
    draw.ellipse([X(236), Y(94), X(276), Y(134)], fill=GOLD)
    # 기둥
    R(247, 132, 265, 384, 9, color_body)
    # 받침 2단
    R(192, 376, 320, 400, 12, color_body)
    R(158, 398, 354, 422, 12, color_body)
    # 가로 빔 + 양끝 힌지
    R(102, 138, 410, 162, 12, color_body)
    draw.ellipse([X(99), Y(135), X(129), Y(165)], fill=color_body)
    draw.ellipse([X(383), Y(135), X(413), Y(165)], fill=color_body)

    # 사슬(줄) 4개 — 빔 끝 → 접시 테두리 양끝
    lw = max(1, int(round(9 * s)))
    chains = [
        ((114, 162), (56, 266)), ((114, 162), (172, 266)),
        ((398, 162), (340, 266)), ((398, 162), (456, 266)),
    ]
    for (x1, y1), (x2, y2) in chains:
        draw.line([(X(x1), Y(y1)), (X(x2), Y(y2))], fill=color_body, width=lw)
        rr = 4.5 * s
        for (cx, cy) in ((x1, y1), (x2, y2)):
            draw.ellipse([X(cx) - rr, Y(cy) - rr, X(cx) + rr, Y(cy) + rr], fill=color_body)

    # 접시(그릇): 반원 — 왼쪽 코랄, 오른쪽 틸
    for cx, col in ((114, CORAL), (398, TEAL)):
        r = 58
        draw.pieslice([X(cx - r), Y(266 - r), X(cx + r), Y(266 + r)], start=0, end=180, fill=col)
    # 접시 테두리(크림)
    R(50, 258, 178, 274, 8, color_body)
    R(334, 258, 462, 274, 8, color_body)


def render_master(size=512):
    """512×512 불투명 마스터 아이콘."""
    big = Image.new("RGB", (size * S, size * S), INK)
    d = ImageDraw.Draw(big)
    draw_symbol(d)
    return big.resize((size, size), Image.LANCZOS)


def render_maskable(size=512, scale=0.82):
    """적응형 아이콘용 — 심볼을 82%로 줄여 중앙에(안전 영역 확보), 배경은 꽉 채움."""
    layer = Image.new("RGBA", (size * S, size * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    draw_symbol(d)
    layer = layer.resize((size, size), Image.LANCZOS)

    sym = int(round(size * scale))
    sym_img = layer.resize((sym, sym), Image.LANCZOS)
    out = Image.new("RGB", (size, size), INK)
    off = (size - sym) // 2
    out.paste(sym_img, (off, off), sym_img)
    return out


def make_feature_graphic(w=1024, h=500):
    img = Image.new("RGB", (w, h), INK)
    d = ImageDraw.Draw(img)

    # ── 왼쪽: 타이틀 블록 ──────────────────────────────
    f_title = font("NotoSansKR-Black.ttf", 140)
    title = "1초 판결"
    tb = d.textbbox((0, 0), title, font=f_title)
    tw, th = tb[2] - tb[0], tb[3] - tb[1]
    print("title bbox", tw, th)
    d.text((62 - tb[0], 112 - tb[1]), title, font=f_title, fill=CREAM)

    # 골드 밑줄
    d.rounded_rectangle([68, 292, 176, 304], radius=6, fill=GOLD)

    f_sub = font("NotoSansKR-Bold.ttf", 42)
    sub = "고민은 올리고, 판결은 1초에"
    sb = d.textbbox((0, 0), sub, font=f_sub)
    print("subtitle bbox", sb[2] - sb[0], sb[3] - sb[1])
    d.text((66 - sb[0], 322 - sb[1]), sub, font=f_sub, fill=MUTED)

    # 배지: 판결 화면 광고 0개
    f_badge = font("NotoSansKR-Bold.ttf", 30)
    badge = "판결 화면 광고 0개"
    bb = d.textbbox((0, 0), badge, font=f_badge)
    bw, bh = bb[2] - bb[0], bb[3] - bb[1]
    pad_x, pad_y = 26, 15
    bx0, by0 = 66, 398
    bx1, by1 = bx0 + bw + pad_x * 2, by0 + bh + pad_y * 2
    d.rounded_rectangle([bx0, by0, bx1, by1], radius=(by1 - by0) // 2, fill=GOLD_SOFT, outline=GOLD, width=2)
    d.text((bx0 + pad_x - bb[0], by0 + pad_y - bb[1]), badge, font=f_badge, fill=GOLD)

    # ── 오른쪽: A / B 결과 타일 ────────────────────────
    tx0, tx1 = 712, 956
    tiles = [
        (74, 224, CORAL, "A", "63%"),
        (276, 426, TEAL, "B", "37%"),
    ]
    f_letter = font("NotoSansKR-Black.ttf", 88)
    f_pct = font("NotoSansKR-Black.ttf", 46)
    for y0, y1, col, letter, pct in tiles:
        d.rounded_rectangle([tx0, y0, tx1, y1], radius=30, fill=col)
        cy = (y0 + y1) // 2
        d.text((tx0 + 28, cy + 2), letter, font=f_letter, fill=WHITE, anchor="lm")
        d.text((tx1 - 26, cy + 4), pct, font=f_pct, fill=WHITE, anchor="rm")

    # VS 원형 배지
    cx, cy, r = (tx0 + tx1) // 2, 250, 24
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=INK, outline=GOLD, width=3)
    f_vs = font("NotoSansKR-Black.ttf", 18)
    d.text((cx, cy), "VS", font=f_vs, fill=GOLD, anchor="mm")

    return img


def main():
    WWW_ICONS.mkdir(parents=True, exist_ok=True)
    STORE.mkdir(parents=True, exist_ok=True)

    master = render_master(512)
    master.save(STORE / "icon-512.png", "PNG", optimize=True)
    master.save(WWW_ICONS / "icon-512.png", "PNG", optimize=True)

    master.resize((192, 192), Image.LANCZOS).save(WWW_ICONS / "icon-192.png", "PNG", optimize=True)

    maskable = render_maskable(512, 0.82)
    maskable.save(WWW_ICONS / "maskable-512.png", "PNG", optimize=True)

    touch = master.resize((180, 180), Image.LANCZOS)
    touch.save(STORE / "apple-touch-icon-180.png", "PNG", optimize=True)
    touch.save(WWW_ICONS / "apple-touch-icon.png", "PNG", optimize=True)

    fg = make_feature_graphic(1024, 500)
    fg.save(STORE / "feature-graphic-1024x500.png", "PNG", optimize=True)

    for p in [
        STORE / "icon-512.png",
        STORE / "apple-touch-icon-180.png",
        STORE / "feature-graphic-1024x500.png",
        WWW_ICONS / "icon-512.png",
        WWW_ICONS / "icon-192.png",
        WWW_ICONS / "maskable-512.png",
        WWW_ICONS / "apple-touch-icon.png",
    ]:
        with Image.open(p) as im:
            print(p.relative_to(ROOT), im.size, im.mode, p.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
