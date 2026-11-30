"""Una sola imagen para el resumen de Telegram: todo el top en una grilla de dos columnas, con el marco de Compras Perú
(fondo oscuro con brillos lima y dibujitos de etiquetas, bolsas y flechas; precio en lima; logo al pie)."""
import asyncio
import io
import random
import unicodedata
from functools import lru_cache
from pathlib import Path

import httpx
from PIL import Image, ImageDraw, ImageFilter, ImageFont

from app.features.summary_image.schemas import SummaryImageItem, SummaryImageRequest

W = 1080
COLS, GAP, SIDE = 2, 40, 56
TW = (W - 2 * SIDE - GAP) // COLS  # ancho de cada tarjeta
PH = 330                           # alto de la foto
TH = PH + 250                      # alto de la tarjeta
HEAD, FOOT = 250, 170

INK = (11, 11, 12)
BASE = (20, 23, 15)
GLOW = (40, 50, 16)
PAT = (70, 84, 34)
LIME = (198, 244, 50)
WHITE = (255, 255, 255)
MUTED = (161, 161, 170)
STORE = (82, 82, 91)
LINE = (235, 235, 238)
RED = (239, 68, 68)

FONTS = Path(__file__).resolve().parents[2] / "fonts"  # Roboto (Apache 2.0): con tildes y ñ


@lru_cache(maxsize=32)
def _font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FONTS / ("Roboto-Bold.ttf" if bold else "Roboto-Regular.ttf")), size)


def _soles(v: float) -> str:
    s = f"{v:,.2f}"
    return f"S/ {s[:-3] if s.endswith('.00') else s}"


def _wrap(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.FreeTypeFont, width: int, lines: int) -> list[str]:
    out: list[str] = []
    words = text.split()
    while words and len(out) < lines:
        line = words.pop(0)
        while words and draw.textlength(f"{line} {words[0]}", font=font) <= width:
            line = f"{line} {words.pop(0)}"
        out.append(line)
    if words and out:  # no entra todo: se corta la última línea con «…»
        last = out[-1]
        while last and draw.textlength(last + "…", font=font) > width:
            last = last[:-1]
        out[-1] = last.rstrip() + "…"
    return out


@lru_cache(maxsize=8)
def _icon(kind: str, s: int) -> Image.Image:
    """Dibujito de línea del fondo, en una capa transparente de s×s."""
    im = Image.new("RGBA", (s, s))
    d = ImageDraw.Draw(im)
    w, c = max(5, s // 14), PAT + (255,)
    if kind == "tag":
        d.rounded_rectangle((s * .12, s * .25, s * .88, s * .75), radius=s * .08, outline=c, width=w)
        d.ellipse((s * .2, s * .44, s * .3, s * .56), outline=c, width=w)
        d.text((s * .6, s * .5), "%", font=_font(int(s * .36), True), fill=c, anchor="mm")
    elif kind == "bag":
        d.rounded_rectangle((s * .18, s * .32, s * .82, s * .88), radius=s * .08, outline=c, width=w)
        d.arc((s * .33, s * .12, s * .67, s * .5), 180, 360, fill=c, width=w)
        d.text((s * .5, s * .62), "%", font=_font(int(s * .3), True), fill=c, anchor="mm")
    elif kind == "down":
        d.ellipse((s * .12, s * .12, s * .88, s * .88), outline=c, width=w)
        d.line((s * .36, s * .36, s * .64, s * .64), fill=c, width=w)
        d.line((s * .64, s * .4, s * .64, s * .64), fill=c, width=w)
        d.line((s * .4, s * .64, s * .64, s * .64), fill=c, width=w)
    elif kind == "spark":
        m, r = s / 2, s * .38
        d.polygon([(m, m - r), (m + r * .22, m - r * .22), (m + r, m), (m + r * .22, m + r * .22), (m, m + r),
                   (m - r * .22, m + r * .22), (m - r, m), (m - r * .22, m - r * .22)], outline=c, width=w)
    else:
        d.ellipse((s * .4, s * .4, s * .6, s * .6), fill=c)
    return im


def _background(h: int) -> Image.Image:
    # Brillos lima: se difuminan en chico y se agrandan (mucho más barato que difuminar la imagen completa).
    k = 8
    small = Image.new("RGB", (W // k, h // k), BASE)
    sd = ImageDraw.Draw(small)
    for i, y in enumerate(range(0, h, 900)):
        x0, x1 = (W * .05, W * .65) if i % 2 == 0 else (W * .35, W * .95)
        sd.ellipse((x0 / k, (y - 250) / k, x1 / k, (y + 450) / k), fill=GLOW)
    bg = small.filter(ImageFilter.GaussianBlur(170 / k)).resize((W, h), Image.BICUBIC)
    rnd = random.Random(7)  # mismo patrón siempre
    kinds = ["tag", "bag", "down", "spark", "dot"]
    for row in range(h // 210 + 1):
        for col in range(5):
            x = col * 230 + (115 if row % 2 else 0) - 40 + rnd.randint(-25, 25)
            y = row * 210 - 30 + rnd.randint(-25, 25)
            kind = kinds[(row * 5 + col * 3) % len(kinds)]
            s = rnd.choice([110, 130, 150]) if kind != "dot" else 60
            angle = rnd.randint(-25, 25)
            if y + s > h - 240 and 180 < x + s / 2 < W - 180:
                continue  # pie limpio para el logo
            ic = _icon(kind, s).rotate(angle, resample=Image.BICUBIC, expand=True)
            bg.paste(ic, (x, y), ic)
    return bg


def _wordmark(d: ImageDraw.ImageDraw, cx: float, y: float, size: int) -> None:
    """«c(o)mpras perú»: la «o» es el punto lima con la flecha que baja, como en la web."""
    b, r = _font(size, True), _font(size)
    total = d.textlength("c", font=b) + size * .62 + d.textlength("mpras", font=b) + d.textlength("perú", font=r)
    x = cx - total / 2
    d.text((x, y), "c", font=b, fill=WHITE, anchor="ls")
    x += d.textlength("c", font=b)
    ox, oy, rad = x + size * .31, y - size * .26, size * .29
    d.ellipse((ox - rad, oy - rad, ox + rad, oy + rad), fill=LIME)
    k, w = rad * .36, max(3, int(rad * .2))
    d.line((ox - k, oy - k, ox + k, oy + k), fill=INK, width=w)
    d.line((ox + k, oy - k * .5, ox + k, oy + k), fill=INK, width=w)
    d.line((ox - k * .5, oy + k, ox + k, oy + k), fill=INK, width=w)
    x += size * .62
    d.text((x, y), "mpras", font=b, fill=WHITE, anchor="ls")
    x += d.textlength("mpras", font=b)
    d.text((x, y), "perú", font=r, fill=(140, 140, 146), anchor="ls")


async def _photo(client: httpx.AsyncClient, url: str | None) -> Image.Image | None:
    if not url or not url.startswith("https://"):
        return None
    try:
        r = await client.get(url)
        r.raise_for_status()
        img = Image.open(io.BytesIO(r.content)).convert("RGBA")
        img.thumbnail((TW - 70, PH - 50), Image.LANCZOS)
        return img
    except Exception:  # sin foto queda la tarjeta en blanco; el resumen no falla por una imagen
        return None


class SummaryImageServiceImpl:
    async def render(self, req: SummaryImageRequest) -> bytes:
        async with httpx.AsyncClient(timeout=10, follow_redirects=True,
                                     headers={"user-agent": "Mozilla/5.0", "accept": "image/jpeg,image/png,image/webp,*/*"}) as client:
            photos = await asyncio.gather(*(_photo(client, it.image_url) for it in req.items))
        return await asyncio.to_thread(self._draw, req, photos)

    def _draw(self, req: SummaryImageRequest, photos: list[Image.Image | None]) -> bytes:
        rows = (len(req.items) + COLS - 1) // COLS
        h = HEAD + rows * TH + (rows - 1) * GAP + FOOT
        img = _background(h)
        d = ImageDraw.Draw(img)
        d.text((W / 2, 70), req.title, font=_font(72, True), fill=WHITE, anchor="mt")
        if req.subtitle:
            sf = _font(34)
            sw = d.textlength(req.subtitle, font=sf) + 48
            d.rounded_rectangle(((W - sw) / 2, 166, (W + sw) / 2, 222), radius=28, fill=LIME)
            d.text((W / 2, 194), req.subtitle, font=sf, fill=INK, anchor="mm")
        for i, (it, photo) in enumerate(zip(req.items, photos)):
            x = SIDE + (i % COLS) * (TW + GAP)
            y = HEAD + (i // COLS) * (TH + GAP)
            self._tile(img, d, x, y, i + 1, it, photo)
        _wordmark(d, W / 2, h - 80, 46)
        d.text((W / 2, h - 42), "compras-peru.pages.dev", font=_font(26), fill=MUTED, anchor="mm")
        out = io.BytesIO()
        img.save(out, format="PNG", optimize=True)
        return out.getvalue()

    @staticmethod
    def _tile(img: Image.Image, d: ImageDraw.ImageDraw, x: int, y: int, n: int, it: SummaryImageItem,
              photo: Image.Image | None) -> None:
        d.rounded_rectangle((x, y, x + TW, y + TH), radius=30, fill=WHITE)
        if photo:
            img.paste(photo, (x + (TW - photo.width) // 2, y + 25 + (PH - 50 - photo.height) // 2), photo)
        # puesto y sello de descuento
        d.ellipse((x + 18, y + 18, x + 74, y + 74), fill=INK)
        d.text((x + 46, y + 46), str(n), font=_font(32, True), fill=LIME, anchor="mm")
        bf = _font(36, True)
        badge = f"-{it.pct}%"
        bw = d.textlength(badge, font=bf) + 30
        d.rounded_rectangle((x + TW - 18 - bw, y + 20, x + TW - 18, y + 74), radius=27, fill=RED)
        d.text((x + TW - 18 - bw / 2, y + 47), badge, font=bf, fill=WHITE, anchor="mm")
        # nombre, precio en lima con el «antes» tachado, tienda
        ty, pad = y + PH + 8, 26
        d.line((x + pad, ty - 6, x + TW - pad, ty - 6), fill=LINE, width=2)
        tf = _font(30, True)
        title = unicodedata.normalize("NFC", it.title)  # algunas tiendas mandan tildes separadas (a + ´)
        for k, line in enumerate(_wrap(d, title, tf, TW - 2 * pad, 2)):
            d.text((x + pad, ty + 14 + k * 38), line, font=tf, fill=INK)
        py = ty + 108
        pf = _font(46, True)
        price = _soles(it.price)
        pw = d.textlength(price, font=pf) + 30
        d.rounded_rectangle((x + pad, py, x + pad + pw, py + 64), radius=16, fill=LIME)
        d.text((x + pad + pw / 2, py + 33), price, font=pf, fill=INK, anchor="mm")
        lf = _font(28)
        before = _soles(it.list_price)
        lx = x + pad + pw + 16
        if lx + d.textlength(before, font=lf) <= x + TW - pad:
            d.text((lx, py + 33), before, font=lf, fill=MUTED, anchor="lm")
            d.line((lx, py + 35, lx + d.textlength(before, font=lf), py + 35), fill=MUTED, width=2)
        d.text((x + pad, y + TH - 26), it.store, font=_font(28), fill=STORE, anchor="ls")
