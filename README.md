# Compras Perú

Captura ofertas de tiendas peruanas, guarda su historial de precios en Supabase y avisa por Telegram.

La estrategia es **no recorrer tiendas completas**: se leen solo los listados filtrados que la propia tienda
ofrece (mayor descuento, menor precio, más nuevos, recomendados…) y, varias veces al día, se vuelve a consultar
cada producto ya capturado que todavía no tiene precio de hoy.

Diagrama y decisiones: [docs/arquitectura.md](docs/arquitectura.md).

## Carpetas

| Carpeta | Qué es | Dónde corre |
|---|---|---|
| `api/` | API que lee las tiendas. Un solo código con dos roles: `render` (tiendas que aceptan servidores) y `mac` (Ripley, Falabella: bloquean servidores). Endpoints: `GET /ofertas?tienda&filtro&limite&page` y `GET /producto?tienda&id`. | Render y MacBook |
| `jobs/` | Cloudflare Worker con los jobs por cron: `ingress`, `egress`, `watch`, `resumen`. Incluye **API Offers**, el adaptador que decide si llamar a la API de Render o a la de la Mac (por Cloudflare Tunnel). | Cloudflare |
| `db/` | Esquema de Supabase con Liquibase (cambios versionados, nunca a mano). | — |
| `scripts/` | Cargas únicas, por ejemplo los avisos ya enviados a Telegram. | Local |
| `docs/` | Arquitectura y decisiones. | — |

## Reglas

- Idempotencia en Supabase: un aviso se «reserva» con un `UPDATE … RETURNING` sobre `offers.notified_*`.
- Historial solo cuando el precio cambia (`price_points`, único por oferta y día, fecha de Lima).
- Temas de Telegram: «X% a Y% Descuento» 🔥 y «S/ X a S/ Y Precio» 💰 (copias a precio solo desde 70 %).
- Secretos solo en `.dev.vars`, `wrangler secret` o variables de Render; nunca en el repo.
- Ramas `feat/…`, `fix/…`; nada directo a `main`.
