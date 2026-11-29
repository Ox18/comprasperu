from app.features.offers.schemas import OffersQuery, OffersResponse
from app.providers.registry import get_provider
from app.shared.config import ALLOWED_STORES, ROLE
from app.shared.errors import StoreFailed, StoreNotAllowed, StoreNotSupported


class OffersServiceImpl:
    async def list(self, q: OffersQuery) -> OffersResponse:
        store = q.tienda.lower()
        if ALLOWED_STORES and store not in ALLOWED_STORES:
            raise StoreNotAllowed(store, ROLE)
        provider = get_provider(store)
        if provider is None:
            raise StoreNotSupported(store)
        try:
            items = await provider.offers(store, q.filtro, q.limite, q.page, q.categoria)
        except Exception as exc:  # noqa: BLE001
            raise StoreFailed(store, exc) from None
        return OffersResponse(store=store, filter=q.filtro, page=q.page, limit=q.limite, role=ROLE,
                              count=len(items), items=items)
