"""Clasificación de productos en categorías y familias.

Estrategia en tres pasos, de más fiable a menos:
  1. La ruta de categorías que entrega la propia tienda ("/Abarrotes/Arroz/").
  2. Palabras clave en el título y la marca.
  3. La categoría por defecto de la tienda (Plaza Vea -> alimentos).
"""
from __future__ import annotations

import re
import unicodedata

# ---------------------------------------------------------------------------
# Familias: la agrupación gruesa que se muestra como pestañas en la interfaz.
# ---------------------------------------------------------------------------
FAMILIES: dict[str, str] = {
    "comida": "Comida y bebidas",
    "supermercado": "Compras del hogar",
    "construccion": "Construcción y ferretería",
    "retail": "Retail general",
    "salud": "Salud y farmacia",
    "otros": "Otros",
}

CATEGORIES: dict[str, tuple[str, str]] = {
    # slug            (etiqueta legible,            familia)
    "alimentos":      ("Alimentos",                 "comida"),
    "bebidas":        ("Bebidas",                   "comida"),
    "licores":        ("Licores",                   "comida"),
    "congelados":     ("Congelados",                "comida"),
    "panaderia":      ("Panadería y pastelería",    "comida"),
    "carnes":         ("Carnes y pescados",         "comida"),
    "frutas_verduras": ("Frutas y verduras",        "comida"),
    "lacteos":        ("Lácteos y huevos",          "comida"),
    "limpieza":       ("Limpieza del hogar",        "supermercado"),
    "cuidado_personal": ("Cuidado personal",        "supermercado"),
    "bebes":          ("Bebés",                     "supermercado"),
    "mascotas":       ("Mascotas",                  "supermercado"),
    "menaje":         ("Menaje y organización",     "supermercado"),
    "construccion":   ("Materiales de construcción", "construccion"),
    "herramientas":   ("Herramientas",              "construccion"),
    "pinturas":       ("Pinturas",                  "construccion"),
    "gasfiteria":     ("Gasfitería",                "construccion"),
    "electricidad":   ("Electricidad e iluminación", "construccion"),
    "jardin":         ("Jardín y exteriores",       "construccion"),
    "muebles":        ("Muebles y decoración",      "construccion"),
    "tecnologia":     ("Tecnología",                "retail"),
    "electrodomesticos": ("Electrodomésticos",      "retail"),
    "moda":           ("Ropa",                      "retail"),
    "calzado":        ("Calzado y zapatillas",      "retail"),
    "deportes":       ("Deportes",                  "retail"),
    "juguetes":       ("Juguetería",                "retail"),
    "salud":          ("Salud y farmacia",          "salud"),
    "automotriz":     ("Automotriz",                "retail"),
    "otros":          ("Otros",                     "otros"),
}

# ---------------------------------------------------------------------------
# Diccionario de palabras clave (español peruano).
# El orden importa: la primera categoría que supere el umbral gana empates.
# ---------------------------------------------------------------------------
KEYWORDS: dict[str, tuple[str, ...]] = {
    "frutas_verduras": (
        "palta", "platano", "manzana", "naranja", "mandarina", "papaya", "piña",
        "uva", "fresa", "sandia", "melon", "limon", "tomate", "cebolla", "papa",
        "camote", "zanahoria", "lechuga", "brocoli", "culantro", "aji amarillo",
        "rocoto", "choclo", "yuca", "verdura", "fruta", "espinaca", "pepino",
    ),
    "carnes": (
        "pollo", "pechuga", "res", "lomo", "bistec", "carne", "cerdo", "chuleta",
        "pescado", "bonito", "jurel", "trucha", "tilapia", "mariscos", "langostino",
        "conchas", "pota", "molida", "asado", "costilla", "chorizo", "jamon",
        "hot dog", "salchicha", "embutido", "pavita", "pavo",
    ),
    "lacteos": (
        "leche", "queso", "yogurt", "yoghurt", "mantequilla", "margarina", "huevo",
        "crema de leche", "manjar", "lacteo", "evaporada",
    ),
    "panaderia": (
        "pan ", "panetone", "paneton", "torta", "keke", "galleta", "bizcocho",
        "croissant", "empanada", "pasteler", "baguette", "tostada",
    ),
    "congelados": (
        "congelado", "helado", "nugget", "apanado", "pulpa congelada",
    ),
    "licores": (
        "cerveza", "pilsen", "cristal", "cusqueña", "pisco", "ron", "whisky",
        "vodka", "vino", "tequila", "espumante", "champagne", "gin ", "licor",
    ),
    "bebidas": (
        "gaseosa", "coca cola", "inca kola", "pepsi", "sprite", "fanta", "agua mineral",
        "agua san", "jugo", "nectar", "refresco", "bebida", "energizante", "gatorade",
        "sporade", "te helado", "cifrut", "frugos", "agua sin gas", "agua con gas",
    ),
    "alimentos": (
        "arroz", "azucar", "aceite", "fideo", "spaghetti", "tallarin", "menestra",
        "lenteja", "frejol", "garbanzo", "quinua", "avena", "harina", "sal ",
        "atun", "conserva", "mermelada", "miel", "cafe", "te ", "infusion",
        "chocolate", "caramelo", "snack", "papas fritas", "chifles", "cereal",
        "salsa", "mayonesa", "ketchup", "mostaza", "vinagre", "sazonador",
        "condimento", "sopa", "crema instant", "leche condensada", "panela",
        "abarrote", "comida", "sillao", "ajinomoto", "maizena", "polvo de hornear",
    ),
    "bebes": (
        "pañal", "panal ", "huggies", "pampers", "babysec", "formula infantil",
        "coche para bebe", "biberon", "chupon", "toallita humeda", "papilla",
        "nan ", "enfamil", "bebe",
    ),
    "mascotas": (
        "perro", "gato", "mascota", "ricocan", "mimaskot", "dog chow", "cat chow",
        "pedigree", "whiskas", "arena sanitaria", "alimento para perro",
        "alimento para gato", "collar para", "correa para perro",
    ),
    "limpieza": (
        "detergente", "lejia", "lavavajilla", "ayudin", "sapolio", "desinfectante",
        "pinesol", "poett", "suavizante", "bolsa de basura", "papel higienico",
        "papel toalla", "servilleta", "escoba", "trapeador", "esponja", "limpiador",
        "quitamanchas", "jabon liquido para ropa", "insecticida", "ambientador",
    ),
    "cuidado_personal": (
        "shampoo", "champu", "acondicionador", "jabon de tocador", "desodorante",
        "pasta dental", "crema dental", "cepillo dental", "enjuague bucal",
        "toalla higienica", "protector diario", "afeitar", "rasuradora",
        "crema corporal", "bloqueador", "protector solar", "perfume", "colonia",
        "maquillaje", "labial", "tinte para cabello",
    ),
    "herramientas": (
        "taladro", "atornillador", "amoladora", "sierra", "martillo", "alicate",
        "destornillador", "llave francesa", "juego de dados", "caja de herramienta",
        "nivel ", "cinta metrica", "wincha", "esmeril", "soldadora", "compresora",
        "lijadora", "rotomartillo", "broca", "disco de corte", "herramienta",
        "bosch", "dewalt", "makita", "stanley", "truper", "black+decker",
    ),
    "construccion": (
        "cemento", "ladrillo", "fierro corrugado", "arena", "yeso", "drywall",
        "cerámic", "ceramica", "porcelanato", "mayolica", "fragua", "pegamento",
        "calamina", "eternit", "triplay", "melamina", "tubo pvc", "varilla",
        "concreto", "mortero", "sika", "piedra chancada", "bloque", "adoquin",
        "sol brillante", "pacasmayo", "andamio", "carretilla",
    ),
    "pinturas": (
        "pintura", "latex", "esmalte", "barniz", "thinner", "imprimante", "sellador",
        "rodillo", "brocha", "spray de pintura", "american colors", "vencedor",
        "anypsa", "cpp ",
    ),
    "gasfiteria": (
        "inodoro", "lavatorio", "grifer", "caño", "ducha", "mezcladora", "sifon",
        "tanque de agua", "rotoplas", "tuberia", "codo pvc", "llave de paso",
        "calentador", "terma", "gasfiter",
    ),
    "electricidad": (
        "foco", "bombilla", "led", "fluorescente", "interruptor", "tomacorriente",
        "cable electrico", "extension electrica", "enchufe", "tablero electrico",
        "llave termomagnetica", "linterna", "reflector", "lampara", "luminaria",
        "sensor de movimiento",
    ),
    "jardin": (
        "jardin", "maceta", "manguera", "cortadora de cesped", "podadora", "tierra",
        "abono", "fertilizante", "planta", "piscina", "parrilla", "carbon",
        "toldo", "sombrilla", "jardiner",
    ),
    "muebles": (
        "sofa", "mueble", "silla", "mesa ", "escritorio", "ropero", "closet",
        "comoda", "estante", "repisa", "cama ", "colchon", "cabecera", "velador",
        "juego de comedor", "alfombra", "cortina", "espejo", "cuadro decorativo",
    ),
    "menaje": (
        "olla", "sarten", "juego de ollas", "vaso", "plato", "taza", "cubierto",
        "tupper", "taper", "organizador", "caja organizadora", "percha", "colgador",
        "tabla de picar", "cuchillo de cocina", "termo", "hervidor",
    ),
    "electrodomesticos": (
        "refrigerador", "refrigeradora", "congeladora", "lavadora", "secadora",
        "cocina a gas", "horno", "microondas", "licuadora", "batidora", "freidora",
        "air fryer", "aspiradora", "ventilador", "aire acondicionado", "extractor",
        "campana", "plancha", "arrocera", "cafetera", "purificador",
    ),
    "tecnologia": (
        "laptop", "notebook", "computadora", "pc ", "monitor", "teclado", "mouse",
        "impresora", "celular", "smartphone", "iphone", "samsung galaxy", "xiaomi",
        "motorola", "tablet", "ipad", "audifono", "auricular", "parlante",
        "smart tv", "televisor", "consola", "playstation", "xbox", "nintendo",
        "disco duro", "ssd", "memoria usb", "router", "camara", "smartwatch",
        "cargador", "power bank", "procesador", "tarjeta de video",
    ),
    "calzado": (
        "zapatilla", "zapato", "sandalia", "bota", "botin", "mocasin", "pantufla",
        "sneaker", "taco", "plataforma", "balerina", "ojota", "chancla", "crocs",
        "calzado", "nike", "adidas", "puma", "reebok", "vans", "converse",
        "new balance", "fila", "skechers", "hush puppies", "platanitos",
    ),
    "moda": (
        "polo", "camisa", "pantalon", "jean", "vestido", "falda", "casaca",
        "chompa", "abrigo", "cartera", "billetera", "correa de cuero", "gorro",
        "medias", "ropa interior", "bikini", "pijama", "buzo", "short", "blusa",
        "mochila", "maleta", "cinturon",
    ),
    "deportes": (
        "bicicleta", "pesa", "mancuerna", "trotadora", "caminadora", "balon",
        "pelota", "raqueta", "patines", "casco", "colchoneta", "yoga", "gimnasio",
        "camping", "carpa", "bicicleta estatica",
    ),
    "juguetes": (
        "juguete", "muñeca", "lego", "rompecabezas", "peluche", "carro de juguete",
        "juego de mesa", "hot wheels", "barbie", "play doh", "triciclo",
    ),
    "salud": (
        "paracetamol", "ibuprofeno", "amoxicilina", "antigripal", "jarabe",
        "pastilla", "tableta", "capsula", "vitamina", "suplemento", "omega 3",
        "colageno", "alcohol en gel", "mascarilla", "termometro", "tensiometro",
        "venda", "gasa", "curita", "preservativo", "test de embarazo", "medicamento",
        "proteina", "whey",
    ),
    "automotriz": (
        "aceite de motor", "llanta", "neumatico", "bateria de auto", "limpiaparabrisas",
        "anticongelante", "filtro de aceite", "autoparte", "gata hidraulica",
    ),
}

# Pistas tomadas de la ruta de categorías de la propia tienda.
PATH_HINTS: dict[str, tuple[str, ...]] = {
    "alimentos": ("abarrote", "despensa", "comestible", "desayuno", "pastas", "aceites"),
    "bebidas": ("bebida", "agua", "gaseosa", "jugos"),
    "licores": ("licor", "vinos", "cerveza", "bar"),
    "carnes": ("carne", "pescado", "pollo", "pesca", "marisco"),
    "lacteos": ("lacteo", "lácteo", "quesos", "yogur"),
    "frutas_verduras": ("fruta", "verdura", "vegetal"),
    "panaderia": ("panaderia", "panadería", "pasteleria", "pastelería"),
    "congelados": ("congelado",),
    "limpieza": ("limpieza", "cuidado del hogar", "lavanderia", "lavandería"),
    "cuidado_personal": ("cuidado personal", "belleza", "higiene", "perfumeria"),
    "bebes": ("bebe", "bebé", "infantil", "maternidad"),
    "mascotas": ("mascota", "petshop", "pet shop"),
    "salud": ("salud", "farmacia", "medicamento", "botiquin"),
    "construccion": ("construccion", "construcción", "materiales", "acabados", "ceramico"),
    "herramientas": ("herramienta", "maquinaria", "ferreteria", "ferretería"),
    "pinturas": ("pintura",),
    "gasfiteria": ("gasfiteria", "gasfitería", "sanitario", "baño", "plomeria"),
    "electricidad": ("electricidad", "iluminacion", "iluminación"),
    "jardin": ("jardin", "jardín", "terraza", "exterior", "piscina"),
    "muebles": ("mueble", "decoracion", "decoración", "dormitorio", "organizacion"),
    "menaje": ("menaje", "cocina", "mesa servida", "bazar"),
    "electrodomesticos": ("electrodomestico", "electrodoméstico", "linea blanca", "electrohogar"),
    "tecnologia": ("tecnologia", "tecnología", "computo", "cómputo", "celulares", "audio", "video", "gaming"),
    "calzado": ("calzado", "zapato", "zapatilla", "sandalia", "bota", "sneaker"),
    "moda": ("moda", "ropa", "vestuario", "accesorios", "mujer", "hombre", "nino", "niño"),
    "deportes": ("deporte", "fitness", "camping"),
    "juguetes": ("juguet",),
    "automotriz": ("automotriz", "autos", "vehiculo", "vehículo"),
}

_WS = re.compile(r"\s+")


def normalize(text: str) -> str:
    """Minúsculas sin tildes, para comparar de forma robusta."""
    if not text:
        return ""
    text = unicodedata.normalize("NFKD", text)
    text = "".join(c for c in text if not unicodedata.combining(c))
    return _WS.sub(" ", text.lower()).strip()


# ---------------------------------------------------------------------------
# Índice precompilado.
#
# La versión ingenua normalizaba las 547 palabras clave *por cada producto*: en
# un scrape de 400 productos eran 200 000 normalizaciones NFKD, suficiente para
# reventar el límite de CPU de Cloudflare Workers. Se compila una sola vez:
# las 457 palabras sueltas se resuelven por búsqueda directa sobre los tokens
# del título, y solo las 90 frases necesitan recorrerse como subcadena.
# ---------------------------------------------------------------------------

def _compile_keywords() -> tuple[dict[str, list[str]], list[tuple[str, str]]]:
    exact: dict[str, list[str]] = {}
    phrases: list[tuple[str, str]] = []
    for category, words in KEYWORDS.items():
        for word in words:
            needle = normalize(word)
            if not needle:
                continue
            if " " in needle:
                phrases.append((category, needle))
            else:
                exact.setdefault(needle, []).append(category)
    return exact, phrases


_EXACT, _PHRASES = _compile_keywords()
# Sin duplicados: «niño» y «nino» normalizan igual y no deben contar dos veces.
_HINTS = [(cat, list(dict.fromkeys(normalize(h) for h in hints)))
          for cat, hints in PATH_HINTS.items()]
_WORD = re.compile(r"[a-z0-9]+")
_NON_WORD = re.compile(r"[^a-z0-9]+")


def _categories_of(token: str) -> list[str]:
    """Categorías de una palabra del título, aceptando el plural simple:
    «zapatillas» -> «zapatilla», «pantalones» -> «pantalon»."""
    found = _EXACT.get(token)
    if found is None and token.endswith("s"):
        found = _EXACT.get(token[:-1])
        if found is None and token.endswith("es"):
            found = _EXACT.get(token[:-2])
    return found or []


def classify(
    title: str,
    *,
    category_path: str = "",
    brand: str = "",
    store_default: str = "otros",
) -> tuple[str, float]:
    """Devuelve (slug_de_categoria, confianza 0..1)."""
    # Las pistas se buscan al inicio de una palabra: «baño» no debe encontrarse
    # dentro de «/Calzado/Urbano/», pero «deporte» sí dentro de «Deportes».
    path = _NON_WORD.sub(" ", normalize(category_path)).strip()
    title_norm = normalize(title)
    haystack = f"{title_norm} {normalize(brand)}".strip()

    # 1. Ruta de la tienda: la señal más confiable.
    if path:
        path = f" {path}"
        best_category, best_hits = "", 0
        for category, hints in _HINTS:
            hits = sum(1 for hint in hints if f" {hint}" in path)
            if hits > best_hits:
                best_category, best_hits = category, hits
        if best_hits:
            return best_category, min(0.95, 0.75 + 0.05 * best_hits)

    # 2. Palabras clave sobre el título. La marca pesa la mitad, para que
    # «Polo Skate» de Converse no empate con calzado solo por la marca; y la
    # primera palabra suma uno, porque en español el sustantivo va primero
    # («Zapatillas Racer Carbon» es calzado, no carbón para parrilla).
    title_tokens = _WORD.findall(title_norm)
    first = title_tokens[0] if title_tokens else ""
    in_title = set(title_tokens)
    scores: dict[str, int] = {}
    for token in set(_WORD.findall(haystack)):
        weight = (2 if token in in_title else 1) + (1 if token == first else 0)
        for category in _categories_of(token):
            scores[category] = scores.get(category, 0) + weight

    padded = f" {haystack} "
    for category, phrase in _PHRASES:
        if phrase in haystack:
            scores[category] = scores.get(category, 0) + (2 if f" {phrase} " in padded else 1)

    if scores:
        # Se recorre en el orden de KEYWORDS para que los empates se resuelvan
        # siempre igual, sin depender del orden en que se fueron sumando.
        category, top = "", 0
        for candidate in KEYWORDS:
            value = scores.get(candidate, 0)
            if value > top:
                category, top = candidate, value

        rivals = sum(1 for value in scores.values() if value >= top)
        # Confianza: crece con el puntaje y baja si hay categorías empatadas.
        confidence = min(0.9, 0.35 + 0.1 * top) / rivals
        return category, round(max(confidence, 0.2), 2)

    # 3. Por defecto de la tienda.
    return store_default, 0.15


def family_of(category: str) -> str:
    return CATEGORIES.get(category, CATEGORIES["otros"])[1]


def label_of(category: str) -> str:
    return CATEGORIES.get(category, CATEGORIES["otros"])[0]


def taxonomy() -> list[dict]:
    """Taxonomía completa para alimentar los filtros del frontend."""
    out = []
    for family, family_label in FAMILIES.items():
        cats = [
            {"slug": slug, "label": label}
            for slug, (label, fam) in CATEGORIES.items()
            if fam == family
        ]
        out.append({"slug": family, "label": family_label, "categories": cats})
    return out
