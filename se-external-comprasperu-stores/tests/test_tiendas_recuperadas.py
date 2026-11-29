"""Lectores sumados el 2026-11-29: Inkafarma/Mifarma (Algolia), Vivanda (cord), Puma, Implementos y fichas Magento."""
import json

from app.providers.implements.cord_provider import flight_text, initial_products, product_in_page
from app.providers.implements.html_provider import parse_magento_page
from app.providers.implements.implementos_provider import to_store_item as implementos_item
from app.providers.implements.puma_provider import _query_data, to_store_item as puma_item
from app.providers.mappers.algolia_mapper import from_detail, from_hit
from app.providers.mappers.cord_mapper import to_store_item as cord_item
from app.shared.stores import STORES

CORD_PRODUCT = {
    "productId": "a2c1ac83b16978e", "productRefId": "994931", "name": "Mayonesa ALACENA Doypack 475g",
    "categories": [{"permalink": "abarrotes"}, {"permalink": "abarrotes/salsas"}],
    "skus": [{"seller": {"prices": [{"type": "PROMOTIONAL_GENERAL", "value": 11.9}, {"type": "REGULAR", "value": 13.99}],
                         "availableUnits": 445}}],
    "images": [{"url": "https://assets.example/may.jpeg"}], "brand": {"name": "ALACENA"},
    "seo": {"permalink": "mayonesa-alacena-doypack-475g"},
    "pricing": {"regularPrice": {"amount": 13.99}, "finalPrice": {"amount": 11.9}}, "stock": {"available": True},
}


def _push(payload: str) -> str:
    return f'<script>self.__next_f.push([1,{json.dumps(payload)}])</script>'


def test_algolia_hit_con_promocion_y_tarjeta():
    hit = {"objectID": "036051", "name": "Gel Limpiador CeraVe", "brand": "CERAVE", "uri": "gel-cerave",
           "image": "https://img/036051X.jpg", "priceList": 104.9, "pricePromo": 73.4, "priceWithCard": 69.7,
           "category": ["Cuidado Facial"]}
    i = from_hit(hit, STORES["inkafarma"])
    assert (i.price, i.list_price, i.card_price) == (73.4, 104.9, 69.7)
    assert i.url == "https://inkafarma.pe/producto/gel-cerave/036051"


def test_algolia_hit_sin_promocion_usa_precio_normal():
    i = from_hit({"objectID": "1", "name": "X", "uri": "x", "priceList": 20, "pricePromo": 0}, STORES["mifarma"])
    assert i.price == 20 and i.list_price is None


def test_algolia_detalle_sin_stock():
    d = {"id": "9", "name": "Y", "slug": "y", "price": 50, "priceAllPaymentMethod": 40, "stock": 0,
         "productStatus": "AVAILABLE", "imageList": [{"url": "https://img/y.jpg"}]}
    i = from_detail(d, STORES["inkafarma"])
    assert (i.price, i.list_price, i.in_stock, i.image_url) == (40, 50, False, "https://img/y.jpg")


def test_cord_listado_desde_next_f():
    data = '1:["$","div",null,{"initialProducts":' + json.dumps({"products": [CORD_PRODUCT]}) + "}]"
    text = flight_text(_push(data[:40]) + _push(data[40:]))  # Next.js parte el JSON en trozos
    [raw] = initial_products(text)
    i = cord_item(raw, STORES["vivanda"])
    assert (i.external_id, i.price, i.list_price, i.brand) == ("994931", 11.9, 13.99, "ALACENA")
    assert i.url == "https://www.vivanda.com.pe/mayonesa-alacena-doypack-475g/p"


def test_cord_ficha_por_precios_del_vendedor():
    raw = {k: v for k, v in CORD_PRODUCT.items() if k not in ("pricing", "stock")}
    text = flight_text(_push('x:{"product":' + json.dumps(raw) + "}"))
    i = cord_item(product_in_page(text, "994931"), STORES["vivanda"])
    assert (i.price, i.list_price, i.in_stock) == (11.9, 13.99, True)


def test_puma_listado():
    state = {"__PRELOADED_STATE__": {"__reactQuery": {"queries": [{
        "queryHash": '["/product-search",{}]',
        "state": {"data": {"pages": [{"hits": [{
            "productId": "634398_01", "productName": "Casaca T7 hombre", "c_salePrice": 151.6, "c_listPrice": 379,
            "c_canonicalUrl": "/pd/casaca-t7/634398.html?color=01",
            "imageGroups": [{"images": [{"link": "https://images.puma.com/634398.png"}]}]}]}]}}}]}}}
    html = f'<script id="mobify-data" type="application/json">{json.dumps(state)}</script>'
    [hit] = _query_data(html, "/product-search")["pages"][0]["hits"]
    i = puma_item(hit, STORES["puma"])
    assert (i.price, i.list_price, i.brand) == (151.6, 379, "Puma")
    assert i.url == "https://pe.puma.com/pd/casaca-t7/634398.html?color=01"


def test_implementos_sin_precio_tachado():
    a = {"sku": "RANFRE0056", "name": "Soporte leva 38 mm", "brand": "RANDON  ", "priceInfo": {"price": 99.9},
         "price": 84.66, "images": {"250": ["https://api.implementos.com.pe/file/sku/250/RANFRE0056_1"]},
         "hasStock": True}
    i = implementos_item(a, STORES["implementos"])
    assert (i.price, i.list_price, i.brand) == (99.9, None, "RANDON")  # con IGV, sin tachado


def test_ficha_magento_toma_el_bloque_principal():
    html = """<html><head><meta property="og:image" content="https://tnf/img.jpg?x=1"></head><body>
      <div class="product-info-main"><h1 class="page-title"><span>MEN'S GLACIER FLEECE</span></h1>
        <div class="price-box" data-product-id="2736744">
          <span data-price-type="finalPrice" data-price-amount="213.8"></span>
          <span data-price-type="oldPrice" data-price-amount="429"></span></div></div>
      <div class="related"><div class="price-box" data-product-id="1">
          <span data-price-type="finalPrice" data-price-amount="9"></span></div></div></body></html>"""
    i = parse_magento_page(html, "https://www.thenorthface.com.pe/x", STORES["thenorthface"])
    assert (i.external_id, i.price, i.list_price, i.image_url) == ("2736744", 213.8, 429, "https://tnf/img.jpg")


def test_marathon_listado_con_promocion():
    from app.providers.implements.hybris_provider import to_store_item as marathon_item
    raw = {"code": "bt_SU_10877969", "name": "adidas Milano 23 Extra Larga 1 Par",
           "url": "/productos/marca/adidas/adidas-milano-23/p/bt_SU_10877969", "price": {"value": 39.9},
           "brand": {"name": "ADIDAS"}, "images": [{"url": "//media.marathon.store/p/1.jpg"}],
           "stock": {"stockLevelStatus": {"code": "outOfStock"}},
           "marketingPromotion": {"enabledPromotion": {"priceWithDiscount": {"value": 19.95}}}}
    i = marathon_item(raw, STORES["marathon"])
    assert (i.price, i.list_price, i.brand, i.in_stock) == (19.95, 39.9, "Adidas", True)
    assert i.url == "https://www.marathon.store/pe/productos/marca/adidas/adidas-milano-23/p/bt_SU_10877969"
    assert i.image_url == "https://media.marathon.store/p/1.jpg"


def test_marathon_ficha_campos_ocultos():
    from app.providers.implements.hybris_provider import from_product_page
    html = ('<input type="hidden" id="sfName" value="adidas Milano 23"/><input id="sfId" value="bt_SU_1"/>'
            '<input id="sfPrice" value="39.90"/><input id="sfListPrice" value="19.95"/><input id="sfMarca" value="ADIDAS"/>')
    i = from_product_page(html, "https://www.marathon.store/pe/x/p/bt_SU_1", STORES["marathon"])
    assert (i.price, i.list_price, i.external_id) == (19.95, 39.9, "bt_SU_1")
