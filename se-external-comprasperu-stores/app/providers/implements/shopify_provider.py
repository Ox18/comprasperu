"""Tiendas Shopify (Vans, Columbia, Hush Puppies, Viale, Dunkelvolk, Oakley).

/products.json entrega el catálogo completo, 250 por página (4–7 páginas por tienda), pero sin orden: el filtro se
aplica dentro de cada página (descuento, menor precio, mayor precio; nuevos = por fecha de publicación).
Se lee con el curl del sistema: Shopify responde 429 a httpx.
/producto usa el link guardado (/products/{handle}.json).
"""
from __future__ import annotations

import json
from urllib.parse import parse_qs, urlsplit

from app.providers.mappers.shopify_mapper import to_store_item
from app.shared.http import StoreHttpError, curl_get
from app.shared.stores import StoreConfig
from app.shared.types import Filter, StoreItem

PAGE_SIZE = 250


def _discount(i: StoreItem) -> float:
    return 1 - i.price / i.list_price if i.list_price else 0.0


class ShopifyProvider:
    def __init__(self, store: StoreConfig):
        self.store = store

    async def offers(self, store: str, filter: Filter, limit: int, page: int,
                     category: str | None = None) -> list[StoreItem]:
        body = await curl_get(f"{self.store.base_url}/products.json?limit={PAGE_SIZE}&page={page}")
        raws = json.loads(body).get("products") or []
        if filter is Filter.nuevos:
            raws.sort(key=lambda r: r.get("published_at") or "", reverse=True)
        items = [i for i in (to_store_item(r, self.store) for r in raws) if i]
        if filter is Filter.descuento:
            items.sort(key=_discount, reverse=True)
        elif filter is Filter.menor_precio:
            items.sort(key=lambda i: i.price)
        elif filter is Filter.mayor_precio:
            items.sort(key=lambda i: i.price, reverse=True)
        return items[:limit]

    async def product(self, store: str, external_id: str, url: str | None = None) -> StoreItem | None:
        if not url:
            raise StoreHttpError(400, f"{store}: indica url (Shopify busca por el link del producto)")
        parts = urlsplit(url)
        variant = (parse_qs(parts.query).get("variant") or [None])[0]
        raw = json.loads(await curl_get(f"{self.store.base_url}{parts.path.rstrip('/')}.json")).get("product")
        return to_store_item(raw, self.store, variant) if raw else None

    async def categories(self, store: str) -> list[str]:
        return []
