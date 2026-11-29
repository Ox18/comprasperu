from app.features.offers.schemas import OffersQuery, OffersResponse
from app.features.offers.services.implements.offers_service_impl import OffersServiceImpl
from app.features.offers.services.offers_service import OffersService

service: OffersService = OffersServiceImpl()


async def list_offers(query: OffersQuery) -> OffersResponse:
    return await service.list(query)
