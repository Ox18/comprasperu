"""Falabella, Tottus y Sodimac (misma plataforma). Los listados van siempre por categoría (o búsqueda) y el dato viene en
__NEXT_DATA__. Se lee con el curl del sistema (a httpx le responden 403).

Orden de la tienda (sortBy):
  menor-precio → derived.price.search,asc     mayor-precio → derived.price.search,desc
  nuevos       → product.attribute.newIconExpiryDate,desc
  recomendados → _score,desc
  descuento    → la tienda no ordena ni filtra por descuento: se piden los productos en evento de ofertas
                 (f.derived.variant.activeEvent=true) y se ordenan por descuento dentro de la página. Si no hay
                 evento activo, se usa el listado normal ordenado igual.
48 productos por página.
"""
from __future__ import annotations

import json
import re
from urllib.parse import quote

from app.providers.mappers.falabella_mapper import from_product_page, to_store_item
from app.shared.http import StoreHttpError, curl_get
from app.shared.stores import StoreConfig
from app.shared.types import Filter, StoreItem

SORT = {
    Filter.menor_precio: "derived.price.search,asc",
    Filter.mayor_precio: "derived.price.search,desc",
    Filter.nuevos: "product.attribute.newIconExpiryDate,desc",
    Filter.recomendados: "_score,desc",
    Filter.descuento: "_score,desc",
}
EVENT = "f.derived.variant.activeEvent=true"
# Diferencias por tienda (Sodimac revisado 2026-11-29: su búsqueda es /buscar y su evento lleva el código de tienda).
_EVENT_BY_STORE = {"sodimac": "f.derived.variant.activeEvent_SO_COM=true"}
_SEARCH_BY_STORE = {"sodimac": "buscar", "tottus": "buscar"}  # Tottus: /search da 404 (revisado 2026-11-29)
_ARTICULO = {"tottus", "sodimac"}  # ficha en /articulo/<id>; Falabella usa /product/<id>
_NEXT_DATA = re.compile(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', re.S)


def _next_data(html: str) -> dict:
    m = _NEXT_DATA.search(html)
    if not m:
        raise StoreHttpError(403, "sin __NEXT_DATA__ (¿desafío anti-bot?)")
    return json.loads(m.group(1))


def _discount(i: StoreItem) -> float:
    return 1 - i.price / i.list_price if i.list_price else 0.0


class FalabellaProvider:
    def __init__(self, store: StoreConfig):
        self.store = store
        self._cat = re.compile(
            rf"{re.escape(store.site_prefix)}/(?:category|lista)/((?:cat|CATG)\d+)/([A-Za-z0-9\-_%]+)")

    def _listing_path(self, category: str) -> str:
        """Acepta una ruta de categoría («/falabella-pe/category/cat123/Nombre») o un texto de búsqueda."""
        if category.startswith("/"):
            return category
        return f"{self.store.site_prefix}/{_SEARCH_BY_STORE.get(self.store.slug, 'search')}?Ntt={quote(category)}"

    async def offers(self, store: str, filter: Filter, limit: int, page: int,
                     category: str | None = None) -> list[StoreItem]:
        if not category:
            raise StoreHttpError(400, f"{store}: indica categoria (ruta o búsqueda)")
        path = self._listing_path(category)
        sep = "&" if "?" in path else "?"
        params = f"sortBy={quote(SORT[filter], safe='')}&page={page}"
        items: list[StoreItem] = []
        if filter is Filter.descuento:
            items = await self._read(f"{path}{sep}{params}&{_EVENT_BY_STORE.get(self.store.slug, EVENT)}", category)
        if not items:
            items = await self._read(f"{path}{sep}{params}", category)
        if filter is Filter.descuento:
            items.sort(key=_discount, reverse=True)
        return items[:limit]

    async def search(self, store: str, query: str, limit: int) -> list[StoreItem]:
        """Su buscador (/search o /buscar ?Ntt=), orden de relevancia. El texto nunca se toma como ruta."""
        text = query.lstrip("/ ")
        return await self.offers(store, Filter.recomendados, limit, 1, text) if text else []

    async def product(self, store: str, external_id: str, url: str | None = None) -> StoreItem | None:
        kind = "articulo" if self.store.slug in _ARTICULO else "product"
        html = await curl_get(f"{self.store.base_url}{self.store.site_prefix}/{kind}/{quote(external_id)}")
        pd = _next_data(html).get("props", {}).get("pageProps", {}).get("productData") or {}
        if not pd:
            return None
        raw = from_product_page(pd)
        raw["url"] = f"{self.store.base_url}{self.store.site_prefix}/{kind}/{external_id}/{pd.get('slug') or ''}".rstrip("/")
        return to_store_item(raw, self.store)

    async def categories(self, store: str) -> list[str]:
        html = await curl_get(f"{self.store.base_url}{self.store.site_prefix}")
        seen: dict[str, str] = {}
        for m in self._cat.finditer(html):
            seen.setdefault(m.group(1), m.group(0))
        return sorted(seen.values())

    async def _read(self, path: str, category: str) -> list[StoreItem]:
        data = _next_data(await curl_get(self.store.base_url + path))
        results = (data.get("props", {}).get("pageProps", {}) or {}).get("results") or []
        seen: dict[str, StoreItem] = {}  # el listado a veces repite un producto
        for i in (to_store_item(r, self.store, category) for r in results):
            if i and i.external_id not in seen:
                seen[i.external_id] = i
        return list(seen.values())
