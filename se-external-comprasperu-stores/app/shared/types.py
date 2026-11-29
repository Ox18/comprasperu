from __future__ import annotations

from enum import Enum

from pydantic import BaseModel


class Filter(str, Enum):
    descuento = "descuento"
    menor_precio = "menor-precio"
    mayor_precio = "mayor-precio"
    nuevos = "nuevos"
    recomendados = "recomendados"


class StoreItem(BaseModel):
    """Un producto normalizado, listo para capture_offers() en la base."""
    external_id: str
    title: str
    url: str
    image_url: str = ""
    price: float
    list_price: float | None = None
    card_price: float | None = None
    card_name: str | None = None
    card_prices: dict[str, float] | None = None
    in_stock: bool = True
    brand: str = ""
    category: str = ""
    key: str
