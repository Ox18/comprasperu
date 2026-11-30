# sembrar-targets

Llena `sch_core.t_capture_targets` (qué lee `jb-comprasperu-ingress`) con la estrategia por filtros:
- VTEX, Shopify y HTML (incluye Magento): páginas por mayor descuento, nuevos y menor precio.
- Falabella, Tottus, Sodimac, Ripley y Vivanda: una fila por categoría. Inkafarma y Mifarma: una por departamento. Las
  categorías se piden a la API de tiendas con `GET /categorias` (Ripley y Falabella a la de la Mac; el resto a la de Render).
- Inkafarma y Mifarma por páginas, Puma (sale, hombre, mujer, niños), Implementos y Marathon.

Cada fila lleva su `runner` (`render` o `mac`). Idempotente: no duplica (índice único tienda + término + filtro + página).

```
pip install -r requirements.txt
COMPRAS_DB_URL=... STORES_RENDER_URL=... STORES_RENDER_KEY=... STORES_MAC_URL=... STORES_MAC_KEY=... \
  python sembrar.py [--dry-run] [--sin-categorias] [--sin-mac]
```

- `--sin-mac`: con la Mac apagada, no siembra Ripley, Falabella, EFE, La Curacao ni Marathon. Así está hoy. Al prender
  la Mac, correr sin él (ver «Mac apagada» en `docs/arquitectura.md`).
- Ojo: ingress pide 50 productos por página (`limite=50`). En las tiendas con páginas más grandes (Shopify, Implementos,
  Algolia, Puma) el resto de cada página no se lee.

Detalle por tienda: la cabecera de `sembrar.py`.
