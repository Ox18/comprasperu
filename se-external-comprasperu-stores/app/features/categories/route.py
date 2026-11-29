from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.features.categories import controller
from app.features.categories.schemas import CategoriesQuery, CategoriesResponse
from app.middlewares.auth import require_key

router = APIRouter(dependencies=[Depends(require_key)])


@router.get("/categorias", response_model=CategoriesResponse)
async def categorias(query: Annotated[CategoriesQuery, Query()]):
    """GET /categorias?tienda=falabella — rutas para armar los targets de ingress (vacío si la tienda no las necesita)."""
    return await controller.list_categories(query)
