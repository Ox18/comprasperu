from typing import Protocol

from app.features.search.schemas import SearchQuery, SearchResponse


class SearchService(Protocol):
    async def search(self, query: SearchQuery) -> SearchResponse: ...
