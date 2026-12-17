# se-business-comprasperu-web (API de la web)

TS con Node (`node/server.ts`), en Render. La usa la web https://compras-peru.pages.dev (repo `compras-comparador`,
`frontend/src/api.ts`): **mismo contrato** que la API vieja del comparador, así la web solo cambia `VITE_API_URL`.
- Lee `sch_core` (`DATABASE_URL`, pooler de Supabase). Solo ofertas vistas en los últimos 3 días cuentan como precio actual
  (igual que `sch_core.refresh_product_summary`).
- Buscar (`/api/products?q=`): pregunta en vivo a las tiendas de `SEARCH_STORES` por API Offers `/buscar` (clave
  `OFFERS_API_KEY`), guarda con `sch_core.capture_offers` (historial por tramos) y responde desde la base. Un término ya
  buscado en los últimos 30 min no vuelve a las tiendas.
- Sin base (caída, colgada o sin precios vigentes del texto): la búsqueda responde lo que trajeron las tiendas, guardado en
  memoria (`products/services/live-page.ts`, `source: "tiendas"`, id negativos, sin ficha). Lo demás sí necesita la base.
- Detalle (`/api/products/:id`): precios por tienda, historial diario desde `t_price_points` (sin inventar días sin
  captura), nivel del precio y «comprar o esperar».
- CORS solo para `WEB_ORIGINS`. `/api/img` sirve fotos solo de dominios de tiendas (no es proxy abierto).
- Probar: `npx tsc --noEmit && npm run build:node`, y en local `DATABASE_URL=… OFFERS_API_URL=… PORT=8790 node dist/server.mjs`.
