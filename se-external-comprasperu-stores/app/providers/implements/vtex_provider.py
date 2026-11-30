"""Tiendas VTEX: la API pública de catálogo ya ordena como la web de la tienda.

  descuento     → OrderByBestDiscountDESC     menor-precio → OrderByPriceASC
  mayor-precio  → OrderByPriceDESC            nuevos       → OrderByReleaseDateDESC
  recomendados  → OrderByTopSaleDESC (más vendidos)
VTEX entrega como máximo 50 por consulta y hasta el producto 2,500.
"""
from __future__ import annotations

from urllib.parse import quote

from app.providers.mappers.vtex_mapper import to_store_item
from app.shared.http import StoreHttpError, client_for
from app.shared.stores import StoreConfig
from app.shared.types import Filter, StoreItem

ORDER = {
    Filter.descuento: "OrderByBestDiscountDESC",
    Filter.menor_precio: "OrderByPriceASC",
    Filter.mayor_precio: "OrderByPriceDESC",
    Filter.nuevos: "OrderByReleaseDateDESC",
    Filter.recomendados: "OrderByTopSaleDESC",
}
SEARCH = "/api/catalog_system/pub/products/search"
MAX_PAGE_SIZE = 50
MAX_FROM = 2500


class VtexProvider:
    def __init__(self, store: StoreConfig):
        self.store = store

    async def offers(self, store: str, filter: Filter, limit: int, page: int,
                     category: str | None = None) -> list[StoreItem]:
        size = min(limit, MAX_PAGE_SIZE)
        start = (page - 1) * size
        if start >= MAX_FROM:
            return []
        params = {"O": ORDER[filter], "_from": start, "_to": min(start + size, MAX_FROM) - 1}
        return await self._search(params)

    async def search(self, store: str, query: str, limit: int) -> list[StoreItem]:
        """Búsqueda por texto (ft), en el orden de relevancia de la tienda."""
        # VTEX responde 400 si el espacio va como «+» (así lo manda httpx): el texto va en la URL con %20.
        # Todo en la URL: si además se pasan params, httpx reemplaza la query y se pierde ft.
        path = f"{SEARCH}?ft={quote(query, safe='')}&_from=0&_to={min(limit, MAX_PAGE_SIZE) - 1}"
        return await self._search(None, path)

    async def product(self, store: str, external_id: str, url: str | None = None) -> StoreItem | None:
        items = await self._search({"fq": f"productId:{external_id}"})
        return items[0] if items else None

    async def _search(self, params: dict | None, path: str = SEARCH) -> list[StoreItem]:
        async with client_for(self.store.base_url) as client:
            r = await client.get(path, params=params)
        if r.status_code not in (200, 206):  # 206 Partial Content es normal en esta API
            raise StoreHttpError(r.status_code, r.text[:200])
        data = r.json()
        if not isinstance(data, list):
            return []
        return [i for i in (to_store_item(raw, self.store) for raw in data) if i]

    async def categories(self, store: str) -> list[str]:
        return []  # VTEX se lee completa ordenada: no hace falta categoría
