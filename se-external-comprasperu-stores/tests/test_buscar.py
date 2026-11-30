"""GET /buscar: validación, supported=false y mapeo por plataforma, sin red (se reemplazan los clientes HTTP)."""
import json

import httpx
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.providers.implements import algolia_provider, falabella_provider, shopify_provider, vtex_provider
from tests.test_shopify_html import SHOPIFY
from tests.test_vtex_mapper import RAW as VTEX_RAW

client = TestClient(app)


def test_buscar_valida_parametros():
    assert client.get("/buscar?tienda=plazavea").status_code == 422             # falta q
    assert client.get("/buscar?tienda=plazavea&q=").status_code == 422
    assert client.get("/buscar?tienda=plazavea&q=tv&limite=51").status_code == 422
    assert client.get("/buscar?tienda=plazavea&q=tv&limite=0").status_code == 422


def test_buscar_tienda_sin_proveedor_responde_501():
    assert client.get("/buscar?tienda=adidas&q=zapatilla").status_code == 501


@pytest.mark.parametrize("tienda", ["ripley", "puma", "marathon", "nike", "efe", "vivanda"])
def test_buscar_plataforma_sin_busqueda_responde_supported_false(tienda):
    r = client.get(f"/buscar?tienda={tienda}&q=zapatilla")
    assert r.status_code == 200
    body = r.json()
    assert body["supported"] is False and body["items"] == [] and body["count"] == 0 and body["store"] == tienda


def test_buscar_respeta_tiendas_permitidas(monkeypatch):
    from app.features.search.services.implements import search_service_impl
    monkeypatch.setattr(search_service_impl, "ALLOWED_STORES", {"ripley"})
    assert client.get("/buscar?tienda=plazavea&q=tv").status_code == 400


def test_buscar_vtex_usa_ft_y_mapea(monkeypatch):
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen.update(request.url.params)
        seen["path"] = request.url.path
        return httpx.Response(200, json=[VTEX_RAW])

    monkeypatch.setattr(vtex_provider, "client_for", lambda base: httpx.AsyncClient(
        base_url=base, transport=httpx.MockTransport(handler)))
    r = client.get("/buscar?tienda=plazavea&q=televisor samsung&limite=5")
    body = r.json()
    assert r.status_code == 200 and body["supported"] is True and body["count"] == 1
    assert seen["ft"] == "televisor samsung" and (seen["_from"], seen["_to"]) == ("0", "4")
    assert seen["path"] == vtex_provider.SEARCH
    item = body["items"][0]
    assert (item["external_id"], item["price"], item["list_price"]) == ("123", 1999.0, 2999.0)


def test_buscar_falabella_usa_el_buscador_de_la_tienda(monkeypatch):
    urls = []

    async def fake_curl(url, timeout=40):
        urls.append(url)
        return '<script id="__NEXT_DATA__">{"props": {"pageProps": {"results": []}}}</script>'
    monkeypatch.setattr(falabella_provider, "curl_get", fake_curl)
    assert client.get("/buscar?tienda=sodimac&q=/taladro").json()["supported"] is True
    assert client.get("/buscar?tienda=tottus&q=leche").json()["supported"] is True
    assert urls == ["https://www.sodimac.com.pe/sodimac-pe/buscar?Ntt=taladro&sortBy=_score%2Cdesc&page=1",
                    "https://www.tottus.com.pe/tottus-pe/buscar?Ntt=leche&sortBy=_score%2Cdesc&page=1"]


SUGGEST = {"resources": {"results": {"products": [
    {"id": 7, "handle": "old-skool", "title": "Zapatillas Old Skool", "vendor": "Vans", "type": "Zapatillas",
     "image": "https://img/1", "available": True, "price": "199.20", "price_min": "199.20", "price_max": "199.20",
     "compare_at_price_min": "249.00", "compare_at_price_max": "249.00"},
    {"id": 8, "handle": "agotada", "title": "Agotada", "available": False, "price": "99.00"}]}}}


def test_buscar_shopify_una_sola_peticion_y_mapeo(monkeypatch):
    urls = []

    async def fake_curl(url, timeout=40):
        urls.append(url)
        return json.dumps(SUGGEST)
    monkeypatch.setattr(shopify_provider, "curl_get", fake_curl)
    body = client.get("/buscar?tienda=vans&q=old skool&limite=30").json()
    assert len(urls) == 1 and "q=old%20skool" in urls[0] and "resources%5Blimit%5D=10" in urls[0]
    assert body["count"] == 1
    item = body["items"][0]
    assert (item["external_id"], item["price"], item["list_price"]) == ("7", 199.2, 249.0)
    assert item["url"] == "https://vans.com.pe/products/old-skool" and item["brand"] == "Vans"


def test_buscar_shopify_precio_antes_ambiguo_no_se_inventa():
    p = dict(SUGGEST["resources"]["results"]["products"][0], price_min="99", price_max="199",
             compare_at_price_min="0", compare_at_price_max="249")
    item = shopify_provider.ShopifyProvider(shopify_provider.StoreConfig(
        "vans", "Vans", "shopify", "https://vans.com.pe", brand="Vans"))._from_suggest(p)
    assert item.price == 99.0 and item.list_price is None


def test_buscar_algolia_pasa_la_palabra(monkeypatch):
    sent = {}

    async def fake_query(self, params):
        sent.update(params)
        return {"hits": []}
    monkeypatch.setattr(algolia_provider.AlgoliaProvider, "_query", fake_query)
    body = client.get("/buscar?tienda=inkafarma&q=paracetamol&limite=10").json()
    assert body["supported"] is True and body["items"] == []
    assert sent["query"] == "paracetamol" and sent["hitsPerPage"] == 10
