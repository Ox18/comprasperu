from app.providers.implements.vtex_provider import ORDER
from app.providers.mappers.vtex_mapper import to_store_item
from app.shared.stores import STORES
from app.shared.types import Filter

RAW = {
    "productId": "123", "productName": "Televisor Samsung 55 Crystal UHD 4K", "brand": "Samsung",
    "linkText": "televisor-samsung-55", "categories": ["/Tecnología/Televisores/"],
    "items": [{"images": [{"imageUrl": "https://img/1.jpg"}], "sellers": [{"commertialOffer": {
        "Price": 1999.0, "ListPrice": 2999.0, "PriceWithoutDiscount": 1999.0, "AvailableQuantity": 5,
        "PromotionTeasers": [
            {"Name": "[TCENCO] Dscto TC Metro", "Effects": {"Parameters": [{"Name": "MaximumUnitPriceDiscount", "Value": "179900"}]}},
            {"Name": "Delivery gratis", "Effects": {"Parameters": [{"Name": "NominalDiscount", "Value": "10"}]}},
        ]}}]}],
}


def test_mapea_precio_antes_tarjetas_y_clave():
    i = to_store_item(RAW, STORES["metro"])
    assert i.external_id == "123" and i.price == 1999.0 and i.list_price == 2999.0
    assert i.card_prices == {"Tarjeta Cencosud": 1799.0} and i.card_name == "Tarjeta Cencosud"
    assert i.url == "https://www.metro.pe/televisor-samsung-55/p" and i.image_url == "https://img/1.jpg"
    assert i.category == "tecnologia" and i.key.startswith("m|samsung")


def test_sin_precio_no_se_devuelve():
    raw = dict(RAW, items=[{"sellers": [{"commertialOffer": {"Price": 0}}]}])
    assert to_store_item(raw, STORES["metro"]) is None


def test_todos_los_filtros_tienen_orden_vtex():
    assert set(ORDER) == set(Filter)
