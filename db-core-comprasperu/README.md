# Base de datos (Liquibase)

Los cambios de la base viven en `sql/`, en SQL normal con cabecera de Liquibase. Se aplican en orden.

| Archivo | Qué hace |
|---|---|
| `001-esquema-base.sql` | Esquema que ya existía al 2026-11-27 |
| `002-tiendas-y-categorias.sql` | Tiendas y categorías (no duplica si ya existen) |
| `003-jobs-e-idempotencia.sql` | `offers.notified_at/notified_price`, `capture_targets`, `job_state`, `notification_log` |
| `004-funcion-capture-offers.sql` | `capture_offers()` y `refresh_product_summary()`: guardan lo capturado y el historial solo si cambió |

## Base nueva (ej. local de prueba)
```
liquibase --changelog-file=changelog.yaml --url=jdbc:postgresql://localhost:5432/compras_poc \
  --username=pgadmin --password=*** update
```

## Base que ya existe (core_compras_dev, Supabase)
El esquema base ya está creado: se marca 001 como aplicado y luego se aplica el resto.
```
liquibase ... mark-next-changeset-ran   # solo la primera vez: registra 001 sin ejecutarlo
liquibase ... update
```
Con Supabase usar la **conexión directa** (puerto 5432), no el pooler.

Mientras se use Liquibase, la API no debería crear tablas sola (`create_all` en `app/main.py`): pendiente de quitar.

## POC de jobs (local)
1. `api-compras` en dos roles (sin base de datos):
   `CAPTURE_ROLE=render CAPTURE_STORES=oechsle,plazavea,promart uvicorn app.capture_api:app --port 8031`
   `CAPTURE_ROLE=mac CAPTURE_STORES=ripley CAPTURE_KEY=… uvicorn app.capture_api:app --port 8032`
2. Jobs: en cada `jb-comprasperu-*/`, con la clave en `.dev.vars` (`MAC_API_KEY=…`):
   `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE=postgres://…/compras_poc npx wrangler dev --test-scheduled`
3. Disparar: `curl "http://127.0.0.1:8787/__scheduled?cron=*+*+*+*+*"` (ingress), `cron=*/2+*+*+*+*` (egress),
   `cron=0+11+*+*+*` (watcher). En el POC egress no llama a Telegram (`SEND_MODE=dry-run`).
