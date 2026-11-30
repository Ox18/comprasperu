# Compras Perú

Captura ofertas de tiendas peruanas, guarda su historial de precios en Supabase y avisa por Telegram.

La estrategia es **no recorrer tiendas completas**: se leen solo los listados filtrados que la propia tienda
ofrece (mayor descuento, menor precio, más nuevos, recomendados…) y, varias veces al día, se vuelve a consultar
cada producto ya capturado que todavía no tiene precio de hoy.

## Estructura

![Estructura de Compras Perú](docs/arquitectura.png)

La imagen está desactualizada (nombres viejos, sin la API de la web). El diagrama al día está en
[docs/arquitectura.md](docs/arquitectura.md) (GitHub lo dibuja) y su fuente en `docs/arquitectura.mmd`.

Diagrama y decisiones: [docs/arquitectura.md](docs/arquitectura.md). Cómo arrancar: [docs/arranque.md](docs/arranque.md).

## Direcciones

| Servicio | Dirección | Clave |
|---|---|---|
| API de tiendas | https://se-external-comprasperu-stores.onrender.com | header `x-capture-key` |
| API Offers | https://se-business-comprasperu-offers.onrender.com | header `x-api-key` |
| API de la web | https://se-business-comprasperu-web.onrender.com | pública (CORS solo para la web) |
| Web | https://compras-peru.pages.dev | — |

Plan free de Render: la primera llamada tras un rato tarda 30–50 s. Sin su variable de clave (`CAPTURE_KEY`,
`OFFERS_API_KEY`), una API no pide clave: así se prueba en local.

**Endpoints**
- API de tiendas: con clave `GET /ofertas`, `/producto`, `/categorias`, `/buscar` y `POST /resumen/imagen`. Sin clave
  `GET /foto` (solo los dominios de `PHOTO_HOSTS`), `/health`, y las páginas de FastAPI `/docs` y `/openapi.json`.
- API Offers: con clave `GET /ofertas`, `/producto` y `/buscar`. Sin clave `/health`.
- API de la web: `GET /api/products` (con `q`, búsqueda en vivo), `/api/products/:id`, `/api/stores`, `/api/categories`,
  `/api/img?u=`, `POST /api/alerts` y `/health`. Las alertas se guardan en `sch_core.t_alerts`, pero todavía ningún job
  las lee ni avisa.

## Levantar en local

Revisar `ram-presupuesto` antes y apagar todo al terminar (Ctrl-C en cada terminal). Cada pieza va en su propia terminal.

| Pieza | Puerto |
|---|---|
| API de tiendas, rol render | 8031 |
| API de tiendas, rol mac (Ripley, Falabella, EFE, La Curacao, Marathon) | 8032 |
| API Offers | 8788 |
| Jobs (uno a la vez, o cambiar `--port`) | 8787 |
| API de la web | 8790 |
| Web (Vite; `/api` va al 8790) | 5174 |

**1. Base de datos** (Postgres local, BD `db_comprasperu`):
```bash
cd db-core-comprasperu
liquibase --changelog-file=changelog.yaml --url=jdbc:postgresql://localhost:5432/db_comprasperu \
  --username=pgadmin --password=*** update
```

**2. API de tiendas** (`se-external-comprasperu-stores`):
```bash
cd se-external-comprasperu-stores
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt   # solo la primera vez
CAPTURE_ROLE=render .venv/bin/uvicorn app.main:app --port 8031       # tiendas sin anti-robot
CAPTURE_ROLE=mac CAPTURE_STORES=ripley,falabella,efe,curacao,marathon \
  .venv/bin/uvicorn app.main:app --port 8032                         # las de la Mac (otra terminal)

# probar
curl "http://127.0.0.1:8031/ofertas?tienda=plazavea&filtro=descuento&limite=5"
curl "http://127.0.0.1:8031/categorias?tienda=tottus"     # Falabella, Tottus, Sodimac, Ripley y Vivanda piden categoria
.venv/bin/python -m pytest -q tests
```
Filtros: `descuento`, `menor-precio`, `mayor-precio`, `nuevos`, `recomendados`.
`CAPTURE_ROLE` solo da el nombre; qué tiendas atiende cada proceso lo decide `CAPTURE_STORES` (vacía = las 36).
En Render (`render.yaml`) y en la Mac (`deploy/mac/`) ya viene puesta.

**3. API Offers** (`se-business-comprasperu-offers`):
```bash
cd se-business-comprasperu-offers
npm install                                  # solo la primera vez
npm run build:node
STORES_RENDER_URL=http://127.0.0.1:8031 STORES_MAC_URL=http://127.0.0.1:8032 PORT=8788 node dist/server.mjs

# probar (sin OFFERS_API_KEY no pide clave)
curl "http://127.0.0.1:8788/ofertas?tienda=plazavea&filtro=descuento&limite=5"
```
También se puede con wrangler: `npm run dev` (puerto 8788).

**4. Jobs** (`jb-comprasperu-ingress`, `-watch`, `-egress`, `-summary`):

Darles la conexión a una base **de prueba** en la terminal donde se levanta el job (nunca en un archivo del repo):
```bash
export CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE='postgresql://pgadmin:***@localhost:5432/db_comprasperu'
```
```bash
# ingress y watch: apuntar a la API Offers local
cd jb-comprasperu-ingress && npm install
npx wrangler dev --test-scheduled --port 8787 --var OFFERS_API_URL:http://127.0.0.1:8788

# egress y summary: SIEMPRE con dry-run (en wrangler.jsonc están en "telegram" y mandarían al grupo real)
cd jb-comprasperu-egress && npm install
npx wrangler dev --test-scheduled --port 8787 --var SEND_MODE:dry-run

# disparar una vuelta del cron
curl "http://127.0.0.1:8787/__scheduled?cron=*"
```
Ver el resultado en `sch_core.t_job_runs` y `sch_core.t_crash_log`.

**5. API de la web y web** (`se-business-comprasperu-web`, `st-comprasperu-web`):
```bash
cd se-business-comprasperu-web && npm install && npm run build:node
DATABASE_URL='postgresql://pgadmin:***@localhost:5432/db_comprasperu' OFFERS_API_URL=http://127.0.0.1:8788 \
  PORT=8790 node dist/server.mjs

cd st-comprasperu-web && npm install && npm run dev      # http://localhost:5174
```
Con texto en la búsqueda, la API de la web pregunta en vivo a las tiendas por la API Offers: sin la API Offers local
solo responde con lo que ya hay en la base.

## Carpetas

Nombres con la convención tipo-capa-dominio (`db-`, `se-business-`, `se-external-`, `jb-`, `st-`).
**Cada carpeta es independiente:** tiene su propio `package.json` / `requirements.txt` y su propio `shared/`,
y ninguna importa archivos de otra. Se prueba y se despliega sola.

Estructura interna de cada servicio y job (como `se-business-sales`):

```
src/ (o app/ en Python)
├── index.ts | main.py      arranque (cron o HTTP) y armado de dependencias
├── routes.ts               solo en APIs
├── features/<feature>/
│   ├── route · controller · schemas/      solo en APIs
│   ├── services/<x>.service.ts            interfaz
│   │   └── implements/<x>.service.impl.ts
│   └── repositories/<x>.repository.ts     interfaz (PostgreSQL)
│       └── implements/<x>.repository.impl.ts
├── providers/              servicios externos (API de tiendas, Telegram): interfaz + api/ o implements/ + mappers/
├── middlewares/            clave de acceso
└── shared/                 db, types, errors, utils (solo de esta carpeta)
```

| Carpeta | Qué es | Dónde corre |
|---|---|---|
| `db-core-comprasperu/` | Esquema de Supabase (PostgreSQL) con Liquibase: cambios versionados, nunca a mano. | — |
| `se-business-comprasperu-offers/` | **API Offers**: el adaptador que usan los jobs. Recibe tienda, filtro, límite, página y categoría, y llama a la API de Render o a la de la Mac (por Cloudflare Tunnel). | Render (Node). El Worker de Cloudflare queda como alternativa, sin uso |
| `se-external-comprasperu-stores/` | **API de tiendas**: habla directo con cada tienda. Un código, dos roles: `render` (31 tiendas que aceptan servidores) y `mac` (Ripley, Falabella, EFE, La Curacao, Marathon). | Render y MacBook (apagada por ahora) |
| `jb-comprasperu-ingress/` | Captura ofertas por filtros y las guarda (`capture_offers`). Páginas 1–3 de mayor descuento cada 20 min; el resto, cada hora. | Cloudflare (cron cada minuto) |
| `jb-comprasperu-egress/` | Elige las ofertas que valen (descuento real según el historial) y avisa por Telegram, sin repetir (idempotencia en Supabase). El historial lo guardan ingress y watch con `capture_offers`. | Cloudflare (cron cada minuto) |
| `jb-comprasperu-watch/` | Vuelve a consultar, por su id, los productos sin precio de hoy, y borra logs de más de 30 días. | Cloudflare (cron cada 30 min) |
| `jb-comprasperu-summary/` | Resumen con imagen en Telegram a las 9, 13, 18 y 22 h de Lima. | Cloudflare (cron `0 14,18,23,3` UTC) |
| `se-business-comprasperu-web/` | **API de la web**: búsqueda (en vivo por la API Offers + base), detalle con historial, tiendas, categorías, fotos y alertas. Pública, CORS solo para la web. | Render (Node) |
| `st-comprasperu-web/` | Web del comparador (compras-peru.pages.dev). Lee todo de `se-business-comprasperu-web`. Se publica a mano con Actions → `deploy-web`. | Cloudflare Pages |
| `scripts/` | `cargar-avisos-telegram` (avisos ya enviados) y `sembrar-targets` (qué lee ingress). | Local |
| `docs/` | Arquitectura y decisiones. | — |
| `CLAUDE.md`, `.claude/` | Reglas, skills y permisos del agente que trabaja en este repo. | — |

En la base, un pg_cron recalcula cada 30 min los productos con precio viejo (`sch_core.refresh_stale_products()`).

## Desplegar

| Pieza | Cómo |
|---|---|
| `db-core-comprasperu` | Al mergear a `master`: el pipeline aplica los cambios con Liquibase en Supabase. |
| APIs en Render (tiendas, Offers, web) | Automático al mergear a `master`, solo si cambió su carpeta (`buildFilter` en `render.yaml`). |
| Jobs (y el Worker alternativo de API Offers) | A mano: Actions → `deploy-workers` → elegir la pieza (cuenta de Cloudflare `parulitotv`). |
| `st-comprasperu-web` | A mano: Actions → `deploy-web` (Cloudflare Pages). |
| API de tiendas en la Mac | launchd + Cloudflare Tunnel (`deploy/mac/`). Hoy apagada. |

Detalle, forzar un despliegue y vuelta atrás: skill `desplegar` y [docs/arranque.md](docs/arranque.md).

## Reglas

- Idempotencia en Supabase: un aviso se «reserva» con un `UPDATE … RETURNING` sobre `sch_core.t_offers.notified_*`.
- Historial solo cuando el precio cambia (`sch_core.t_price_points`, por intervalos `valid_from` → `last_seen_on`,
  fecha de Lima): una fila por precio mientras no cambie.
- Temas de Telegram: «X% a Y% Descuento» 🔥 y «S/ X a S/ Y Precio» 💰 (copias a precio solo desde 70 %).
- Secretos solo en `~/.config/compras-peru/`, `.dev.vars` (local, sin commitear), `wrangler secret`, variables de
  Render o GitHub Secrets; nunca en el repo.
- Ramas `feat/…`, `fix/…`, `ci/…` o `chore/…`; todo por PR, nada directo a `master`.
- Un pipeline por pieza: solo corre el de la carpeta que cambia.
