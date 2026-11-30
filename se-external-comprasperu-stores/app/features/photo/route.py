from typing import Annotated

from fastapi import APIRouter, Query, Response

from app.features.photo import controller

# Sin clave: la pide Telegram (no puede mandar cabeceras). Solo sirve fotos de los dominios de PHOTO_HOSTS.
router = APIRouter()


@router.get("/foto")
async def foto(url: Annotated[str, Query(min_length=8, max_length=1000)]) -> Response:
    """GET /foto?url=... — jb-comprasperu-egress se la pasa a Telegram en vez del link de la tienda."""
    data = await controller.jpeg(url)
    if data is None:
        return Response(status_code=404)
    return Response(content=data, media_type="image/jpeg", headers={"cache-control": "public, max-age=86400"})
