---
name: probar-local
description: Levantar en local la API de tiendas, la API Offers y los jobs (en dry-run, sin Telegram) para probar un cambio antes del PR.
---

# Probar en local

Revisar `ram-presupuesto` antes. Al terminar, apagar todo lo que se levantó.

**API de tiendas** (puerto 8031 rol render, 8032 rol mac):
```bash
cd se-external-comprasperu-stores && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
CAPTURE_ROLE=render .venv/bin/uvicorn app.main:app --port 8031
curl "http://127.0.0.1:8031/ofertas?tienda=plazavea&filtro=descuento&limite=5"
```
Filtros: `descuento`, `menor-precio`, `mayor-precio`, `nuevos`, `recomendados`. Falabella, Tottus, Sodimac, Ripley y Vivanda piden `categoria`
(lista en `GET /categorias?tienda=<slug>`). Tests: `.venv/bin/python -m pytest -q tests`.

**API Offers:**
```bash
cd se-business-comprasperu-offers && npm install
npx tsc --noEmit && npm run build:node
STORES_RENDER_URL=http://127.0.0.1:8031 STORES_MAC_URL=http://127.0.0.1:8032 PORT=8788 node dist/server.mjs
```
(o `npm run dev` con wrangler). Sin `OFFERS_API_KEY` no pide clave.

**Jobs** (`jb-comprasperu-*`): necesitan `.dev.vars` con la conexión a una base de prueba (nunca commitear `.dev.vars`).
`npm run dev` solo **no** basta: toma las variables de `wrangler.jsonc`, y ahí egress y summary están en `telegram`
(con el token en `.dev.vars` mandarían al grupo real). Levantarlos así:
```bash
# ingress y watch: contra la API Offers local (en wrangler.jsonc apuntan a Render)
npx wrangler dev --test-scheduled --port 8787 --var OFFERS_API_URL:http://127.0.0.1:8788
# egress y summary: SIEMPRE con dry-run
npx wrangler dev --test-scheduled --port 8787 --var SEND_MODE:dry-run
# una vuelta del cron
curl "http://127.0.0.1:8787/__scheduled?cron=*"
```

Revisar el resultado en `sch_core.t_job_runs` y `sch_core.t_crash_log` (ver skill `revisar-salud`).
