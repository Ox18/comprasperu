from typing import Protocol

from app.features.summary_image.schemas import SummaryImageRequest


class SummaryImageService(Protocol):
    async def render(self, req: SummaryImageRequest) -> bytes:
        """PNG con todo el top en una sola imagen: foto, título, precio, descuento y tienda, en orden."""
        ...
