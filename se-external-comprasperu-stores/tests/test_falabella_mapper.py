from app.providers.implements.falabella_provider import SORT
from app.providers.mappers.falabella_mapper import from_product_page, to_store_item
from app.shared.stores import STORES
from app.shared.types import Filter

RAW = {"productId": "157545545", "displayName": "GALAXY S25 ULTRA 256GB", "brand": "SAMSUNG",
       "url": "/falabella-pe/product/157545545/galaxy", "mediaUrls": ["https://img/1"],
       "prices": [{"type": "cmrPrice", "price": ["2,929"]}, {"type": "eventPrice", "price": ["3,099"]},
                  {"type": "normalPrice", "price": ["6,549"], "crossed": True}]}


def test_listado_precio_antes_y_cmr():
    # La categoría de la tienda ayuda a reconocer el modelo (clave m|marca|modelo).
    i = to_store_item(RAW, STORES["falabella"], "/falabella-pe/category/cat760706/Celulares-y-Telefonos")
    assert (i.price, i.list_price, i.card_prices) == (3099.0, 6549.0, {"CMR": 2929.0})
    assert i.url == "https://www.falabella.com.pe/falabella-pe/product/157545545/galaxy"
    assert i.key.startswith("m|samsung")


def test_otro_medio_de_pago_sale_con_su_nombre():
    raw = dict(RAW, prices=RAW["prices"] + [{"type": "bancoFalabellaPrice", "price": ["2,899"]}])
    assert to_store_item(raw, STORES["falabella"]).card_prices == {"CMR": 2929.0, "Banco Falabella": 2899.0}


def test_ficha_usa_la_variante_principal():
    pd = {"id": "1", "name": "X", "brandName": "B", "primaryVariantId": "v2",
          "variants": [{"id": "v1", "prices": [{"type": "eventPrice", "price": ["10"]}]},
                       {"id": "v2", "prices": [{"type": "eventPrice", "price": ["20"]}]}]}
    assert to_store_item(from_product_page(pd) | {"url": "/x"}, STORES["tottus"]).price == 20.0


def test_todos_los_filtros_tienen_orden():
    assert set(SORT) == set(Filter)
