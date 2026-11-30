"""Tiendas Shopify (Vans, Columbia, Hush Puppies, Viale, Dunkelvolk, Oakley).

/products.json entrega el catálogo completo, 250 por página (4–7 páginas por tienda), pero sin orden: el filtro se
aplica dentro de cada página (descuento, menor precio, mayor precio; nuevos = por fecha de publicación).
Se lee con el curl del sistema: Shopify responde 429 a httpx.
/producto usa el link guardado (/products/{handle}.json).
"""
from __future__ import annotations

import json
from urllib.parse import parse_qs, quote, urlsplit

from app.providers.mappers.shopify_mapper import to_store_item
from app.shared.http import StoreHttpError, curl_get, to_float
from app.shared.stores import StoreConfig
from app.shared.types import Filter, StoreItem

PAGE_SIZE = 250
SUGGEST_MAX = 10  # Shopify no entrega más de 10 sugerencias por consulta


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

    async def search(self, store: str, query: str, limit: int) -> list[StoreItem]:
        """Buscador público de la tienda (/search/suggest.json, máx. 10), en una sola petición: pedir cada
        /products/{handle}.json después hace que Shopify responda 429. La sugerencia trae precio mínimo/máximo y
        precio antes mínimo/máximo (no las variantes): /producto con el link da luego el precio exacto por variante."""
        url = (f"{self.store.base_url}/search/suggest.json?q={quote(query)}"
               f"&resources%5Btype%5D=product&resources%5Blimit%5D={min(limit, SUGGEST_MAX)}")
        found = (json.loads(await curl_get(url)).get("resources") or {}).get("results", {}).get("products") or []
        items = [i for i in (self._from_suggest(p) for p in found) if i]
        return items[:limit]

    def _from_suggest(self, p: dict) -> StoreItem | None:
        """Sugerencia → el formato de /products.json con una sola variante, para reutilizar el mapper."""
        if not p.get("handle") or not p.get("available", True):
            return None
        low, high = to_float(p.get("price_min") or p.get("price")), to_float(p.get("price_max"))
        before_min, before_max = to_float(p.get("compare_at_price_min")), to_float(p.get("compare_at_price_max"))
        # Precio antes solo si es claro: todas las variantes al mismo precio, o el «antes» más bajo ya supera al precio.
        before = before_max if low and low == high else before_min
        raw = {"id": p.get("id"), "title": p.get("title"), "handle": p.get("handle"), "vendor": p.get("vendor"),
               "product_type": p.get("type"), "images": [{"src": p.get("image") or ""}],
               "variants": [{"id": "", "price": low, "compare_at_price": before, "available": True}]}
        item = to_store_item(raw, self.store)
        return item.model_copy(update={"url": f"{self.store.base_url}/products/{p['handle']}"}) if item else None

    async def product(self, store: str, external_id: str, url: str | None = None) -> StoreItem | None:
        if not url:
            raise StoreHttpError(400, f"{store}: indica url (Shopify busca por el link del producto)")
        parts = urlsplit(url)
        variant = (parse_qs(parts.query).get("variant") or [None])[0]
        raw = json.loads(await curl_get(f"{self.store.base_url}{parts.path.rstrip('/')}.json")).get("product")
        return to_store_item(raw, self.store, variant) if raw else None

    async def categories(self, store: str) -> list[str]:
        return []
