from typing import Protocol


class PhotoService(Protocol):
    async def jpeg(self, url: str) -> bytes | None:
        """La foto de la tienda en JPEG (máx. 1280 px), o None si el dominio no está permitido o no se pudo bajar."""
        ...
