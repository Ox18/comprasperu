from typing import Protocol

from app.features.offers.schemas import OffersQuery, OffersResponse


class OffersService(Protocol):
    async def list(self, query: OffersQuery) -> OffersResponse: ...
