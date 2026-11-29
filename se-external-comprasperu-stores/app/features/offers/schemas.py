from pydantic import BaseModel, Field

from app.shared.types import Filter, StoreItem


class OffersQuery(BaseModel):
    tienda: str = Field(min_length=1, max_length=40)
    filtro: Filter = Filter.descuento
    limite: int = Field(default=50, ge=1, le=100)
    page: int = Field(default=1, ge=1, le=200)
    # Falabella y Tottus: ruta de categoría («/falabella-pe/category/cat123/Nombre») o texto de búsqueda.
    categoria: str | None = Field(default=None, max_length=300)


class OffersResponse(BaseModel):
    store: str
    filter: Filter
    page: int
    limit: int
    role: str
    count: int
    items: list[StoreItem]
