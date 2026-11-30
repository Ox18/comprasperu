from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.features.search import controller
from app.features.search.schemas import SearchQuery, SearchResponse
from app.middlewares.auth import require_key

router = APIRouter(dependencies=[Depends(require_key)])


@router.get("/buscar", response_model=SearchResponse)
async def buscar(query: Annotated[SearchQuery, Query()]):
    """GET /buscar?tienda=plazavea&q=iphone&limite=24"""
    return await controller.search(query)
