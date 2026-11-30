"""Implementos (repuestos y herramientas). Revisado 2026-11-29.

Su API pública de búsqueda: sin palabra ni categoría trae todo el catálogo (~5,900), 100 por página.
Orden de la tienda: menor-precio → price|asc, mayor-precio → price|desc; los demás, el orden por defecto.
**La tienda no publica precio normal o tachado:** solo un precio (con IGV en priceInfo.price). Sirve para el historial;
egress no la avisará por «descuento de la tienda».
categoria (opcional) = slug de categoría de la tienda (lista en /categorias).
"""
from __future__ import annotations

import httpx

from app.shared.http import USER_AGENT, StoreHttpError, to_float
from app.shared.normalizacion.categorize import classify
from app.shared.normalizacion.matching import product_key
from app.shared.stores import StoreConfig
from app.shared.types import Filter, StoreItem

API = "https://api.implementos.com.pe/api/v1/article"
PAGE_SIZE = 100
ORDER = {Filter.menor_precio: "price|asc", Filter.mayor_precio: "price|desc"}


def to_store_item(a: dict, store: StoreConfig) -> StoreItem | None:
    sku = str(a.get("sku") or "").strip()
    title = (a.get("name") or "").strip()
    price = to_float((a.get("priceInfo") or {}).get("price"))
    if not sku or not title or not price:
        return None
    images = a.get("images") or {}
    image = (images.get("250") or images.get("150") or [""])[0] if isinstance(images, dict) else ""
    brand = (a.get("brand") or "").strip()
    stock = a.get("stockSummary") or {}
    in_stock = bool(a.get("hasStock", True)) if "hasStock" in a else (stock.get("companyStock") or 0) > 0
    category, _ = classify(title, brand=brand, store_default=store.default_category)
    return StoreItem(
        external_id=sku, title=title[:300], url=f"{store.base_url}/inicio/productos/ficha/{sku}", image_url=image,
        price=price, list_price=None, in_stock=in_stock, brand=brand[:80], category=category,
        key=product_key(title, brand, category),
    )


class ImplementosProvider:
    def __init__(self, store: StoreConfig):
        self.store = store

    async def _get(self, path: str, params: dict) -> dict | None:
        headers = {"User-Agent": USER_AGENT, "Accept": "application/json", "Referer": f"{self.store.base_url}/"}
        async with httpx.AsyncClient(timeout=30, headers=headers) as c:
            r = await c.get(f"{API}{path}", params=params)
        if r.status_code == 404:
            return None
        if r.status_code != 200:
            raise StoreHttpError(r.status_code, f"implementos: {r.text[:120]}")
        return r.json()

    async def offers(self, store: str, filter: Filter, limit: int, page: int,
                     category: str | None = None) -> list[StoreItem]:
        params = {"branchCode": "", "category": category or "", "word": "", "pageSize": PAGE_SIZE,
                  "documentId": 0, "showPrice": 1, "page": page}
        if filter in ORDER:
            params["order"] = ORDER[filter]
        data = await self._get("/search", params) or {}
        seen: dict[str, StoreItem] = {}
        for i in (to_store_item(a, self.store) for a in data.get("articles") or []):
            if i and i.external_id not in seen:
                seen[i.external_id] = i
        return list(seen.values())[:limit]

    async def search(self, store: str, query: str, limit: int) -> list[StoreItem]:
        """La misma API de búsqueda de su web, con la palabra (word)."""
        data = await self._get("/search", {"branchCode": "", "category": "", "word": query, "pageSize": PAGE_SIZE,
                                           "documentId": 0, "showPrice": 1, "page": 1}) or {}
        seen: dict[str, StoreItem] = {}
        for i in (to_store_item(a, self.store) for a in data.get("articles") or []):
            if i and i.external_id not in seen:
                seen[i.external_id] = i
        return list(seen.values())[:limit]

    async def product(self, store: str, external_id: str, url: str | None = None) -> StoreItem | None:
        data = await self._get(f"/{external_id}/data-sheet",
                               {"documentId": 0, "branchCode": "Tienda Comas", "location": ""})
        if not data:
            return None
        raw = data.get("article") or data.get("data") or data
        return to_store_item(raw, self.store)

    async def categories(self, store: str) -> list[str]:
        data = await self._get("/search", {"branchCode": "", "category": "", "word": "", "pageSize": 1,
                                           "documentId": 0, "showPrice": 1, "page": 1}) or {}
        return sorted({c.get("slug") for c in data.get("categories") or [] if c.get("slug")})
