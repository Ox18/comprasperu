"""Vivanda (plataforma «cord» de Intercorp, Next.js). Revisado 2026-11-29: ya no es VTEX.

Los productos vienen en el HTML (self.__next_f → "initialProducts"): 24 por dirección, sin paginación (la tienda
ignora page y size en la web; su API paginada pide una sesión de invitado y no se usa). Por eso se cubre con muchas
direcciones: cada categoría y subcategoría y las colecciones de ofertas (/collection/<slug>), con el orden de la tienda:
  menor-precio → price_asc   mayor-precio → price_desc   nuevos → releaseDate_desc   recomendados → score_desc
  descuento    → la tienda no ordena por descuento: se lee la dirección y se ordena dentro de la página.
categoria = «/abarrotes», «/abarrotes/arroz», «/collection/<slug>» o un texto de búsqueda.
/producto usa el link guardado (<permalink>/p).
"""
from __future__ import annotations

import json
import re
from urllib.parse import quote

from app.providers.mappers.cord_mapper import to_store_item
from app.shared.http import StoreHttpError, curl_get
from app.shared.stores import StoreConfig
from app.shared.types import Filter, StoreItem

SORT = {Filter.menor_precio: "price_asc", Filter.mayor_precio: "price_desc", Filter.nuevos: "releaseDate_desc",
        Filter.recomendados: "score_desc", Filter.descuento: "score_desc"}
_PUSH = re.compile(r'self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)')
_SKIP = ("/institucional", "/collection", "/search", "/cuenta", "/carrito", "/checkout", "/tiendas", "/marcas")


def flight_text(html: str) -> str:
    """Une los trozos que Next.js manda en self.__next_f (JSON escapado dentro de strings)."""
    return "".join(json.loads(f'"{m}"') for m in _PUSH.findall(html))


def _object_at(text: str, start: int) -> dict | None:
    depth, in_str, esc = 0, False, False
    for k in range(start, len(text)):
        c = text[k]
        if in_str:
            esc = (c == "\\") and not esc
            if c == '"' and not esc:
                in_str = False
            elif c != "\\":
                esc = False
            continue
        if c == '"':
            in_str = True
        elif c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
            if depth == 0:
                try:
                    return json.loads(text[start:k + 1])
                except ValueError:
                    return None
    return None


def initial_products(text: str) -> list[dict]:
    i = text.find('"initialProducts":')
    if i < 0:
        return []
    obj = _object_at(text, text.index("{", i))
    return (obj or {}).get("products") or []


def product_in_page(text: str, ext_id: str) -> dict | None:
    """El objeto del producto en la ficha: el que empieza en {"productId" y trae este productRefId."""
    for m in re.finditer(r'\{"productId":', text):
        obj = _object_at(text, m.start())
        if obj and str(obj.get("productRefId") or obj.get("externalId")) == ext_id:
            return obj
    return None


def _discount(i: StoreItem) -> float:
    return 1 - i.price / i.list_price if i.list_price else 0.0


class CordProvider:
    def __init__(self, store: StoreConfig):
        self.store = store

    def _path(self, category: str) -> str:
        if category.startswith("/"):
            return category
        return f"/search?q={quote(category)}"

    async def offers(self, store: str, filter: Filter, limit: int, page: int,
                     category: str | None = None) -> list[StoreItem]:
        if not category:
            raise StoreHttpError(400, f"{store}: indica categoria (ruta, colección o búsqueda)")
        if page > 1:
            return []  # la web siempre entrega la primera página
        path = self._path(category)
        sep = "&" if "?" in path else "?"
        text = flight_text(await curl_get(f"{self.store.base_url}{path}{sep}sort={SORT[filter]}"))
        seen: dict[str, StoreItem] = {}
        for i in (to_store_item(r, self.store) for r in initial_products(text)):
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
            text = flight_text(await curl_get(url))
        except StoreHttpError as e:
            if e.status == 404:
                return None
            raise
        raw = product_in_page(text, external_id)
        return to_store_item(raw, self.store) if raw else None

    async def categories(self, store: str) -> list[str]:
        """Categorías del menú, sus subcategorías y las colecciones de ofertas de la portada."""
        html = await curl_get(self.store.base_url + "/")
        tops = sorted({h for h in re.findall(r'href="(/[a-z0-9\-]+)"', html)
                       if not h.startswith(_SKIP) and not h.endswith("/p")})
        collections = sorted(set(re.findall(r'href="(/collection/[a-z0-9\-]+)"', html)))
        subs: set[str] = set()
        for top in tops:
            try:
                text = flight_text(await curl_get(self.store.base_url + top))
            except StoreHttpError:
                continue
            if '"initialProducts":' not in text:
                continue  # no era una categoría
            subs.add(top)
            subs.update("/" + p for p in re.findall(rf'"permalink":"({re.escape(top[1:])}/[a-z0-9\-/]+)"', text))
        return collections + sorted(subs)
