#!/usr/bin/env python3
"""Génère l'icône (Android + Play Store), l'écran de démarrage et le visuel de fiche.
Usage : python3 tools/make-assets.py   (nécessite Pillow)"""
import glob, os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(ROOT, 'android/app/src/main/res')
OUT = os.path.join(ROOT, 'docs/store-assets')
TEAL = (15, 118, 110)
TEAL_DARK = (11, 90, 84)
WHITE = (255, 255, 255)
AMBER = (245, 180, 84)


def font(size):
    for p in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf'):
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def emblem(size, scale=1.0):
    """Document blanc + badge euro, sur fond transparent, contenu centré dans `size` px."""
    S = size * 4
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    w = S * 0.46 * scale
    h = w * 1.3
    x0 = (S - w) / 2 - S * 0.02 * scale
    y0 = (S - h) / 2 - S * 0.01 * scale
    fold = w * 0.3
    d.polygon([(x0, y0), (x0 + w - fold, y0), (x0 + w, y0 + fold), (x0 + w, y0 + h), (x0, y0 + h)], fill=WHITE)
    d.polygon([(x0 + w - fold, y0), (x0 + w, y0 + fold), (x0 + w - fold, y0 + fold)], fill=(205, 232, 229))
    for i, frac in enumerate((0.42, 0.56, 0.70)):
        lw = w * (0.62 if i < 2 else 0.4)
        ly = y0 + h * frac
        d.rounded_rectangle([x0 + w * 0.16, ly, x0 + w * 0.16 + lw, ly + h * 0.045], radius=h * 0.02, fill=TEAL)
    r = w * 0.27
    cx, cy = x0 + w * 0.92, y0 + h * 0.92
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=AMBER, outline=TEAL, width=int(S * 0.008 * scale))
    f = font(int(r * 1.35))
    d.text((cx, cy), '€', font=f, fill=(60, 40, 5), anchor='mm')
    return im.resize((size, size), Image.LANCZOS)


def squircle_icon(size, round_=False):
    S = size * 4
    bg = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(bg)
    grad = Image.new('RGBA', (S, S))
    gd = ImageDraw.Draw(grad)
    for y in range(S):
        t = y / S
        c = tuple(int(TEAL[i] * (1 - t) + TEAL_DARK[i] * t) for i in range(3)) + (255,)
        gd.line([(0, y), (S, y)], fill=c)
    mask = Image.new('L', (S, S), 0)
    md = ImageDraw.Draw(mask)
    if round_:
        md.ellipse([0, 0, S - 1, S - 1], fill=255)
    else:
        md.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.22), fill=255)
    bg.paste(grad, (0, 0), mask)
    bg = bg.resize((size, size), Image.LANCZOS)
    bg.alpha_composite(emblem(size, 0.95))
    return bg


def save(img, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path)


# --- Icônes Android ---
legacy = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
fg = {'mdpi': 108, 'hdpi': 162, 'xhdpi': 216, 'xxhdpi': 324, 'xxxhdpi': 432}
for dpi, px in legacy.items():
    save(squircle_icon(px), f'{RES}/mipmap-{dpi}/ic_launcher.png')
    save(squircle_icon(px, round_=True), f'{RES}/mipmap-{dpi}/ic_launcher_round.png')
for dpi, px in fg.items():
    # Zone sûre adaptative : le contenu tient dans les 66/108 centraux.
    save(emblem(px, 0.62 / 0.95 * 0.95), f'{RES}/mipmap-{dpi}/ic_launcher_foreground.png')
with open(f'{RES}/values/ic_launcher_background.xml', 'w') as f:
    f.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0F766E</color>\n</resources>\n')

# --- Écran de démarrage (fond uni + emblème) ---
for path in glob.glob(f'{RES}/drawable*/splash.png'):
    w, h = Image.open(path).size
    im = Image.new('RGB', (w, h), TEAL)
    e = emblem(int(min(w, h) * 0.34), 1.0)
    im.paste(e, ((w - e.width) // 2, (h - e.height) // 2), e)
    im.save(path)

# --- Play Store : icône 512 et visuel de présentation 1024x500 ---
save(squircle_icon(512), f'{OUT}/icon-512.png')
fgimg = Image.new('RGB', (1024, 500), (9, 52, 49))
d = ImageDraw.Draw(fgimg)
for y in range(500):
    t = y / 500
    c = tuple(int((9, 52, 49)[i] * (1 - t) + (6, 36, 34)[i] * t) for i in range(3))
    d.line([(0, y), (1024, y)], fill=c)
ic = squircle_icon(230)
fgimg.paste(ic, (80, 135), ic)
d.text((350, 165), 'MicroFacture', font=font(80), fill=WHITE)
d.text((354, 275), 'Devis et factures', font=font(34), fill=(214, 240, 237))
d.text((354, 320), 'pour micro-entrepreneurs', font=font(34), fill=(214, 240, 237))
fgimg.save(f'{OUT}/feature-graphic-1024x500.png')
# --- Icônes PWA (version web installable) ---
PUB = os.path.join(ROOT, 'public')
save(squircle_icon(192), f'{PUB}/icons/icon-192.png')
save(squircle_icon(512), f'{PUB}/icons/icon-512.png')
save(squircle_icon(180), f'{PUB}/icons/apple-touch-icon.png')
mask = Image.new('RGBA', (512, 512), TEAL + (255,))
mask.alpha_composite(emblem(512, 0.62))
save(mask, f'{PUB}/icons/maskable-512.png')
print('assets ok')
