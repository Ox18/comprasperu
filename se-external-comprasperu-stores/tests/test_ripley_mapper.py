from app.providers.mappers.ripley_mapper import find_products, from_detail, from_listing
from app.shared.stores import STORES

LISTED = {"sku": "2065378044184", "name": "CELULAR MOTOROLA MOTO G06 128GB", "brand": "MOTOROLA",
          "priceNumber": 469, "masterPriceNumber": 799, "ripleyPriceNumber": 429, "parentProductID": "2065378044177"}


def test_listado_arma_link_y_tarjeta_ripley():
    i = from_listing(LISTED, STORES["ripley"], "/tecnologia/celulares")
    assert (i.price, i.list_price, i.card_prices) == (469.0, 799.0, {"Tarjeta Ripley": 429.0})
    assert i.url == "https://simple.ripley.com.pe/celular-motorola-moto-g06-128gb-2065378044177"
    assert i.key.startswith("m|motorola")


def test_find_products_toma_la_lista_mas_grande():
    data = {"a": {"products": [LISTED, LISTED]}, "b": {"items": [LISTED]}}
    assert len(find_products(data)) == 2


def test_ficha_usa_parentpricestock_y_la_variante_pedida():
    product = {"name": "X", "brand": "B", "variants": [{"sku": "111"}, {"sku": "222"}],
               "parentpricestock": {"stock": True, "price": {"master": {"valueNumber": 100}, "sale": {"valueNumber": 60},
                                                             "ripley": {"valueNumber": 55}}}}
    i = from_detail(product, STORES["ripley"], "https://simple.ripley.com.pe/x", "222")
    assert (i.external_id, i.price, i.list_price, i.card_prices) == ("222", 60.0, 100.0, {"Tarjeta Ripley": 55.0})
