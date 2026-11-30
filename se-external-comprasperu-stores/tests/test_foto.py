import asyncio

from app.features.photo.services.implements.photo_service_impl import PhotoServiceImpl


def test_no_es_proxy_abierto():
    svc = PhotoServiceImpl()
    assert asyncio.run(svc.jpeg("https://example.com/a.jpg")) is None
    assert asyncio.run(svc.jpeg("http://media.sodimac.com.pe/x")) is None
