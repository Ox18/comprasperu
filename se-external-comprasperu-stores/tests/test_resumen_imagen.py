import asyncio
import io

from PIL import Image

from app.features.summary_image.schemas import SummaryImageRequest
from app.features.summary_image.services.implements.summary_image_service_impl import SummaryImageServiceImpl


def test_una_sola_imagen_con_todo_el_top_en_dos_columnas():
    req = SummaryImageRequest(title="Top 3 ofertas", subtitle="prueba", items=[
        {"title": "Lámpara Colgante " * 6, "price": 9.9, "list_price": 119.9, "pct": 92, "store": "Plaza Vea"},
        {"title": "Silla", "price": 209, "list_price": 1329.9, "pct": 84, "store": "Sodimac", "image_url": "http://no-https"},
        {"title": "Juego PS5", "price": 49, "list_price": 289, "pct": 83, "store": "Metro"},
    ])
    png = asyncio.run(SummaryImageServiceImpl().render(req))
    img = Image.open(io.BytesIO(png))
    assert img.format == "PNG" and img.width == 1080 and img.height == 250 + 2 * 580 + 40 + 170  # 3 → 2 filas
