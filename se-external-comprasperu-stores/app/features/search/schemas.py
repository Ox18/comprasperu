from pydantic import BaseModel, Field

from app.shared.types import StoreItem


class SearchQuery(BaseModel):
    tienda: str = Field(min_length=1, max_length=40)
    q: str = Field(min_length=1, max_length=120)
    limite: int = Field(default=24, ge=1, le=50)


class SearchResponse(BaseModel):
    store: str
    query: str
    limit: int
    role: str
    supported: bool  # false: la plataforma de esta tienda aún no tiene búsqueda por texto (items vacío)
    count: int
    items: list[StoreItem]
