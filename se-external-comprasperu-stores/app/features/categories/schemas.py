from pydantic import BaseModel, Field


class CategoriesQuery(BaseModel):
    tienda: str = Field(min_length=1, max_length=40)


class CategoriesResponse(BaseModel):
    store: str
    count: int
    categories: list[str]
