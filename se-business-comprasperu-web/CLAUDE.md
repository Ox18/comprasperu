# se-business-comprasperu-web (API de la web)

TS con Node (`node/server.ts`), en Render. La usa la web https://compras-peru.pages.dev (`st-comprasperu-web`, en este
repo desde el 2026-11-30; contrato en `st-comprasperu-web/src/api.ts`): **mismo contrato** que la API vieja del
comparador, así la web solo cambió `VITE_API_URL`. Si cambia uno, cambiar el otro.
- Lee `sch_core` (`DATABASE_URL`, pooler de Supabase). Solo ofertas vistas en los últimos 3 días cuentan como precio actual
  (igual que `sch_core.refresh_product_summary`).
- Buscar (`/api/products?q=`): pregunta en vivo a las tiendas de `SEARCH_STORES` por API Offers `/buscar` (clave
  `OFFERS_API_KEY`), guarda con `sch_core.capture_offers` (historial por tramos) y responde desde la base. Un término ya
  buscado en los últimos 30 min no vuelve a las tiendas.
- Detalle (`/api/products/:id`): precios por tienda, historial diario desde `t_price_points` (sin inventar días sin
  captura), nivel del precio y «comprar o esperar».
- También: `GET /api/stores` (solo tiendas con `active`), `/api/categories` (solo las que tienen productos), `POST /api/alerts` (guarda en `t_alerts`;
  todavía ningún job las lee ni avisa) y `GET /health`.
- CORS solo para `WEB_ORIGINS`.
- `/api/img` sirve fotos de una lista de dominios (`images.service.impl.ts`), solo `https` y solo `image/*`. No es del
  todo cerrado:
  - La lista incluye dominios genéricos que cualquiera puede usar: `cloudfront.net`, `shopify.com` y `myshopify.com`.
  - Sigue redirecciones.
  - La caché en memoria guarda hasta 500 fotos sin tope de tamaño.
- Probar: `npx tsc --noEmit && npm run build:node`, y en local `DATABASE_URL=… OFFERS_API_URL=… PORT=8790 node dist/server.mjs`.
