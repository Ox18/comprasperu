from __future__ import annotations

from typing import Protocol

from app.shared.types import Filter, StoreItem


class StoreProvider(Protocol):
    """Cómo se lee una tienda. Hay una implementación por plataforma (VTEX, Falabella/Tottus, Ripley,
    Shopify, HTML) y cada una traduce el filtro al orden que usa la web de la tienda."""

    async def offers(self, store: str, filter: Filter, limit: int, page: int,
                     category: str | None = None) -> list[StoreItem]: ...

    async def product(self, store: str, external_id: str, url: str | None = None) -> StoreItem | None:
        """Por id; algunas tiendas (Ripley) necesitan el link."""
        ...

    async def categories(self, store: str) -> list[str]:
        """Rutas de categoría, para tiendas cuyos listados van siempre por categoría."""
        ...
