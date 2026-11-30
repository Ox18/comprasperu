"""Una sola imagen para el resumen de Telegram (en vez de un álbum): cada producto en una fila, en el orden del top."""
import asyncio
import io
import unicodedata
from functools import lru_cache
from pathlib import Path

import httpx
from PIL import Image, ImageDraw, ImageFont

from app.features.summary_image.schemas import SummaryImageItem, SummaryImageRequest

W = 1080
HEADER = 150
ROW = 170
PHOTO = 140
PAD = 24
BG = (255, 255, 255)
INK = (24, 24, 27)
MUTED = (113, 113, 122)
LINE = (228, 228, 231)
RED = (220, 38, 38)
BAND = (24, 24, 27)


FONTS = Path(__file__).resolve().parents[2] / "fonts"  # Roboto (Apache 2.0): con tildes y ñ


@lru_cache(maxsize=32)
def _font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FONTS / ("Roboto-Bold.ttf" if bold else "Roboto-Regular.ttf")), size)


def _soles(v: float) -> str:
    return f"S/ {v:,.2f}"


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


async def _photo(client: httpx.AsyncClient, url: str | None) -> Image.Image | None:
    if not url or not url.startswith("https://"):
        return None
    try:
        r = await client.get(url)
        r.raise_for_status()
        img = Image.open(io.BytesIO(r.content)).convert("RGB")
        img.thumbnail((PHOTO, PHOTO))
        return img
    except Exception:  # sin foto se dibuja el recuadro vacío; el resumen no falla por una imagen
        return None


class SummaryImageServiceImpl:
    async def render(self, req: SummaryImageRequest) -> bytes:
        async with httpx.AsyncClient(timeout=10, follow_redirects=True,
                                     headers={"user-agent": "Mozilla/5.0", "accept": "image/jpeg,image/png,image/webp,*/*"}) as client:
            photos = await asyncio.gather(*(_photo(client, it.image_url) for it in req.items))

        img = Image.new("RGB", (W, HEADER + ROW * len(req.items)), BG)
        d = ImageDraw.Draw(img)
        d.rectangle((0, 0, W, HEADER), fill=BAND)
        d.text((PAD * 2, 30), req.title, font=_font(52, True), fill=(255, 255, 255))
        d.text((PAD * 2, 96), req.subtitle, font=_font(30), fill=(212, 212, 216))

        for i, (it, photo) in enumerate(zip(req.items, photos)):
            self._row(img, d, HEADER + ROW * i, i + 1, it, photo)
        out = io.BytesIO()
        img.save(out, format="PNG", optimize=True)
        return out.getvalue()

    @staticmethod
    def _row(img: Image.Image, d: ImageDraw.ImageDraw, y: int, n: int, it: SummaryImageItem, photo: Image.Image | None) -> None:
        if n > 1:
            d.line((PAD, y, W - PAD, y), fill=LINE, width=2)
        d.text((PAD + 22, y + ROW // 2), str(n), font=_font(40), fill=MUTED, anchor="mm")
        px, py = PAD + 56, y + (ROW - PHOTO) // 2
        d.rounded_rectangle((px, py, px + PHOTO, py + PHOTO), radius=12, outline=LINE, width=2)
        if photo:
            img.paste(photo, (px + (PHOTO - photo.width) // 2, py + (PHOTO - photo.height) // 2))

        x = px + PHOTO + 28
        badge = f"-{it.pct}%"
        bf = _font(36, True)
        bw = int(d.textlength(badge, font=bf)) + 28
        d.rounded_rectangle((W - PAD - bw, y + 22, W - PAD, y + 74), radius=10, fill=RED)
        d.text((W - PAD - bw / 2, y + 48), badge, font=bf, fill=(255, 255, 255), anchor="mm")

        tf = _font(30)
        title = unicodedata.normalize("NFC", it.title)  # algunas tiendas mandan tildes separadas (a + ´)
        for k, line in enumerate(_wrap(d, title, tf, W - PAD - bw - 20 - x, 2)):
            d.text((x, y + 20 + k * 36), line, font=tf, fill=INK)
        pf = _font(40, True)
        price = _soles(it.price)
        d.text((x, y + 96), price, font=pf, fill=RED)
        lx = x + d.textlength(price, font=pf) + 18
        lf = _font(28)
        before = _soles(it.list_price)
        d.text((lx, y + 106), before, font=lf, fill=MUTED)
        lw = d.textlength(before, font=lf)
        d.line((lx, y + 122, lx + lw, y + 122), fill=MUTED, width=2)
        d.text((W - PAD, y + 130), it.store, font=_font(28), fill=MUTED, anchor="rs")
