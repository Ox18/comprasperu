from app.features.search.schemas import SearchQuery, SearchResponse
from app.providers.registry import get_provider
from app.shared.config import ALLOWED_STORES, ROLE
from app.shared.errors import StoreFailed, StoreNotAllowed, StoreNotSupported


class SearchServiceImpl:
    async def search(self, q: SearchQuery) -> SearchResponse:
        store = q.tienda.lower()
        if ALLOWED_STORES and store not in ALLOWED_STORES:
            raise StoreNotAllowed(store, ROLE)
        provider = get_provider(store)
        if provider is None:
            raise StoreNotSupported(store)
        text = " ".join(q.q.split())
        search = getattr(provider, "search", None)  # no todas las plataformas buscan por texto
        if search is None or not text:
            return SearchResponse(store=store, query=text, limit=q.limite, role=ROLE, supported=search is not None,
                                  count=0, items=[])
        try:
            items = (await search(store, text, q.limite))[:q.limite]
        except Exception as exc:  # noqa: BLE001
            raise StoreFailed(store, exc) from None
        return SearchResponse(store=store, query=text, limit=q.limite, role=ROLE, supported=True,
                              count=len(items), items=items)
