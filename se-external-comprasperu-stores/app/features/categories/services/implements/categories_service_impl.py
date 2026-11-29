from app.features.categories.schemas import CategoriesQuery, CategoriesResponse
from app.providers.registry import get_provider
from app.shared.config import ALLOWED_STORES, ROLE
from app.shared.errors import StoreFailed, StoreNotAllowed, StoreNotSupported


class CategoriesServiceImpl:
    async def list(self, q: CategoriesQuery) -> CategoriesResponse:
        store = q.tienda.lower()
        if ALLOWED_STORES and store not in ALLOWED_STORES:
            raise StoreNotAllowed(store, ROLE)
        provider = get_provider(store)
        if provider is None:
            raise StoreNotSupported(store)
        try:
            cats = await provider.categories(store)
        except Exception as exc:  # noqa: BLE001
            raise StoreFailed(store, exc) from None
        return CategoriesResponse(store=store, count=len(cats), categories=cats)
