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
    r = client.get("/ofertas?tienda=marathon&filtro=descuento")  # bloqueada: sin proveedor
    assert r.status_code == 501


def test_producto_sin_proveedor_responde_501():
    assert client.get("/producto?tienda=marathon&id=1").status_code == 501
