"""Inkafarma y Mifarma: hit de su buscador Algolia, o ficha de su API de detalle → StoreItem."""
from __future__ import annotations

from app.shared.http import to_float
from app.shared.normalizacion.categorize import classify
from app.shared.normalizacion.matching import product_key
from app.shared.stores import StoreConfig
from app.shared.types import StoreItem


def _item(store: StoreConfig, ext_id: str, title: str, slug: str, image: str, price: float | None,
          regular: float | None, card: float | None, brand: str, category_path: str, in_stock: bool) -> StoreItem | None:
    if not ext_id or not title or not price:
        return None
    category, _ = classify(title, category_path=category_path, brand=brand, store_default=store.default_category)
    return StoreItem(
        external_id=ext_id, title=title[:300], url=f"{store.base_url}/producto/{slug}/{ext_id}", image_url=image,
        price=price, list_price=regular if regular and regular > price else None,
        card_price=card if card and card < price else None, card_name="tarjeta Oh!" if card and card < price else None,
        in_stock=in_stock, brand=brand[:80], category=category, key=product_key(title, brand, category),
    )


def from_hit(hit: dict, store: StoreConfig) -> StoreItem | None:
    regular = round(to_float(hit.get("priceList")) or 0, 2) or None
    promo = to_float(hit.get("pricePromo"))
    price = promo if promo else regular  # pricePromo 0 = sin promoción
    cats = hit.get("category") or []
    return _item(store, str(hit.get("objectID") or ""), (hit.get("name") or "").strip(), hit.get("uri") or "",
                 hit.get("image") or "", price, regular, to_float(hit.get("priceWithCard")),
                 (hit.get("brand") or "").strip(), cats[-1] if cats else "", True)


def from_detail(d: dict, store: StoreConfig) -> StoreItem | None:
    regular = to_float(d.get("price"))
    price = to_float(d.get("priceAllPaymentMethod")) or regular
    image = ""
    images = d.get("imageList")
    if isinstance(images, list) and images and isinstance(images[0], dict):
        image = images[0].get("url", "")
    stock = d.get("stock")
    in_stock = d.get("productStatus") == "AVAILABLE" and (stock is None or stock > 0)
    return _item(store, str(d.get("id") or ""), (d.get("name") or "").strip(), d.get("slug") or "", image, price,
                 regular, to_float(d.get("priceWithpaymentMethod")), (d.get("brand") or "").strip(), "", in_stock)
