"""Ripley: se lee como el bot de la Mac, la página de cada categoría con su __NEXT_DATA__ (httpx).

Ripley solo entrega la página 1 (48 productos, su orden por defecto): no acepta orden ni página desde el servidor
(probado: sort, sortBy, order, page, offset no cambian nada) y su API de catálogo ya no responde. Por eso:
  - se cubre la tienda con muchas categorías (~950, GET /categorias) en vez de muchas páginas;
  - el filtro se aplica dentro de esos 48: descuento (mayor primero), menor-precio, mayor-precio; nuevos y
    recomendados dejan el orden de la tienda;
  - page > 1 devuelve vacío.
/producto necesita el link (Ripley no busca por id): watch lo tiene en t_offers.url.
"""
from __future__ import annotations

import json
import re

from app.providers.mappers.ripley_mapper import find_products, from_detail, from_listing
from app.shared.http import StoreHttpError, client_for
from app.shared.stores import StoreConfig
from app.shared.types import Filter, StoreItem

_NEXT_DATA = re.compile(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', re.S)
# Secciones del menú que no son productos con descuento útil.
_SKIP = re.compile(r"/(marcas?|marca-[^/]*|oculto[^/]*|especiales[^/]*|campanas[^/]*)$")


def _discount(i: StoreItem) -> float:
    return 1 - i.price / i.list_price if i.list_price else 0.0


class RipleyProvider:
    def __init__(self, store: StoreConfig):
        self.store = store

    async def _page(self, path: str) -> dict:
        async with client_for(self.store.base_url, timeout=30) as client:
            r = await client.get(path, headers={"Accept": "text/html"})
        if r.status_code != 200:
            raise StoreHttpError(r.status_code, "Ripley")
        m = _NEXT_DATA.search(r.text)
        if not m:
            raise StoreHttpError(403, "sin __NEXT_DATA__ (¿desafío anti-bot?)")
        return json.loads(m.group(1))

    async def offers(self, store: str, filter: Filter, limit: int, page: int,
                     category: str | None = None) -> list[StoreItem]:
        if not category or not category.startswith("/"):
            raise StoreHttpError(400, "ripley: indica categoria (ruta, ej. /tecnologia/celulares)")
        if page > 1:
            return []
        seen: dict[str, StoreItem] = {}
        for raw in find_products(await self._page(category)):
            i = from_listing(raw, self.store, category)
            if i and i.external_id not in seen:
                seen[i.external_id] = i
        items = list(seen.values())
        if filter is Filter.descuento:
            items.sort(key=_discount, reverse=True)
        elif filter is Filter.menor_precio:
            items.sort(key=lambda i: i.price)
        elif filter is Filter.mayor_precio:
            items.sort(key=lambda i: i.price, reverse=True)
        return items[:limit]

    async def product(self, store: str, external_id: str, url: str | None = None) -> StoreItem | None:
        if not url:
            raise StoreHttpError(400, "ripley: indica url (Ripley no busca por id)")
        path = url.removeprefix(self.store.base_url) or "/"
        data = await self._page(path)
        product = (((data.get("props") or {}).get("pageProps") or {}).get("detailProps") or {}).get("data", {}).get("product")
        return from_detail(product, self.store, self.store.base_url + path, external_id) if product else None

    async def categories(self, store: str) -> list[str]:
        urls: set[str] = set()

        def walk(node):
            if isinstance(node, dict):
                if node.get("depth") == 2 and isinstance(node.get("url"), str):
                    urls.add(node["url"])
                for v in node.values():
                    walk(v)
            elif isinstance(node, list):
                for v in node:
                    walk(v)

        walk(await self._page("/tecnologia"))
        return sorted(u for u in urls if u.startswith("/") and not _SKIP.search(u))
