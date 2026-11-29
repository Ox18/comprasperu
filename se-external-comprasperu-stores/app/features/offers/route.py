from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.features.offers import controller
from app.features.offers.schemas import OffersQuery, OffersResponse
from app.middlewares.auth import require_key

router = APIRouter(dependencies=[Depends(require_key)])


@router.get("/ofertas", response_model=OffersResponse)
async def ofertas(query: Annotated[OffersQuery, Query()]):
    """GET /ofertas?tienda=tottus&filtro=descuento&limite=50&page=1"""
    return await controller.list_offers(query)
