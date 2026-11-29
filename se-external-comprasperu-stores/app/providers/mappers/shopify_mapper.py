"""Producto de Shopify (/products.json o /products/{handle}.json) → StoreItem.

Cada talla o color es una variante con su precio. Se toma la variante disponible con mayor descuento (o la pedida
en el link con ?variant=), así no se pierde una oferta que solo aplica a una talla, y se dice cuál es.
"""
from __future__ import annotations

from app.shared.http import to_float
from app.shared.normalizacion.categorize import classify
from app.shared.normalizacion.matching import product_key
from app.shared.stores import StoreConfig
from app.shared.types import StoreItem


def to_store_item(raw: dict, store: StoreConfig, variant_id: str | None = None) -> StoreItem | None:
    best = None
    for v in raw.get("variants") or []:
        price, before = to_float(v.get("price")), to_float(v.get("compare_at_price"))
        if not price or not v.get("available", True):
            continue
        if variant_id and str(v.get("id")) == str(variant_id):
            best = (0.0, price, before, v)
            break
        ratio = price / before if before and before > price else 1.0
        if best is None or ratio < best[0]:
            best = (ratio, price, before, v)
    if not best:
        return None
    _, price, before, v = best
    title = (raw.get("title") or "").strip()
    variant = (v.get("title") or "").strip()
    if variant and variant.lower() != "default title" and before and before > price:
        title = f"{title} (talla/color {variant})"
    images = raw.get("images") or []
    brand = (raw.get("vendor") or store.brand or "").strip()
    category, _ = classify(title, category_path=(raw.get("product_type") or ""), brand=brand,
                           store_default=store.default_category)
    return StoreItem(
        external_id=str(raw.get("id")), title=title[:300],
        url=f"{store.base_url}/products/{raw.get('handle')}?variant={v.get('id')}",
        image_url=(images[0].get("src") if images else "") or "", price=price,
        list_price=before if before and before > price else None, in_stock=True,
        brand=brand[:80], category=category, key=product_key(title, brand, category),
    )
