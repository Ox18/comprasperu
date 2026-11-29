from app.features.categories.schemas import CategoriesQuery, CategoriesResponse
from app.features.categories.services.categories_service import CategoriesService
from app.features.categories.services.implements.categories_service_impl import CategoriesServiceImpl

service: CategoriesService = CategoriesServiceImpl()


async def list_categories(query: CategoriesQuery) -> CategoriesResponse:
    return await service.list(query)
