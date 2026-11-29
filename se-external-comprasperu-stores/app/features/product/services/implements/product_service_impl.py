from app.features.product.schemas import ProductQuery, ProductResponse
from app.providers.registry import get_provider
from app.shared.config import ALLOWED_STORES, ROLE
from app.shared.errors import StoreFailed, StoreNotAllowed, StoreNotSupported


class ProductServiceImpl:
    async def get(self, q: ProductQuery) -> ProductResponse:
        store = q.tienda.lower()
        if ALLOWED_STORES and store not in ALLOWED_STORES:
            raise StoreNotAllowed(store, ROLE)
        provider = get_provider(store)
        if provider is None:
            raise StoreNotSupported(store)
        try:
            item = await provider.product(store, q.id, q.url)
        except Exception as exc:  # noqa: BLE001
            raise StoreFailed(store, exc) from None
        return ProductResponse(store=store, role=ROLE, items=[item] if item else [])
