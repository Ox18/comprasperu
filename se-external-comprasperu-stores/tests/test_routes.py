from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health():
    assert client.get("/health").json()["ok"] is True


def test_ofertas_valida_parametros():
    assert client.get("/ofertas").status_code == 422                       # falta tienda
    assert client.get("/ofertas?tienda=sodimac&filtro=xx").status_code == 422
    assert client.get("/ofertas?tienda=sodimac&limite=500").status_code == 422


def test_tienda_sin_proveedor_responde_501():
    r = client.get("/ofertas?tienda=adidas&filtro=descuento")  # sin lector: bloquea a todo lo que no sea navegador
    assert r.status_code == 501


def test_producto_sin_proveedor_responde_501():
    assert client.get("/producto?tienda=adidas&id=1").status_code == 501


def test_producto_que_ya_no_existe_responde_vacio(monkeypatch):
    from app.providers.implements import shopify_provider
    from app.shared.http import StoreHttpError

    async def gone(*_a, **_k):
        raise StoreHttpError(404, "no existe")
    monkeypatch.setattr(shopify_provider, "curl_get", gone)
    r = client.get("/producto?tienda=columbia&id=1&url=https://columbia.pe/products/x")
    assert r.status_code == 200 and r.json()["items"] == []
