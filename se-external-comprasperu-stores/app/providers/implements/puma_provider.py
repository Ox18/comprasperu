"""Puma Perú (Salesforce PWA Kit). Revisado 2026-11-29.

Los productos vienen en el HTML: <script id="mobify-data"> → __PRELOADED_STATE__.__reactQuery, la consulta
/product-search. 100 por página (más devuelve la página vacía). Orden de la tienda:
  descuento → Sort-by-Percentage   menor-precio → price-low-to-high   mayor-precio → price-high-to-low
  nuevos → newest                  recomendados → Best Sellers
categoria = ruta («/sale», «/hombre», «/mujer», «/ninos»); sin categoría se lee /sale.
Cada página pesa ~2 MB y tarda 9–12 s. /producto lee la ficha por su link (consulta /products/).
"""
from __future__ import annotations

import json
import re
from urllib.parse import quote

from app.shared.http import StoreHttpError, curl_get, to_float
from app.shared.normalizacion.categorize import classify
from app.shared.normalizacion.matching import product_key
from app.shared.stores import StoreConfig
from app.shared.types import Filter, StoreItem

SORT = {Filter.descuento: "Sort-by-Percentage", Filter.menor_precio: "price-low-to-high",
        Filter.mayor_precio: "price-high-to-low", Filter.nuevos: "newest", Filter.recomendados: "Best Sellers"}
PAGE_SIZE = 100
CATEGORIES = ["/sale", "/hombre", "/mujer", "/ninos"]
_STATE = re.compile(r'<script id="mobify-data"[^>]*>(.*?)</script>', re.S)


def _queries(html: str) -> list[dict]:
    m = _STATE.search(html)
    if not m:
        raise StoreHttpError(502, "puma: la página no trae mobify-data")
    return json.loads(m.group(1)).get("__PRELOADED_STATE__", {}).get("__reactQuery", {}).get("queries") or []


def _query_data(html: str, marker: str) -> dict:
    for q in _queries(html):
        if marker in json.dumps(q.get("queryHash", "")):
            return (q.get("state") or {}).get("data") or {}
    return {}


def to_store_item(raw: dict, store: StoreConfig, in_stock: bool = True) -> StoreItem | None:
    title = (raw.get("productName") or raw.get("name") or "").strip()
    ext_id = str(raw.get("productId") or raw.get("id") or "")
    price = to_float(raw.get("c_salePrice")) or to_float(raw.get("price"))
    if not title or not ext_id or not price:
        return None
    regular = to_float(raw.get("c_listPrice"))
    groups = raw.get("imageGroups") or []
    image = ((groups[0].get("images") or [{}])[0].get("link", "")) if groups else ""
    path = raw.get("c_canonicalUrl") or ""
    category, _ = classify(title, brand="Puma", store_default=store.default_category)
    return StoreItem(
        external_id=ext_id, title=title[:300], url=f"{store.base_url}{path}" if path else store.base_url,
        image_url=image, price=price, list_price=regular if regular and regular > price else None,
        in_stock=in_stock, brand="Puma", category=category, key=product_key(title, "Puma", category),
    )


class PumaProvider:
    def __init__(self, store: StoreConfig):
        self.store = store

    async def offers(self, store: str, filter: Filter, limit: int, page: int,
                     category: str | None = None) -> list[StoreItem]:
        path = category if category and category.startswith("/") else "/sale"
        url = f"{self.store.base_url}{path}?sort={quote(SORT[filter])}&limit={PAGE_SIZE}&page={page}"
        data = _query_data(await curl_get(url, timeout=60), "/product-search")
        pages = data.get("pages") or [data]
        hits = (pages[0] or {}).get("hits") or []
        seen: dict[str, StoreItem] = {}
        for i in (to_store_item(h, self.store) for h in hits):
            if i and i.external_id not in seen:
                seen[i.external_id] = i
        return list(seen.values())[:limit]

    async def product(self, store: str, external_id: str, url: str | None = None) -> StoreItem | None:
        if not url:
            raise StoreHttpError(400, f"{store}: indica url (se lee la ficha del producto)")
        try:
            data = _query_data(await curl_get(url, timeout=60), "/products/")
        except StoreHttpError as e:
            if e.status == 404:
                return None
            raise
        if not data:
            return None
        inv = data.get("inventory") or {}
        raw = {**data, "productId": external_id, "c_canonicalUrl": url.replace(self.store.base_url, "")}
        return to_store_item(raw, self.store, in_stock=bool(inv.get("orderable", True)))

    async def categories(self, store: str) -> list[str]:
        return list(CATEGORIES)
