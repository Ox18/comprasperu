"""Tienda → proveedor. Paso 3 del plan: se agregan aquí al migrar cada lector desde el bot actual
(www-compras/backend/app/scrapers y app/catalogo.py)."""
from __future__ import annotations

from app.providers.store_provider import StoreProvider

PROVIDERS: dict[str, StoreProvider] = {}


def get_provider(store: str) -> StoreProvider | None:
    return PROVIDERS.get(store)
