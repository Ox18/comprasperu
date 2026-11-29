"""Producto de Falabella / Tottus (listado o ficha, ambos en __NEXT_DATA__) → StoreItem.

`prices` trae varios tipos: eventPrice / internetPrice (lo que paga cualquiera), normalPrice (el «antes» si viene
tachado) y cmrPrice u otros (solo con un medio de pago: van a card_prices con su nombre).
"""
from __future__ import annotations

import re

from app.shared.http import to_float
from app.shared.normalizacion.categorize import classify
from app.shared.normalizacion.matching import product_key
from app.shared.stores import StoreConfig
from app.shared.types import StoreItem

GENERAL_PRICES = {"eventPrice", "internetPrice", "normalPrice", ""}
PAYMENT_NAMES = {"cmrPrice": "CMR"}


def _humanize(kind: str) -> str:
    """«bancoFalabellaPrice» → «Banco Falabella»."""
    words = re.sub(r"([a-z])([A-Z])", r"\1 \2", kind.removesuffix("Price")).split()
    return " ".join(w.capitalize() for w in words) or kind


def _min_price(values) -> float | None:
    nums = [to_float(v) for v in values or []]
    nums = [n for n in nums if n]
    return min(nums) if nums else None


def to_store_item(raw: dict, store: StoreConfig, category_path: str = "") -> StoreItem | None:
    """raw: un elemento de pageProps.results (listado) o el armado desde productData (ficha)."""
    if not isinstance(raw, dict):
        return None
    title = (raw.get("displayName") or "").strip()
    ext_id = str(raw.get("productId") or raw.get("skuId") or "").strip()
    if not title or not ext_id:
        return None
    by_type: dict[str, float] = {}
    for block in raw.get("prices") or []:
        v = _min_price(block.get("price"))
        if v:
            by_type[block.get("type", "")] = v
    price = by_type.get("eventPrice") or by_type.get("internetPrice") or by_type.get("normalPrice")
    if not price:
        return None
    normal = by_type.get("normalPrice")
    cards = {PAYMENT_NAMES.get(k) or _humanize(k): v for k, v in by_type.items()
             if k not in GENERAL_PRICES and v < price}
    url = raw.get("url") or ""
    if url.startswith("/"):
        url = store.base_url + url
    media = raw.get("mediaUrls") or []
    brand = (raw.get("brand") or "").strip()
    category, _ = classify(title, category_path=category_path, brand=brand, store_default=store.default_category)
    card_name, card_price = min(cards.items(), key=lambda kv: kv[1]) if cards else (None, None)
    return StoreItem(
        external_id=ext_id[:200], title=title[:300], url=url or store.base_url, image_url=media[0] if media else "",
        price=price, list_price=normal if normal and normal > price else None,
        card_price=card_price, card_name=card_name, card_prices=cards or None, in_stock=True,
        brand=brand[:80], category=category, key=product_key(title, brand, category),
    )


def from_product_page(pd: dict) -> dict:
    """productData de la ficha → mismo formato que un elemento del listado."""
    variant = next((v for v in pd.get("variants") or [] if v.get("id") == pd.get("primaryVariantId")),
                   (pd.get("variants") or [{}])[0])
    medias = [m.get("url") for m in pd.get("medias") or variant.get("medias") or [] if isinstance(m, dict)]
    return {"productId": pd.get("id"), "displayName": pd.get("name"), "brand": pd.get("brandName"),
            "prices": variant.get("prices"), "mediaUrls": [m for m in medias if m],
            "url": None}
