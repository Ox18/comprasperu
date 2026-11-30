# se-business-comprasperu-offers (API Offers)

TS. Adaptador que usan los jobs: manda cada tienda a la API de tiendas de Render o a la de la Mac (`MAC_STORES`).
- Corre en Render con Node (`node/server.ts`, `npm run build:node`) y también como Worker (`wrangler.jsonc`). El código
  de `src/` debe servir en ambos: solo APIs web estándar (`fetch`, `Request`, `Response`, `TextEncoder`), nada exclusivo de uno.
- Probar: `npx tsc --noEmit && npm run build:node`. Clave de entrada: header `x-api-key` (`OFFERS_API_KEY`).
- Errores: 400 pasa igual; un 403/429 de la API de tiendas se conserva; Mac sin respuesta → 503. Ojo: la API de tiendas
  convierte toda falla de la tienda (también su 403/429) en 502 con el detalle (`HTTP 403 …`), así que en la práctica
  llega 502 y los jobs reconocen el `bloqueo` por ese texto.
- Render la vuelve a desplegar sola al mergear si cambia esta carpeta.
- La dirección de la Mac y sus tiendas salen de `sch_core.t_settings` (`stores_mac_url`, `mac_stores`), con caché de 1 minuto;
  si no hay ajuste o la base no responde, de `STORES_MAC_URL` / `MAC_STORES`. Base: `DATABASE_URL` (Render) o `HYPERDRIVE`.
- `GET /buscar?tienda&q&limite`: búsqueda por texto para la API de la web (pasa a `/buscar` de la API de tiendas).
