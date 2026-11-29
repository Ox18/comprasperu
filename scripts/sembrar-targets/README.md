# sembrar-targets

Llena `sch_core.t_capture_targets` (qué lee `jb-comprasperu-ingress`) con la estrategia por filtros: páginas por mayor
descuento, nuevos y menor precio en VTEX, Shopify y HTML, y una fila por categoría en Falabella, Tottus y Ripley
(se piden a la API de tiendas con `GET /categorias`). Idempotente. Ver la cabecera de `sembrar.py`.
