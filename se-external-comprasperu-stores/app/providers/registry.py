"""Tienda → proveedor según su plataforma. Se agregan plataformas a medida que se migran los lectores."""
from __future__ import annotations

from app.providers.implements.algolia_provider import AlgoliaProvider
from app.providers.implements.cord_provider import CordProvider
from app.providers.implements.falabella_provider import FalabellaProvider
from app.providers.implements.html_provider import HtmlProvider
from app.providers.implements.hybris_provider import HybrisProvider
from app.providers.implements.implementos_provider import ImplementosProvider
from app.providers.implements.puma_provider import PumaProvider
from app.providers.implements.ripley_provider import RipleyProvider
from app.providers.implements.shopify_provider import ShopifyProvider
from app.providers.implements.vtex_provider import VtexProvider
from app.providers.store_provider import StoreProvider
from app.shared.stores import STORES

_BY_PLATFORM = {"vtex": VtexProvider, "falabella": FalabellaProvider, "ripley": RipleyProvider,
                "shopify": ShopifyProvider, "html": HtmlProvider,
                "cord": CordProvider, "algolia": AlgoliaProvider, "puma": PumaProvider,
                "implementos": ImplementosProvider, "hybris": HybrisProvider}


def get_provider(store: str) -> StoreProvider | None:
    cfg = STORES.get(store)
    cls = _BY_PLATFORM.get(cfg.platform) if cfg else None
    return cls(cfg) if cls else None
