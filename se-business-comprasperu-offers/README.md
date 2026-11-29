# se-business-comprasperu-offers — API Offers

Pendiente (paso 3). Adaptador que usan los jobs. Recibe `tienda`, `filtro`, `limite` y `page` y decide:

- tiendas que aceptan servidores → `se-external-comprasperu-stores` en Render;
- Ripley y Falabella → `se-external-comprasperu-stores` en la Mac, por Cloudflare Tunnel con clave.

Endpoints: `GET /ofertas?tienda&filtro&limite&page` (filtros: descuento, menor precio, mayor precio, nuevos,
recomendados) y `GET /producto?tienda&id` (lo usa `jb-comprasperu-watch`).
