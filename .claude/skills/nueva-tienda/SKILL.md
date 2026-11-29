---
name: nueva-tienda
description: Agregar una tienda nueva a la API de tiendas (se-external-comprasperu-stores) y dejarla lista para que ingress la lea.
---

# Nueva tienda

1. Identificar la plataforma: VTEX (`/api/catalog_system/pub/products/search`), Shopify (`/products.json`), Falabella,
   Ripley o HTML propio. Probar a mano con `curl` que responde desde un servidor (si da 403 a servidores, va en la Mac).
   Si la tienda bloquea o limita (403/429), no evadirlo: avisar a Wilmer.
2. `se-external-comprasperu-stores/app/shared/stores.py`: agregar su `StoreConfig` (slug, nombre, plataforma, base_url,
   categoría por defecto, `brand` si es de una sola marca).
3. Si la plataforma es nueva: `providers/implements/<x>_provider.py` + `providers/mappers/<x>.py` y registrarlo en
   `providers/registry.py`. Si es HTML, sus selectores en `html_provider.py`.
4. Test del mapper en `tests/` con una respuesta real recortada. Correr: `cd se-external-comprasperu-stores && .venv/bin/python -m pytest -q tests`.
5. Rol: si corre en Render, agregar el slug a `CAPTURE_STORES` en `render.yaml` **y** en la variable del servicio en Render
   (API de Render, clave en el Llavero `render-api-key`). Si va en la Mac, agregarlo a `MAC_STORES` de la API Offers.
6. Agregar sus targets en `scripts/sembrar-targets/sembrar.py` y correrlo (es idempotente).
7. PR. Al mergear, Render vuelve a desplegar solo la API de tiendas.
