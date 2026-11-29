# Compras Perú

Captura ofertas de tiendas peruanas, guarda su historial de precios en Supabase y avisa por Telegram.

La estrategia es **no recorrer tiendas completas**: se leen solo los listados filtrados que la propia tienda
ofrece (mayor descuento, menor precio, más nuevos, recomendados…) y, varias veces al día, se vuelve a consultar
cada producto ya capturado que todavía no tiene precio de hoy.

## Estructura

![Estructura de Compras Perú](docs/arquitectura.png)

Diagrama y decisiones: [docs/arquitectura.md](docs/arquitectura.md). Cómo arrancar: [docs/arranque.md](docs/arranque.md).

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
| `se-business-comprasperu-offers/` | **API Offers**: el adaptador que usan los jobs. Recibe tienda, filtro, límite, página y categoría, y llama a la API de Render o a la de la Mac (por Cloudflare Tunnel). | Cloudflare |
| `se-external-comprasperu-stores/` | **API de tiendas**: habla directo con cada tienda. Un código, dos roles: `render` (tiendas que aceptan servidores) y `mac` (Ripley, Falabella). | Render y MacBook |
| `jb-comprasperu-ingress/` | Captura ofertas por filtros y las guarda (`capture_offers`). | Cloudflare (cron) |
| `jb-comprasperu-egress/` | Guarda el histórico y avisa por Telegram, sin repetir (idempotencia en Supabase). | Cloudflare (cron) |
| `jb-comprasperu-watch/` | Vuelve a consultar, por su id, los productos sin precio de hoy. Varias veces al día. | Cloudflare (cron) |
| `jb-comprasperu-summary/` | Resumen con imagen en Telegram varias veces al día. | Cloudflare (cron) |
| `st-comprasperu-web/` | Web del comparador. | Cloudflare Pages |
| `scripts/` | `cargar-avisos-telegram` (avisos ya enviados) y `sembrar-targets` (qué lee ingress). | Local |
| `docs/` | Arquitectura y decisiones. | — |
| `CLAUDE.md`, `.claude/` | Reglas, skills y permisos del agente que trabaja en este repo. | — |

## Reglas

- Idempotencia en Supabase: un aviso se «reserva» con un `UPDATE … RETURNING` sobre `offers.notified_*`.
- Historial solo cuando el precio cambia (`price_points`, único por oferta y día, fecha de Lima).
- Temas de Telegram: «X% a Y% Descuento» 🔥 y «S/ X a S/ Y Precio» 💰 (copias a precio solo desde 70 %).
- Secretos solo en `.dev.vars`, `wrangler secret` o variables de Render; nunca en el repo.
- Ramas `feat/…`, `fix/…`; nada directo a `master`.
- Un pipeline por pieza: solo corre el de la carpeta que cambia.
