# se-external-comprasperu-stores (API de tiendas)

Python/FastAPI. Habla directo con cada tienda. Un código, dos roles (`CAPTURE_ROLE`): `render` y `mac` (Ripley, Falabella).
- Probar: `.venv/bin/python -m pytest -q tests`. Levantar: skill `probar-local`. Tienda nueva: skill `nueva-tienda`.
- Endpoints: `/ofertas`, `/producto`, `/categorias`, `/health`. Clave en el header `x-capture-key` (`CAPTURE_KEY`).
- Una petición a la vez por tienda. 403/429 → `StoreHttpError`, sin reintentos agresivos ni trucos para evadir.
- `shared/normalizacion/` es una copia propia: no importar de otras carpetas.
- Render la vuelve a desplegar sola al mergear si cambia esta carpeta.
- Plataformas: vtex, falabella (Falabella, Tottus, Sodimac), ripley, shopify, html (incluye Magento), cord (Vivanda),
  algolia (Inkafarma, Mifarma), puma, implementos, hybris (Marathon, que también cubre Adidas). Sin lector a propósito:
  la web de Adidas (anti-robot de Akamai).
