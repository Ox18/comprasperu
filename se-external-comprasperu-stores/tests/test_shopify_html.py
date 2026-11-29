from selectolax.parser import HTMLParser

from app.providers.implements.html_provider import OPTIONS, parse_card
from app.providers.mappers.shopify_mapper import to_store_item
from app.shared.http import to_float
from app.shared.stores import STORES

SHOPIFY = {"id": 99, "title": "Zapatilla Old Skool", "handle": "old-skool", "vendor": "Vans", "product_type": "Zapatillas",
           "images": [{"src": "https://img/1"}],
           "variants": [{"id": 1, "title": "40", "price": "299.90", "compare_at_price": "299.90", "available": True},
                        {"id": 2, "title": "41", "price": "149.90", "compare_at_price": "299.90", "available": True},
                        {"id": 3, "title": "42", "price": "99.90", "compare_at_price": "299.90", "available": False}]}


def test_shopify_toma_la_variante_disponible_con_mas_descuento():
    i = to_store_item(SHOPIFY, STORES["vans"])
    assert (i.price, i.list_price) == (149.9, 299.9)
    assert i.url == "https://vans.com.pe/products/old-skool?variant=2" and "talla/color 41" in i.title


def test_shopify_respeta_la_variante_del_link():
    assert to_store_item(SHOPIFY, STORES["vans"], "1").price == 299.9


def test_html_magento():
    html = """<div class="product-item-info"><a class="product-item-link" href="/run-star">Run Star Trainer</a>
      <div class="price-box" data-product-id="485265">
        <span data-price-type="finalPrice" data-price-amount="149.95"></span>
        <span data-price-type="oldPrice" data-price-amount="299.9"></span></div>
      <span class="brand">Converse</span><img class="product-image-photo" src="//img/1.jpg"></div>"""
    card = HTMLParser(html).css_first(".product-item-info")
    i = parse_card(card, STORES["coliseum"], OPTIONS["coliseum"])
    assert (i.external_id, i.price, i.list_price, i.brand) == ("485265", 149.95, 299.9, "Converse")
    assert i.url == "https://www.coliseum.com.pe/run-star" and i.image_url == "https://img/1.jpg"


def test_precio_con_rango_toma_el_menor():
    assert to_float("S/ 4,899 - S/ 4,949") == 4899.0 and to_float("1,999.00") == 1999.0 and to_float(12) == 12.0
