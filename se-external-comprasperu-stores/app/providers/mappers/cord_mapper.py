"""Producto de la plataforma «cord» de Intercorp (Vivanda) → StoreItem.

Viene en el HTML de Next.js (self.__next_f), en listados (initialProducts.products) y en la ficha del producto.
"""
from __future__ import annotations

from app.shared.http import to_float
from app.shared.normalizacion.categorize import classify
from app.shared.normalizacion.matching import product_key
from app.shared.stores import StoreConfig
from app.shared.types import StoreItem


def _prices(raw: dict) -> tuple[float | None, float | None]:
    pricing = raw.get("pricing") or {}
    final = to_float((pricing.get("finalPrice") or {}).get("amount"))
    regular = to_float((pricing.get("regularPrice") or {}).get("amount"))
    if final:
        return final, regular
    seller_prices = [p for s in raw.get("skus") or [] for p in ((s.get("seller") or {}).get("prices") or [])]
    values = [v for v in (to_float(p.get("value")) for p in seller_prices) if v]
    regular = next((to_float(p.get("value")) for p in seller_prices if p.get("type") == "REGULAR"), None)
    return (min(values) if values else None), regular


def _in_stock(raw: dict) -> bool:
    stock = raw.get("stock")
    if isinstance(stock, dict) and "available" in stock:
        return bool(stock["available"])
    units = [((s.get("seller") or {}).get("availableUnits") or 0) for s in raw.get("skus") or []]
    return any(u > 0 for u in units) if units else True


def to_store_item(raw: dict, store: StoreConfig) -> StoreItem | None:
    title = (raw.get("name") or "").strip()
    ext_id = str(raw.get("productRefId") or raw.get("externalId") or "").strip()
    price, regular = _prices(raw)
    permalink = ((raw.get("seo") or {}).get("permalink") or "").strip("/")
    if not title or not ext_id or not price or not permalink:
        return None
    images = raw.get("images") or []
    image = images[0].get("url", "") if images else ""
    brand = ((raw.get("brand") or {}).get("name") or "").strip()
    cats = raw.get("categories") or []
    path = cats[-1].get("permalink", "") if cats and isinstance(cats[-1], dict) else ""
    category, _ = classify(title, category_path=path, brand=brand, store_default=store.default_category)
    return StoreItem(
        external_id=ext_id, title=title[:300], url=f"{store.base_url}/{permalink}/p", image_url=image, price=price,
        list_price=regular if regular and regular > price else None, in_stock=_in_stock(raw),
        brand=brand[:80], category=category, key=product_key(title, brand, category),
    )
