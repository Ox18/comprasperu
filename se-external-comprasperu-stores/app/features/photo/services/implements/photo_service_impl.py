import io
from urllib.parse import urlsplit

import httpx
from PIL import Image

from app.shared.config import PHOTO_HOSTS

MAX_BYTES = 8_000_000


class PhotoServiceImpl:
    async def jpeg(self, url: str) -> bytes | None:
        parts = urlsplit(url)
        if parts.scheme != "https" or parts.hostname not in PHOTO_HOSTS:
            return None
        try:
            async with httpx.AsyncClient(timeout=10, follow_redirects=False,
                                         headers={"user-agent": "Mozilla/5.0", "accept": "image/jpeg,image/png,image/webp,*/*"}) as client:
                r = await client.get(url)
            if r.status_code != 200 or len(r.content) > MAX_BYTES:
                return None
            img = Image.open(io.BytesIO(r.content)).convert("RGB")  # también WebP/PNG: Telegram recibe siempre JPEG
            img.thumbnail((1280, 1280))
            out = io.BytesIO()
            img.save(out, format="JPEG", quality=88)
            return out.getvalue()
        except Exception:
            return None
