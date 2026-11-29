from typing import Protocol

from app.features.categories.schemas import CategoriesQuery, CategoriesResponse


class CategoriesService(Protocol):
    async def list(self, query: CategoriesQuery) -> CategoriesResponse: ...
