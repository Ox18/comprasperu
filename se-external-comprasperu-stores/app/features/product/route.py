from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.features.product import controller
from app.features.product.schemas import ProductQuery, ProductResponse
from app.middlewares.auth import require_key

router = APIRouter(dependencies=[Depends(require_key)])


@router.get("/producto", response_model=ProductResponse)
async def producto(query: Annotated[ProductQuery, Query()]):
    """GET /producto?tienda=tottus&id=113712230 — lo usa jb-comprasperu-watch."""
    return await controller.get_product(query)
