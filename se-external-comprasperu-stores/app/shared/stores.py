"""Tiendas que lee esta API: plataforma, dirección y categoría por defecto (si el título no la delata)."""
from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class StoreConfig:
    slug: str
    name: str
    platform: str          # vtex | falabella | ripley | shopify | html
    base_url: str
    default_category: str = "otros"


STORES: dict[str, StoreConfig] = {s.slug: s for s in [
    StoreConfig("plazavea", "Plaza Vea", "vtex", "https://www.plazavea.com.pe", "alimentos"),
    StoreConfig("wong", "Wong", "vtex", "https://www.wong.pe", "alimentos"),
    StoreConfig("metro", "Metro", "vtex", "https://www.metro.pe", "alimentos"),
    StoreConfig("promart", "Promart", "vtex", "https://www.promart.pe", "construccion"),
    StoreConfig("oechsle", "Oechsle", "vtex", "https://www.oechsle.pe"),
    StoreConfig("footloose", "Footloose", "vtex", "https://www.footloose.pe", "calzado"),
    StoreConfig("renzocosta", "Renzo Costa", "vtex", "https://www.renzocosta.com", "moda"),
    StoreConfig("underarmour", "Under Armour", "vtex", "https://www.underarmour.com.pe", "deportes"),
    StoreConfig("reebok", "Reebok", "vtex", "https://www.reebok.pe", "calzado"),
    StoreConfig("levis", "Levi's", "vtex", "https://www.levi.pe", "moda"),
    StoreConfig("calvinklein", "Calvin Klein", "vtex", "https://www.calvinklein.pe", "moda"),
]}
