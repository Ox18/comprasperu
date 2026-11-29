from app.features.product.schemas import ProductQuery, ProductResponse
from app.features.product.services.implements.product_service_impl import ProductServiceImpl
from app.features.product.services.product_service import ProductService

service: ProductService = ProductServiceImpl()


async def get_product(query: ProductQuery) -> ProductResponse:
    return await service.get(query)
