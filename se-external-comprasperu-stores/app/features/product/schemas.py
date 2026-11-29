from pydantic import BaseModel, Field

from app.shared.types import StoreItem


class ProductQuery(BaseModel):
    tienda: str = Field(min_length=1, max_length=40)
    id: str = Field(min_length=1, max_length=200)
    # Link del producto: obligatorio en Ripley (no busca por id); las demás lo ignoran.
    url: str | None = Field(default=None, max_length=1000)


class ProductResponse(BaseModel):
    store: str
    role: str
    items: list[StoreItem]  # 0 o 1 elemento: mismo formato que /ofertas
