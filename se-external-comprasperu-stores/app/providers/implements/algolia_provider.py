"""Inkafarma y Mifarma (Intercorp). Revisado 2026-11-29.

Listado: el buscador Algolia que usa su propia web, con la clave pública de solo búsqueda que la web publica en su
JavaScript (la misma que usa cualquier visitante). Algolia no ordena por descuento, pero filtra:
  descuento    → discountRate ≥ 30 (lo que la tienda ya marca como rebaja), y se ordena dentro de la página
  menor/mayor-precio, nuevos, recomendados → sin filtro, orden de relevancia de la tienda; se ordena dentro de la página
100 por página y hasta 10 páginas por consulta (Algolia no pasa de 1,000 resultados): para cubrir más, ingress
pasa una categoría (departamento, p. ej. «Belleza»; lista en /categorias).
/producto: su API de detalle por sku (precio normal, precio de oferta, con tarjeta y stock).
"""
from __future__ import annotations

import json
from urllib.parse import urlencode

import httpx

from app.providers.mappers.algolia_mapper import from_detail, from_hit
from app.shared.http import USER_AGENT, StoreHttpError
from app.shared.stores import StoreConfig
from app.shared.types import Filter, StoreItem

# Claves públicas de solo búsqueda, tal como las publica cada web (no son secretos nuestros).
SITES = {
    "inkafarma": {"app": "15W622LAQ4", "key": "eb3261874e9b933efab019b04acff834", "detail": "fp-expc-ecommerce-ikf"},
    "mifarma": {"app": "O74E6QKJ1F", "key": "b65e33077a0664869c7f2544d5f1e332", "detail": "fp-expc-ecommerce-mf"},
}
DETAIL_URL = "https://security-gateway-ms-aws.fapeti.com/{svc}/api/v1/products/detail/{sku}"
PAGE_SIZE = 100
MAX_PAGES = 10
MIN_DISCOUNT = 30


def _discount(i: StoreItem) -> float:
    return 1 - i.price / i.list_price if i.list_price else 0.0


class AlgoliaProvider:
    def __init__(self, store: StoreConfig):
        self.store = store
        self.site = SITES[store.slug]

    async def _query(self, params: dict) -> dict:
        url = f"https://{self.site['app']}-dsn.algolia.net/1/indexes/*/queries"
        headers = {"x-algolia-application-id": self.site["app"], "x-algolia-api-key": self.site["key"],
                   "Origin": self.store.base_url, "User-Agent": USER_AGENT}
        body = {"requests": [{"indexName": "products", "params": urlencode(params)}]}
        async with httpx.AsyncClient(timeout=25) as c:
            r = await c.post(url, headers=headers, json=body)
        if r.status_code != 200:
            raise StoreHttpError(r.status_code, f"{self.store.slug}: buscador {r.text[:120]}")
        return r.json()["results"][0]

    async def offers(self, store: str, filter: Filter, limit: int, page: int,
                     category: str | None = None) -> list[StoreItem]:
        if page > MAX_PAGES:
            return []
        facets = [["channels:WEB"]]
        if category:
            facets.append([f"department:{category}"])
        params = {"query": "", "hitsPerPage": PAGE_SIZE, "page": page - 1, "facetFilters": json.dumps(facets),
                  "attributesToHighlight": "[]"}
        if filter is Filter.descuento:
            params["numericFilters"] = json.dumps([f"discountRate>={MIN_DISCOUNT}"])
        result = await self._query(params)
        seen: dict[str, StoreItem] = {}
        for i in (from_hit(h, self.store) for h in result.get("hits") or []):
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

    async def search(self, store: str, query: str, limit: int) -> list[StoreItem]:
        """El mismo buscador Algolia de la web, con la palabra del usuario (orden de relevancia de la tienda)."""
        result = await self._query({"query": query, "hitsPerPage": min(limit, PAGE_SIZE), "page": 0,
                                    "facetFilters": json.dumps([["channels:WEB"]]), "attributesToHighlight": "[]"})
        seen: dict[str, StoreItem] = {}
        for i in (from_hit(h, self.store) for h in result.get("hits") or []):
            if i and i.external_id not in seen:
                seen[i.external_id] = i
        return list(seen.values())[:limit]

    async def product(self, store: str, external_id: str, url: str | None = None) -> StoreItem | None:
        async with httpx.AsyncClient(timeout=25, headers={"User-Agent": USER_AGENT}) as c:
            r = await c.get(DETAIL_URL.format(svc=self.site["detail"], sku=external_id))
        if r.status_code == 404:
            return None
        if r.status_code != 200:
            raise StoreHttpError(r.status_code, f"{store}: detalle {r.text[:120]}")
        return from_detail(r.json(), self.store)

    async def categories(self, store: str) -> list[str]:
        """Departamentos con productos (se usan como categoria en /ofertas)."""
        result = await self._query({"query": "", "hitsPerPage": 0, "facets": json.dumps(["department"]),
                                    "facetFilters": json.dumps([["channels:WEB"]])})
        return sorted((result.get("facets") or {}).get("department", {}))
