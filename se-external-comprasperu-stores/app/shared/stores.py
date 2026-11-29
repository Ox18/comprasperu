"""Tiendas que lee esta API: plataforma, dirección y categoría por defecto (si el título no la delata)."""
from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class StoreConfig:
    slug: str
    name: str
    platform: str          # vtex | falabella | ripley | shopify | html | cord | algolia | puma | implementos | hybris
    base_url: str
    default_category: str = "otros"
    site_prefix: str = ""  # Falabella y Tottus: «/falabella-pe», «/tottus-pe»
    needs_category: bool = False  # sus listados van siempre por categoría (o búsqueda)
    brand: str = ""               # tiendas de una sola marca


STORES: dict[str, StoreConfig] = {s.slug: s for s in [
    StoreConfig("plazavea", "Plaza Vea", "vtex", "https://www.plazavea.com.pe", "alimentos"),
    StoreConfig("wong", "Wong", "vtex", "https://www.wong.pe", "alimentos"),
    # Vivanda dejó VTEX por la plataforma «cord» de Intercorp (2026-11-29): va por categoría o colección.
    StoreConfig("vivanda", "Vivanda", "cord", "https://www.vivanda.com.pe", "alimentos", needs_category=True),
    StoreConfig("metro", "Metro", "vtex", "https://www.metro.pe", "alimentos"),
    StoreConfig("promart", "Promart", "vtex", "https://www.promart.pe", "construccion"),
    StoreConfig("oechsle", "Oechsle", "vtex", "https://www.oechsle.pe"),
    StoreConfig("footloose", "Footloose", "vtex", "https://www.footloose.pe", "calzado"),
    StoreConfig("renzocosta", "Renzo Costa", "vtex", "https://www.renzocosta.com", "moda"),
    StoreConfig("underarmour", "Under Armour", "vtex", "https://www.underarmour.com.pe", "deportes"),
    StoreConfig("reebok", "Reebok", "vtex", "https://www.reebok.pe", "calzado"),
    StoreConfig("levis", "Levi's", "vtex", "https://www.levi.pe", "moda"),
    StoreConfig("calvinklein", "Calvin Klein", "vtex", "https://www.calvinklein.pe", "moda"),
    # Falabella bloquea servidores: va en la Mac (rol mac). Tottus usa la misma plataforma.
    StoreConfig("falabella", "Falabella", "falabella", "https://www.falabella.com.pe", "otros", "/falabella-pe", True),
    StoreConfig("tottus", "Tottus", "falabella", "https://www.tottus.com.pe", "alimentos", "/tottus-pe", True),
    StoreConfig("sodimac", "Sodimac", "falabella", "https://www.sodimac.com.pe", "construccion", "/sodimac-pe", True),
    # Ripley bloquea servidores: va en la Mac. Solo entrega la página 1 de cada categoría (48 productos).
    StoreConfig("ripley", "Ripley", "ripley", "https://simple.ripley.com.pe", "otros", "", True),
    # Shopify: catálogo completo en /products.json (250 por página).
    StoreConfig("vans", "Vans", "shopify", "https://vans.com.pe", "calzado", brand="Vans"),
    StoreConfig("columbia", "Columbia", "shopify", "https://columbia.pe", "moda", brand="Columbia"),
    StoreConfig("hushpuppies", "Hush Puppies", "shopify", "https://hushpuppies.pe", "calzado"),
    StoreConfig("viale", "Viale", "shopify", "https://viale.pe", "calzado"),
    StoreConfig("dunkelvolk", "Dunkelvolk", "shopify", "https://dunkelvolk.com", "moda", brand="Dunkelvolk"),
    StoreConfig("oakley", "Oakley", "shopify", "https://oakley.pe", "moda", brand="Oakley"),
    # HTML renderizado en el servidor (selectores en providers/implements/html_provider.py).
    StoreConfig("platanitos", "Platanitos", "html", "https://platanitos.com", "calzado"),
    StoreConfig("nike", "Nike", "html", "https://www.nike.com.pe", "calzado", brand="Nike"),
    StoreConfig("coliseum", "Coliseum", "html", "https://www.coliseum.com.pe", "calzado"),
    StoreConfig("newbalance", "New Balance", "html", "https://newbalance.com.pe", "calzado", brand="New Balance"),
    StoreConfig("converse", "Converse", "html", "https://www.converse.com.pe", "calzado", brand="Converse"),
    StoreConfig("thenorthface", "The North Face", "html", "https://www.thenorthface.com.pe", "moda", brand="The North Face"),
    StoreConfig("guess", "Guess", "html", "https://www.guess.com.pe", "moda", brand="Guess"),
    # EFE y La Curacao responden 426 a los servidores de Render: van en la Mac (rol mac).
    StoreConfig("efe", "Tiendas EFE", "html", "https://www.efe.com.pe", "tecnologia"),
    StoreConfig("curacao", "La Curacao", "html", "https://www.lacuracao.pe", "tecnologia"),
    # Recuperadas el 2026-11-29 (ver docs/arquitectura.md).
    StoreConfig("inkafarma", "Inkafarma", "algolia", "https://inkafarma.pe", "salud"),
    StoreConfig("mifarma", "Mifarma", "algolia", "https://www.mifarma.com.pe", "salud"),
    StoreConfig("puma", "Puma", "puma", "https://pe.puma.com", "calzado", brand="Puma"),
    # Marathon (va en la Mac: a los servidores les pide el desafío de Cloudflare): SAP Commerce; también cubre Adidas (marca M002), cuya web bloquea todo lo que no sea navegador.
    StoreConfig("marathon", "Marathon", "hybris", "https://www.marathon.store", "calzado"),
    StoreConfig("implementos", "Implementos", "implementos", "https://www.implementos.com.pe", "herramientas"),
]}
