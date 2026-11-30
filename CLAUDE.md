# Compras Perú — reglas para el agente

Captura ofertas de tiendas peruanas, guarda su historial en Supabase y avisa por Telegram.
Arquitectura y decisiones: `docs/arquitectura.md`. Arranque y vuelta atrás: `docs/arranque.md`.

## Cómo responder
- En español, corto, sencillo y poco técnico. Antes de cambios grandes (nombres, diseño, estructura), mostrar cómo quedaría.

## Piezas (cada carpeta es independiente)
| Carpeta | Qué es | Dónde corre |
|---|---|---|
| `db-core-comprasperu/` | Esquema `sch_core` (tablas `t_`) con Liquibase | Supabase (pipeline al mergear) |
| `se-external-comprasperu-stores/` | API de tiendas (Python/FastAPI), roles `render` y `mac` | Render · Mac por túnel |
| `se-business-comprasperu-offers/` | API Offers (TS): elige Render o Mac según la tienda | Render (Node) · también Worker |
| `se-business-comprasperu-web/` | API de la web compras-peru.pages.dev (TS): búsqueda, detalle e historial | Render (Node) |
| `st-comprasperu-web/` | Web compras-peru.pages.dev (React/Vite); antes en `compras-comparador/frontend`. `redirect/`: Worker que manda el workers.dev viejo a la web | Cloudflare Pages + Worker, cuenta wdelgadoalama (a mano) |
| `jb-comprasperu-{ingress,egress,watch,summary}/` | Jobs (TS, cron): ingress y egress cada minuto, watch cada 30 min, summary cada hora | Cloudflare Workers, cuenta parulitotv |
| `scripts/` | Cargas locales (`sembrar-targets`, `cargar-avisos-telegram`) | Local |

- **Ninguna carpeta importa archivos de otra.** Si algo se comparte, se copia en el `shared/` de cada una.
- Capas como `se-business-sales`: `features/<f>/{route,controller,schemas,services,repositories}` con interfaz +
  `implements/`, `providers/` (interfaz + `api/` + `mappers/`), `middlewares/`, `shared/`.
- Nombres: `db-`, `se-business-`, `se-external-`, `jb-`, `st-` + `comprasperu`.

## Direcciones
- API de tiendas: https://se-external-comprasperu-stores.onrender.com (header `x-capture-key`)
- API Offers: https://se-business-comprasperu-offers.onrender.com (header `x-api-key`)
- API de la web: https://se-business-comprasperu-web.onrender.com (pública, CORS solo para la web)
- Las tres tienen `GET /health` sin clave. Plan free: la primera llamada tras un rato tarda 30–50 s.

## Reglas
- **Todo cambio por PR a `master`**, desde una rama `feat/`, `fix/`, `ci/` o `chore/`. Correr `git-cuenta` antes de cada commit.
- Commits y PRs **sin** `Co-Authored-By` ni ninguna firma o mención del asistente.
- **Un pipeline por pieza:** cada workflow tiene filtro de rutas; Render vuelve a desplegar un servicio solo si cambia su carpeta.
- **Secretos:** nunca en archivos del repo, comandos visibles ni respuestas. Viven en `~/.config/compras-peru/`
  (`supabase.env`, `comprasperu-claves.env`, `vigilante.env`), en Render, en `wrangler secret` o en GitHub Secrets.
  Leerlos con `set -a; . archivo; set +a` dentro del comando, sin imprimirlos. Clave de la API de Render: Llavero, servicio `render-api-key`.
- **Base:** un cambio = un archivo nuevo en `db-core-comprasperu/sql/` con `--rollback`. Nunca editar uno ya aplicado
  (salvo `004-funciones.sql`, que es `runOnChange`). Nunca cambiar la base a mano.
- **Historial solo cuando cambia el precio** (intervalos `valid_from` → `last_seen_on`). No gastar espacio.
- **Telegram:** nunca mandar mensajes de prueba al grupo sin que se pida. egress y summary mandan al grupo real desde
  2026-11-29 (`SEND_MODE: telegram`); para probar en local, siempre `--var SEND_MODE:dry-run`.
- **Cada falla se guarda** en `sch_core.t_crash_log`; cada vuelta de job en `sch_core.t_job_runs`.
- No evadir bloqueos de las tiendas (403/429): se registran como `bloqueo` y se respeta el límite.
- Probar todo local antes de desplegar y apagar los servidores locales al terminar. Presupuesto de RAM: 10 GB.
- Registrar lo relevante en `../../proyectos/compras/CONTEXTO.md` (bitácora con fecha).

## Diagrama
`docs/arquitectura.png` (README y `docs/arquitectura.md`) es un diagrama de contenedores (estilo C4), horizontal, dibujado con
`docs/diagrama.py` (posiciones a mano, sin dependencias). Las tablas que usa cada pieza se indican con los códigos de la leyenda (A, B, C, D). Si cambia una pieza, editar el script y regenerar:
`python3 docs/diagrama.py /tmp/a.svg` y captura con Chrome headless (`--window-size=3160,1990 --screenshot=docs/arquitectura.png file:///tmp/a.svg`).

## Lo que tiene el agente en este repo
- **Reglas por carpeta:** cada pieza tiene su `CLAUDE.md` con lo propio de ella.
- **Skills** (`.claude/skills/`): `nueva-migracion`, `nueva-tienda`, `probar-local`, `desplegar`, `revisar-salud`.
- **Subagentes** (`.claude/agents/`): `revisor-pr` (antes de abrir o mergear), `investigador-tienda` (antes de sumar una
  tienda), `diagnostico` (cuando algo falla; solo lee).
- **Hook** (`.claude/hooks/proteger.py`): frena commits o PRs firmados, push a master o force-push, commits en master,
  mostrar archivos de claves, claves escritas en archivos, editar un sql ya aplicado y pasar a Telegram real.
