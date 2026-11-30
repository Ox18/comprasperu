from app.features.search.schemas import SearchQuery, SearchResponse
from app.features.search.services.implements.search_service_impl import SearchServiceImpl
from app.features.search.services.search_service import SearchService

service: SearchService = SearchServiceImpl()


async def search(query: SearchQuery) -> SearchResponse:
    return await service.search(query)
