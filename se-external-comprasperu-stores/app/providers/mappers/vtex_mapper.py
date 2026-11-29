"""Producto crudo de VTEX (API de catálogo) → StoreItem.

Precios por medio de pago: vienen como promociones condicionadas en commertialOffer.PromotionTeasers.
  Intercorp (Oechsle, Plaza Vea, Promart): «#MaxPrice», «TARJETA OH», «OH- …» = Tarjeta Sip (Oh!);
    «#OHPAY» = OhPay. Rebaja en soles en PromotionalPriceTableItemsDiscount, sobre PriceWithoutDiscount.
  Cencosud (Metro, Wong): «[TCENCO] … TC Metro/Wong» = Tarjeta Cencosud, con MaximumUnitPriceDiscount
    (precio final en céntimos) o PercentualDiscount.
  No son precio: delivery gratis ni las promociones «Oculto».
"""
from __future__ import annotations

import re

from app.shared.http import to_float
from app.shared.normalizacion.categorize import classify
from app.shared.normalizacion.matching import product_key
from app.shared.stores import StoreConfig
from app.shared.types import StoreItem

_PAYMENT_LABELS = [
    (re.compile(r"oh.?pay", re.I), "OhPay"),
    (re.compile(r"maxprice|tarjeta.?oh|^oh\b|^oh-|\bsip\b", re.I), "Tarjeta Sip (Oh!)"),
    (re.compile(r"tcenco|\btc (metro|wong)\b|cencosud", re.I), "Tarjeta Cencosud"),
    (re.compile(r"\bcmr\b", re.I), "CMR"),
    (re.compile(r"interbank", re.I), "Interbank"),
    (re.compile(r"scotiabank", re.I), "Scotiabank"),
    (re.compile(r"\bbcp\b", re.I), "BCP"),
    (re.compile(r"bbva", re.I), "BBVA"),
    (re.compile(r"yape", re.I), "Yape"),
    (re.compile(r"plin", re.I), "Plin"),
]
_NOT_A_PRICE = re.compile(r"oculto|lurin|delivery|despacho|env[ií]o", re.I)
_DATES = re.compile(r"\b\d{1,2}[-/]\d{1,2}[-/]\d{2,4}\b|\b(ene|feb|mar|abr|may|jun|jul|ago|set|sep|oct|nov|dic)\w*\d*\b", re.I)


def payment_label(teaser: str) -> str:
    for pattern, label in _PAYMENT_LABELS:
        if pattern.search(teaser):
            return label
    clean = re.sub(r"\[[^\]]*\]|#", " ", teaser)
    clean = re.sub(r"\s+", " ", _DATES.sub(" ", clean)).strip()
    return clean[:40] or "medio de pago"


def payment_prices(offer: dict, price: float) -> dict[str, float]:
    """Todas las tarjetas / medios de pago con precio menor al general → {nombre: precio}."""
    base = to_float(offer.get("PriceWithoutDiscount")) or price
    best: dict[str, float] = {}
    for teaser in offer.get("PromotionTeasers") or []:
        name = (teaser or {}).get("Name") or ""
        if not name or _NOT_A_PRICE.search(name):
            continue
        value = None
        for param in ((teaser.get("Effects") or {}).get("Parameters") or []):
            v = to_float(param.get("Value"))
            if v is None:
                continue
            kind = param.get("Name")
            if kind == "PromotionalPriceTableItemsDiscount":
                value = base - v
            elif kind == "MaximumUnitPriceDiscount":
                value = v / 100
            elif kind == "PercentualDiscount":
                value = price * (1 - v / 100)
            elif kind == "NominalDiscount":
                value = price - v
        if value is None or value <= 0 or value >= price - 0.005:
            continue
        label, value = payment_label(name), round(value, 2)
        if label not in best or value < best[label]:
            best[label] = value
    return best


def to_store_item(raw: dict, store: StoreConfig) -> StoreItem | None:
    if not isinstance(raw, dict):
        return None
    title = (raw.get("productName") or raw.get("name") or "").strip()
    ext_id = str(raw.get("productId") or raw.get("productReference") or "").strip()
    if not title or not ext_id:
        return None

    items = raw.get("items") or []
    first = items[0] if items and isinstance(items[0], dict) else {}
    # Precio: el mejor vendedor disponible.
    price = list_price = None
    in_stock = False
    cards: dict[str, float] = {}
    for seller in first.get("sellers") or []:
        offer = (seller or {}).get("commertialOffer") or {}
        p = to_float(offer.get("Price"))
        if p is None or p <= 0:
            continue
        available = (offer.get("AvailableQuantity") or 0) > 0
        if price is None or (available and not in_stock) or (available == in_stock and p < price):
            price, list_price, in_stock = p, to_float(offer.get("ListPrice")), available
            cards = payment_prices(offer, p)
    if price is None:
        return None

    image = next((img["imageUrl"] for img in first.get("images") or []
                  if isinstance(img, dict) and img.get("imageUrl")), "")
    link = raw.get("link") or ""
    if not link:
        slug = raw.get("linkText") or ""
        link = f"{store.base_url}/{slug}/p" if slug else store.base_url
    elif link.startswith("/"):
        link = store.base_url + link

    categories = raw.get("categories") or []
    path = max(categories, key=len) if categories else ""
    brand = (raw.get("brand") or "").strip()
    category, _ = classify(title, category_path=path, brand=brand, store_default=store.default_category)
    card_name, card_price = min(cards.items(), key=lambda kv: kv[1]) if cards else (None, None)
    return StoreItem(
        external_id=ext_id[:200], title=title[:300], url=link, image_url=image, price=price,
        list_price=list_price if list_price and list_price > price else None,
        card_price=card_price, card_name=card_name, card_prices=cards or None,
        in_stock=in_stock, brand=brand[:80], category=category, key=product_key(title, brand, category),
    )
