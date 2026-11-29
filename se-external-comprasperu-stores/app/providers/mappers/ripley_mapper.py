"""Ripley (__NEXT_DATA__) → StoreItem.

Listado (findabilityProps): precios en campos sueltos: priceNumber (venta), masterPriceNumber (antes) y cualquier
otro «…PriceNumber» más bajo es por medio de pago (ripleyPriceNumber = Tarjeta Ripley; uno nuevo sale con su nombre).
Ficha (detailProps.data.product): precios en parentpricestock.price: sale, master y ripley (valueNumber).
El id es el «sku» del listado; en la ficha está en variants[].sku.
"""
from __future__ import annotations

import re

from app.shared.http import to_float
from app.shared.normalizacion.categorize import classify, normalize
from app.shared.normalizacion.matching import product_key
from app.shared.stores import StoreConfig
from app.shared.types import StoreItem

_NAME_KEYS = ("name", "displayName", "productName", "title")
_PRODUCT_KEYS = ("products", "results", "items", "records")
_GENERAL = {"priceNumber", "masterPriceNumber", "listPriceNumber", "offerPriceNumber"}
_PAYMENT_NAMES = {"ripleyPriceNumber": "Tarjeta Ripley"}


def find_products(node, depth: int = 0) -> list[dict]:
    """La lista de productos más grande dentro del árbol JSON."""
    if depth > 12:
        return []
    best: list[dict] = []
    if isinstance(node, dict):
        for key, value in node.items():
            if key in _PRODUCT_KEYS and isinstance(value, list) and value and isinstance(value[0], dict) \
                    and set(value[0]) & set(_NAME_KEYS) and len(value) > len(best):
                best = value
            found = find_products(value, depth + 1)
            if len(found) > len(best):
                best = found
    elif isinstance(node, list):
        for value in node[:40]:
            found = find_products(value, depth + 1)
            if len(found) > len(best):
                best = found
    return best


def _first(raw: dict, keys: tuple[str, ...]) -> float | None:
    for key in keys:
        value = raw.get(key)
        if isinstance(value, list):
            value = value[0] if value else None
        if isinstance(value, dict):
            value = value.get("value") or value.get("amount")
        v = to_float(value)
        if v:
            return v
    return None


def _cards(raw: dict, price: float) -> dict[str, float]:
    out: dict[str, float] = {}
    prices = raw.get("prices") if isinstance(raw.get("prices"), dict) else {}
    for source in (raw, prices):
        for key, value in source.items():
            if not key.endswith("PriceNumber") or key in _GENERAL:
                continue
            v = to_float(value)
            if v and v < price:
                name = _PAYMENT_NAMES.get(key) or " ".join(
                    w.capitalize() for w in re.sub(r"([a-z])([A-Z])", r"\1 \2", key.removesuffix("PriceNumber")).split())
                out.setdefault(name, v)
    return out


def _item(store: StoreConfig, ext_id: str, title: str, url: str, price: float, list_price: float | None,
          cards: dict[str, float], brand: str, image: str, in_stock: bool, path: str) -> StoreItem:
    category, _ = classify(title, category_path=path, brand=brand, store_default=store.default_category)
    card_name, card_price = min(cards.items(), key=lambda kv: kv[1]) if cards else (None, None)
    return StoreItem(
        external_id=ext_id[:200], title=title[:300], url=url, image_url=image, price=price,
        list_price=list_price if list_price and list_price > price else None,
        card_price=card_price, card_name=card_name, card_prices=cards or None, in_stock=in_stock,
        brand=brand[:80], category=category, key=product_key(title, brand, category),
    )


def from_listing(raw: dict, store: StoreConfig, category_path: str = "") -> StoreItem | None:
    if not isinstance(raw, dict):
        return None
    title = next((str(raw[k]).strip() for k in _NAME_KEYS if raw.get(k)), "")
    ext_id = str(raw.get("sku") or raw.get("partNumber") or raw.get("productId") or raw.get("code") or "").strip()
    price = _first(raw, ("priceNumber", "price", "salePrice", "currentPrice", "internetPrice", "offerPrice"))
    if not title or not ext_id or not price:
        return None
    list_price = _first(raw, ("masterPriceNumber", "oldPrice", "listPrice", "normalPrice", "originalPrice"))
    images = raw.get("images") or []
    image = raw.get("primaryImage") or (images[0] if images else "")
    if isinstance(image, dict):
        image = image.get("url") or image.get("src") or ""
    url = raw.get("url") or raw.get("link") or ""
    if not url:  # Ripley no da el link: /{slug}-{id}
        slug = re.sub(r"[^a-z0-9]+", "-", normalize(title)).strip("-")
        url = f"/{slug}-{str(raw.get('parentProductID') or raw.get('sku') or '').lower()}"
    if url.startswith("/"):
        url = store.base_url + url
    in_stock = raw.get("inStock")
    return _item(store, ext_id, title, url, price, list_price, _cards(raw, price), str(raw.get("brand") or "").strip(),
                 str(image or ""), bool(in_stock) if in_stock is not None else True,
                 category_path or str(raw.get("categoryName") or ""))


def from_detail(product: dict, store: StoreConfig, url: str, external_id: str | None = None) -> StoreItem | None:
    pps = product.get("parentpricestock") or {}
    prices = pps.get("price") or {}
    num = lambda k: to_float((prices.get(k) or {}).get("valueNumber"))  # noqa: E731
    price = num("sale") or num("master")
    title = str(product.get("name") or product.get("title") or "").strip()
    variants = product.get("variants") or []
    ext = next((str(v.get("sku")) for v in variants if external_id and str(v.get("sku")) == str(external_id)), None) \
        or (str(variants[0].get("sku")) if variants and variants[0].get("sku") else str(product.get("sku") or ""))
    if not price or not title or not ext:
        return None
    ripley = num("ripley")
    cards = {"Tarjeta Ripley": ripley} if ripley and ripley < price else {}
    image = product.get("fullImage") or (product.get("images") or [""])[0]
    return _item(store, ext, title, url, price, num("master"), cards, str(product.get("brand") or "").strip(),
                 str(image or ""), bool(pps.get("stock", True)), str(product.get("categoryCode") or ""))
