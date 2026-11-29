from typing import Protocol

from app.features.product.schemas import ProductQuery, ProductResponse


class ProductService(Protocol):
    async def get(self, query: ProductQuery) -> ProductResponse: ...
