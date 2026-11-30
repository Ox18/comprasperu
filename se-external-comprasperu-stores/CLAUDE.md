# se-external-comprasperu-stores (API de tiendas)

Python/FastAPI. Habla directo con cada tienda. Un código, dos roles (`CAPTURE_ROLE`): `render` (31 tiendas) y `mac`
(Ripley, Falabella, EFE, La Curacao, Marathon). El rol es solo un nombre: las tiendas de cada proceso las fija
`CAPTURE_STORES` (vacía = las 36), en `render.yaml` y en `deploy/mac/`.
- Probar: `.venv/bin/python -m pytest -q tests`. Levantar: skill `probar-local`. Tienda nueva: skill `nueva-tienda`.
- Endpoints: `/ofertas`, `/producto`, `/categorias`, `/buscar`, `/health`. Clave en el header `x-capture-key` (`CAPTURE_KEY`).
- `/buscar?tienda=&q=&limite=` (≤50): búsqueda por texto, mismo formato que /ofertas + `supported`. Con búsqueda:
  vtex, falabella, shopify (máx. 10, precio de la sugerencia), algolia, implementos; las demás → `supported:false`, `items: []`.
- Una petición a la vez por tienda. 403/429 → `StoreHttpError`, sin reintentos agresivos ni trucos para evadir.
- `shared/normalizacion/` es una copia propia: no importar de otras carpetas.
- Render la vuelve a desplegar sola al mergear si cambia esta carpeta.
- Plataformas: vtex, falabella (Falabella, Tottus, Sodimac), ripley, shopify, html (incluye Magento), cord (Vivanda),
  algolia (Inkafarma, Mifarma), puma, implementos, hybris (Marathon, que también cubre Adidas). Sin lector a propósito:
  la web de Adidas (anti-robot de Akamai).
