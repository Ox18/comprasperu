"""Reconoce el mismo producto en distintas tiendas.

«Celular Samsung Galaxy A56 5G 256GB Negro» (Ripley) y «Samsung Galaxy A56 256 GB
Awesome Graphite» (Falabella) comparten la clave `m|samsung|a56|256gb`: solo
cuentan la marca, los códigos de modelo (palabras con dígitos), los apellidos de
gama (pro, max, ultra…) y el almacenamiento. Portado de www-compras/worker
(modelKey en hunter.ts).

Si no se puede armar una clave de modelo (ropa, muebles…), se usa el título sin
colores: `t|...`. Eso agrupa menos, pero nunca junta dos modelos distintos.
"""
from __future__ import annotations

import re

from app.shared.normalizacion.categorize import normalize

MODEL_CATEGORIES = {"tecnologia", "electrodomesticos"}
BRAND_ALIASES = {
    "apple": "apple", "iphone": "apple", "ipad": "apple", "macbook": "apple",
    "samsung": "samsung", "galaxy": "samsung", "xiaomi": "xiaomi", "redmi": "xiaomi", "poco": "xiaomi",
    "motorola": "motorola", "moto": "motorola", "honor": "honor", "huawei": "huawei", "oppo": "oppo",
    "vivo": "vivo", "realme": "realme", "zte": "zte", "infinix": "infinix", "tecno": "tecno",
    "lenovo": "lenovo", "hp": "hp", "asus": "asus", "acer": "acer", "dell": "dell", "msi": "msi",
    "lg": "lg", "sony": "sony", "playstation": "sony", "tcl": "tcl", "hisense": "hisense",
    "philips": "philips", "nintendo": "nintendo", "xbox": "microsoft", "jbl": "jbl", "bose": "bose",
    "mabe": "mabe", "electrolux": "electrolux", "oster": "oster", "indurama": "indurama",
    "whirlpool": "whirlpool", "bosch": "bosch", "panasonic": "panasonic", "daewoo": "daewoo",
}
TIERS = {"pro", "max", "plus", "ultra", "mini", "fe", "lite", "neo", "air", "se", "edge", "note", "slim"}
NOT_A_CODE = {"5g", "4g", "3g", "lte", "ram", "ssd", "hdd", "gb", "tb"}
STORAGE = re.compile(r"(\d+)\s?(gb|tb)\b")
COLORS = {
    "negro", "negra", "blanco", "blanca", "gris", "azul", "rojo", "roja", "verde", "amarillo",
    "amarilla", "rosado", "rosada", "rosa", "morado", "morada", "lila", "celeste", "plomo",
    "plateado", "plata", "dorado", "beige", "marron", "cafe", "naranja", "turquesa", "grafito",
    "medianoche", "titanio", "black", "white", "blue", "green", "silver", "gold", "gray", "grey",
    "pink", "purple", "red", "midnight", "natural", "oscuro", "claro", "violeta", "crema", "vino",
    "acero", "olivo",
}


def _tokens(text: str) -> list[str]:
    return re.findall(r"[a-z0-9]+", normalize(text))


def model_key(title: str, brand: str, category: str) -> str | None:
    if category not in MODEL_CATEGORIES:
        return None
    words = _tokens(f"{brand} {title}")
    brand_key = next((BRAND_ALIASES[w] for w in words if w in BRAND_ALIASES), None)
    if not brand_key:
        return None

    # El mayor tamaño es el almacenamiento; el menor suele ser la RAM.
    text = normalize(title)
    sizes, size_numbers = [], set()
    for amount, unit in STORAGE.findall(text):
        sizes.append(int(amount) * (1024 if unit == "tb" else 1))
        size_numbers.add(amount)
    storage = f"{max(sizes)}gb" if sizes else ""

    codes, tiers = set(), set()
    for word in words:
        if word in TIERS:
            tiers.add(word)
        elif (re.search(r"\d", word) and word not in NOT_A_CODE and word not in size_numbers
              and not re.fullmatch(r"\d+(gb|tb)", word)):
            codes.add(word)
    if not codes:
        return None
    # «Redmi Buds 6 Play»: un número suelto no identifica un modelo.
    if not storage and all(re.fullmatch(r"\d{1,2}", c) for c in codes):
        return None
    return "|".join(["m", brand_key, *sorted(codes), *sorted(tiers), *([storage] if storage else [])])


def title_key(title: str) -> str:
    words = [w for w in _tokens(title.split("|")[0]) if w not in COLORS]
    return "t|" + " ".join(words)[:190]


REFURBISHED = re.compile(r"\b(reacondicionad[oa]s?|seminuev[oa]s?|refurbished|open box|grado [abc]|usad[oa])\b")


def product_key(title: str, brand: str, category: str) -> str:
    """Un reacondicionado nunca se agrupa con el nuevo: el iPhone 15
    reacondicionado a S/ 1,765 no es el «mejor precio» del iPhone 15 nuevo."""
    key = model_key(title, brand, category) or title_key(title)
    return f"r|{key}" if REFURBISHED.search(normalize(title)) else key
