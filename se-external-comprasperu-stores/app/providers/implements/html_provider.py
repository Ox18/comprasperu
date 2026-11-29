"""Tiendas que renderizan el listado en el servidor (Platanitos, Nike y Magento: Coliseum, New Balance, Converse).

Se leen sus listados completos por páginas, con los mismos selectores que el bot de la Mac:
  - Platanitos: todo ordenado por mayor descuento, 48 por página (la tienda no pasa del producto 10,000).
  - Nike: todo el catálogo con los rebajados primero, 200 por página.
  - Magento: /all-products, 36 por página.
El filtro se aplica dentro de cada página. /producto: en las Magento con `product_page` se lee la ficha por su link
(precios en data-price-amount); en las demás, watch las vuelve a leer por sus listados.
"""
from __future__ import annotations

import re

from selectolax.parser import HTMLParser, Node

from app.shared.http import StoreHttpError, curl_get, to_float
from app.shared.normalizacion.categorize import classify
from app.shared.normalizacion.matching import product_key
from app.shared.stores import StoreConfig
from app.shared.types import Filter, StoreItem

_MAGENTO = {
    "listing": "/all-products?p={page}&product_list_limit=36", "max_pages": 85,
    "card_selector": ".product-item-info", "title_selector": "a.product-item-link",
    "price_selector": "[data-price-type='finalPrice']@data-price-amount",
    "list_price_selector": "[data-price-type='oldPrice']@data-price-amount",
    "id_selector": ".price-box@data-product-id", "url_selector": "a.product-item-link@href",
    "image_selector": "img.product-image-photo@src",
}
OPTIONS: dict[str, dict] = {
    "platanitos": {
        "listing": "/pe/productos?sort=discount_percentage+desc&start={start}", "page_size": 48, "max_pages": 208,
        "card_selector": ".nd-ct__item",
        "title_selector": [".js-add-cart-card@data-gtm_item_name", ".nd-ct__item-title"],
        "price_selector": [".js-add-cart-card@data-gtm_price", ".price-current"],
        "list_price_selector": ".price-old",
        "brand_selector": [".js-add-cart-card@data-gtm_item_brand", ".nd-ct__item-title label"],
        "category_selector": ".js-add-cart-card@data-gtm_item_category",
        "id_selector": ["a@data-object-id", ".js-add-cart-card@data-gtm_item_id"],
        "url_selector": "a@href", "image_selector": "img@src",
    },
    "nike": {
        "listing": "/on/demandware.store/Sites-NikePeru-Site/es_PE/Search-UpdateGrid?cgid=root&srule=Descuentos&start={start}&sz=200",
        "page_size": 200, "max_pages": 15,
        "card_selector": "div.product[data-pid]", "title_selector": "h2.product-title",
        "category_selector": "h3.product-subtitle", "price_block_selector": ".price",
        "id_selector": ".@data-pid", "url_selector": "a.js-product-tile-link@href", "image_selector": "img.tile-image@src",
    },
    "coliseum": {**_MAGENTO, "brand_selector": ".brand"},
    "newbalance": dict(_MAGENTO),
    "converse": dict(_MAGENTO, max_pages=15),
    # Magento con sección «sale» ordenable por mayor descuento (revisado 2026-11-29; /all-products ya no existe).
    # robots.txt pide Crawl-delay 3: ingress lee pocas páginas por vuelta.
    "thenorthface": dict(_MAGENTO, max_pages=17, product_page=True, listing=(
        "/sale?product_list_order=discount_percent_filter&product_list_dir=desc&product_list_limit=36&p={page}")),
    "guess": dict(_MAGENTO, max_pages=15, product_page=True, listing=(
        "/sale?product_list_order=discount_percent_filter&product_list_dir=desc&product_list_limit=36&p={page}")),
    # EFE y La Curacao (Grupo EFE, Magento): su página de ofertas, 24 por página en el orden de la tienda.
    # robots.txt prohíbe product_list_order/dir/limit y /catalogsearch/: no se usan; se ordena dentro de la página.
    "efe": dict(_MAGENTO, listing="/efe/oferta-web-efe.html?p={page}", page_size=24, max_pages=78,
                brand_selector="span.brand-name", product_page=True),
    "curacao": dict(_MAGENTO, listing="/curacao/oferta-web-efe.html?p={page}", page_size=24, max_pages=78,
                    brand_selector="span.brand-name", product_page=True),
}
_PRICE_IN_TEXT = re.compile(r"S/\s*\.?\s*([\d.,]+)")


def _pick(card: Node, spec) -> str:
    """".precio" = texto; ".item@data-precio" = atributo; lista = alternativas (la primera con valor)."""
    if not spec:
        return ""
    for option in (spec if isinstance(spec, (list, tuple)) else [spec]):
        selector, _, attribute = option.partition("@")
        node = card if selector in ("", ".") else card.css_first(selector)
        if node is None:
            continue
        value = (node.attributes.get(attribute) or "") if attribute else node.text(strip=True)
        if value:
            return value.strip()
    return ""


def _prices_in_text(text: str) -> list[float]:
    found = []
    for raw in _PRICE_IN_TEXT.findall(text or ""):
        try:
            v = float(raw.replace(",", "").rstrip("."))
        except ValueError:
            continue
        if v > 0:
            found.append(v)
    return sorted(set(found))


def parse_card(card: Node, store: StoreConfig, opts: dict) -> StoreItem | None:
    title = _pick(card, opts.get("title_selector"))
    if not title:
        return None
    url = _pick(card, opts.get("url_selector", "a@href"))
    if url.startswith("/"):
        url = store.base_url + url
    ext_id = _pick(card, opts.get("id_selector")) or url[-120:]
    if opts.get("price_block_selector"):  # precio vigente, descuento y tachado en un mismo bloque
        values = _prices_in_text(_pick(card, opts["price_block_selector"]))
        price = values[0] if values else None
        list_price = values[-1] if len(values) > 1 else None
    else:
        price = to_float(_pick(card, opts.get("price_selector")))
        list_price = to_float(_pick(card, opts.get("list_price_selector")))
    if not price or not ext_id:
        return None
    image = _pick(card, opts.get("image_selector", "img@src"))
    if image.startswith("//"):
        image = "https:" + image
    brand = _pick(card, opts.get("brand_selector")) or store.brand
    category, _ = classify(title, category_path=_pick(card, opts.get("category_selector")), brand=brand,
                           store_default=store.default_category)
    return StoreItem(
        external_id=ext_id[:200], title=title[:300], url=url or store.base_url, image_url=image, price=price,
        list_price=list_price if list_price and list_price > price else None, in_stock=True,
        brand=brand[:80], category=category, key=product_key(title, brand, category),
    )


def parse_magento_page(html: str, url: str, store: StoreConfig) -> StoreItem | None:
    """Ficha de producto Magento: id y precios del bloque principal (no de los sugeridos de abajo)."""
    tree = HTMLParser(html)
    main = tree.css_first(".product-info-main") or tree.body
    if main is None:
        return None
    def meta(prop: str) -> str:
        n = tree.css_first(f'meta[property="{prop}"]')
        return (n.attributes.get("content") or "").strip() if n else ""
    title = _pick(main, ["h1.page-title span", "h1"]) or meta("og:title")
    ext_id = _pick(main, ".price-box@data-product-id")
    price = to_float(_pick(main, "[data-price-type='finalPrice']@data-price-amount")) or to_float(meta("product:price:amount"))
    if not title or not ext_id or not price:
        return None
    list_price = to_float(_pick(main, "[data-price-type='oldPrice']@data-price-amount"))
    brand = _pick(main, ["span.brand-name", ".brand"]) or store.brand
    out_of_stock = main.css_first(".stock.unavailable, .out-of-stock") is not None
    category, _ = classify(title, brand=brand, store_default=store.default_category)
    return StoreItem(
        external_id=ext_id, title=title[:300], url=url, image_url=meta("og:image").split("?")[0], price=price,
        list_price=list_price if list_price and list_price > price else None, in_stock=not out_of_stock,
        brand=brand[:80], category=category, key=product_key(title, brand, category),
    )


def _discount(i: StoreItem) -> float:
    return 1 - i.price / i.list_price if i.list_price else 0.0


class HtmlProvider:
    def __init__(self, store: StoreConfig):
        self.store = store
        self.opts = OPTIONS[store.slug]

    async def offers(self, store: str, filter: Filter, limit: int, page: int,
                     category: str | None = None) -> list[StoreItem]:
        if page > self.opts.get("max_pages", 50):
            return []
        size = self.opts.get("page_size", 36)
        path = self.opts["listing"].format(page=page, start=(page - 1) * size)
        html = await curl_get(self.store.base_url + path)
        seen: dict[str, StoreItem] = {}  # algunas repiten cada tarjeta (vista escritorio y celular)
        for card in HTMLParser(html).css(self.opts["card_selector"]):
            i = parse_card(card, self.store, self.opts)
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
        if not self.opts.get("product_page"):
            raise StoreHttpError(400, f"{store}: sin /producto; se vuelve a leer por sus listados")
        if not url:
            raise StoreHttpError(400, f"{store}: indica url (se lee la ficha del producto)")
        try:
            html = await curl_get(url)
        except StoreHttpError as e:
            if e.status == 404:
                return None
            raise
        return parse_magento_page(html, url, self.store)

    async def categories(self, store: str) -> list[str]:
        return []
