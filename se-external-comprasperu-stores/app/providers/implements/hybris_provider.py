"""Marathon (SAP Commerce / Hybris Accelerator). Revisado 2026-11-29.

La portada general (/) pide un desafío de Cloudflare, pero la tienda de Perú (/pe) responde normal y cada categoría
tiene su versión JSON pública: /pe/.../c/<código>/results?q=:<orden>&page=<n> (desde 0), 32 por página.
  price.value = precio normal; marketingPromotion.enabledPromotion.priceWithDiscount = precio con descuento.
Orden de la tienda: menor-precio → price-asc, mayor-precio → price-desc; descuento, nuevos y recomendados → relevance
(no ordena por descuento: se ordena dentro de la página). robots.txt prohíbe /pe/search y los filtros de color o talla:
no se usan. Vende Adidas (marca M002), cuya web propia bloquea a todo lo que no sea navegador.
categoria = ruta de categoría («/pe/productos/hombre/zapatillas/c/HCAL») o código («HCAL», «M002»).
/producto lee la ficha por su link (campos ocultos sfPrice / sfListPrice: el menor es el precio vigente).
"""
from __future__ import annotations

import json
import re

from selectolax.parser import HTMLParser

from app.shared.http import StoreHttpError, curl_get, to_float
from app.shared.normalizacion.categorize import classify
from app.shared.normalizacion.matching import product_key
from app.shared.stores import StoreConfig
from app.shared.types import Filter, StoreItem

SORT = {Filter.menor_precio: "price-asc", Filter.mayor_precio: "price-desc"}
DEFAULT_CATEGORY = "/pe/productos/c/marathonProducts"  # raíz: todo el catálogo de Perú
_CAT = re.compile(r'href="(/pe/[a-z0-9\-/]*?/c/([A-Za-z0-9_]+))[?"#]')


def _promo_price(raw: dict) -> float | None:
    promo = (raw.get("marketingPromotion") or {}).get("enabledPromotion") or {}
    return to_float((promo.get("priceWithDiscount") or {}).get("value"))


def _image(raw: dict) -> str:
    for img in raw.get("images") or []:
        url = img.get("url") or ""
        if url:
            return ("https:" + url) if url.startswith("//") else url
    return ""


def to_store_item(raw: dict, store: StoreConfig) -> StoreItem | None:
    title = (raw.get("name") or "").strip()
    code = str(raw.get("code") or "")
    normal = to_float((raw.get("price") or {}).get("value"))
    promo = _promo_price(raw)
    price = min(p for p in (normal, promo) if p) if (normal or promo) else None
    if not title or not code or not price:
        return None
    brand = ((raw.get("brand") or {}).get("name") or "").strip().title()
    cats = raw.get("firstCategoryNameList") or []
    category, _ = classify(title, category_path=(cats[0].get("categoryName") if cats else "") or "", brand=brand,
                           store_default=store.default_category)
    return StoreItem(
        external_id=code, title=title[:300], url=f"{store.base_url}/pe{raw.get('url') or ''}", image_url=_image(raw),
        price=price, list_price=normal if normal and normal > price else None, in_stock=True,  # el stock del listado es de la variante base (sale «outOfStock»); la ficha lo confirma
        brand=brand[:80], category=category, key=product_key(title, brand, category),
    )


def from_product_page(html: str, url: str, store: StoreConfig) -> StoreItem | None:
    tree = HTMLParser(html)

    def field(name: str) -> str:
        n = tree.css_first(f"#{name}")
        return (n.attributes.get("value") or "").strip() if n else ""

    title, code = field("sfName"), field("sfId") or field("sfSku")
    values = [v for v in (to_float(field("sfPrice")), to_float(field("sfListPrice"))) if v]
    if not title or not code or not values:
        return None
    price, normal = min(values), max(values)
    brand = field("sfMarca").title()
    category, _ = classify(title, category_path=field("sfCategory"), brand=brand, store_default=store.default_category)
    image = field("sfImageUrl")
    return StoreItem(
        external_id=code, title=title[:300], url=url, image_url=("https:" + image) if image.startswith("//") else image,
        price=price, list_price=normal if normal > price else None, in_stock=True,
        brand=brand[:80], category=category, key=product_key(title, brand, category),
    )


def _discount(i: StoreItem) -> float:
    return 1 - i.price / i.list_price if i.list_price else 0.0


class HybrisProvider:
    def __init__(self, store: StoreConfig):
        self.store = store

    def _path(self, category: str | None) -> str:
        c = (category or DEFAULT_CATEGORY).strip().rstrip("/")
        return c if c.startswith("/") else f"/pe/c/{c}"

    async def offers(self, store: str, filter: Filter, limit: int, page: int,
                     category: str | None = None) -> list[StoreItem]:
        sort = SORT.get(filter, "relevance")
        url = f"{self.store.base_url}{self._path(category)}/results?q=%3A{sort}&page={page - 1}"
        data = json.loads(await curl_get(url))
        if page - 1 >= (data.get("pagination") or {}).get("numberOfPages", 0):
            return []
        seen: dict[str, StoreItem] = {}
        for i in (to_store_item(r, self.store) for r in data.get("results") or []):
            if i and i.external_id not in seen:
                seen[i.external_id] = i
        items = list(seen.values())
        if filter is Filter.descuento:
            items.sort(key=_discount, reverse=True)
        return items[:limit]

    async def product(self, store: str, external_id: str, url: str | None = None) -> StoreItem | None:
        if not url:
            raise StoreHttpError(400, f"{store}: indica url (se lee la ficha del producto)")
        try:
            html = await curl_get(url)
        except StoreHttpError as e:
            if e.status == 404:
                return None
            raise
        return from_product_page(html, url, self.store)

    async def categories(self, store: str) -> list[str]:
        """Categorías del menú de la portada de Perú (una por código)."""
        html = await curl_get(f"{self.store.base_url}/pe")
        seen: dict[str, str] = {}
        for path, code in _CAT.findall(html):
            seen.setdefault(code, path)
        return sorted(seen.values())
