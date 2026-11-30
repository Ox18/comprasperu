# db-core-comprasperu

Base de datos de Compras Perú en Supabase (PostgreSQL), versionada con Liquibase. Todo vive en el schema
**`sch_core`** y las tablas usan el prefijo **`t_`**. `public` queda con lo antiguo del comparador.

| Archivo | Qué hace |
|---|---|
| `sql/000-schema.sql` | Crea `sch_core` |
| `sql/001-tablas-base.sql` | `t_stores`, `t_categories`, `t_products`, `t_offers`, `t_price_points`, `t_alerts`, `t_comparisons`, `t_comparison_matches`, `t_external_*` |
| `sql/002-tiendas-y-categorias.sql` | Tiendas y categorías (no duplica si ya existen) |
| `sql/003-jobs-e-idempotencia.sql` | `t_offers.notified_at/notified_price`, `t_capture_targets`, `t_job_state`, `t_notification_log` |
| `sql/004-funciones.sql` | `sch_core.capture_offers()` (guarda lo capturado y el historial por intervalos) y la primera versión de `refresh_product_summary()` (la vigente está en `013`) |
| `sql/005-historial-intervalos-y-crash-log.sql` | Historial por intervalos (`valid_from` / `last_seen_on`), `t_job_runs`, `t_crash_log` y `purge_job_logs()` |
| `sql/006-migrar-datos-de-public.sql` | Copia una vez los datos de `public` a `sch_core` (mismos id; historial convertido a intervalos). Si no hay `public` o `sch_core` ya tiene datos, se marca como hecho sin ejecutar |
| `sql/007-filtros-telegram-y-precio-real.sql` | `t_capture_targets` con filtro + página; `t_notification_log` con ids de Telegram y el motivo del aviso; `offer_price_stats()` (precio habitual y mínimo de 60 días) |
| `sql/008-ofertas-por-link-y-cursor-egress.sql` | `norm_url()` / `url_external_id()` para ofertas cargadas sin id de tienda; egress empieza desde la fecha del despliegue |
| `sql/009-avisos-vencidos.sql` | `t_notification_log`: cuándo se editó el aviso en Telegram porque la oferta se acabó (sin stock o subió de precio) |
| `sql/010-ajustes.sql` | `t_settings`: ajustes que cambian sin desplegar (dirección del túnel de la Mac, tiendas que van a la Mac) |
| `sql/011-egress-mejores-primero.sql` | `t_offers.egress_checked_price`: precio al que egress ya descartó una oferta (no la revisa de nuevo hasta que cambie) |
| `sql/012-historial-por-producto.sql` | `product_price_stats()`: historial del producto en todas las tiendas (cada día, el precio más bajo), para ofertas con poco historial propio |
| `sql/013-precio-vigente.sql` | `refresh_product_summary()` vigente (solo ofertas vistas en 3 días; un descuento > 95 % no cuenta), `refresh_stale_products()` y su pg_cron cada 30 min (solo si la base tiene pg_cron) |

## Historial por intervalos (`t_price_points`)

Una fila por precio mientras no cambie: `valid_from` = primer día visto, `last_seen_on` = último día confirmado.
- Mismo precio → solo se mueve `last_seen_on`.
- Precio distinto otro día → fila nueva desde hoy.
- Varios precios el mismo día → queda el más bajo.
- Mismo precio después de días sin captura → el tramo se estira hasta hoy y cubre esos días (se asume que no cambió).
- Días entre `last_seen_on` y el siguiente `valid_from` = no se vio (solo pasa cuando el precio cambió).

## Fallas (`t_job_runs`, `t_crash_log`)

- `t_job_runs`: una fila por vuelta de cada job, aunque se caiga (`running` → `ok` / `parcial` / `error`).
- `t_crash_log`: cada falla con su tipo: `tienda_caida`, `bloqueo`, `mac_apagada`, `timeout`, `datos_invalidos`,
  `bd`, `telegram`, `crash` (el job entero se cayó), `otro`.
- Si la base misma no responde, no hay dónde guardar: queda en los logs de Cloudflare.
- `jb-comprasperu-watch` borra lo de más de 30 días (`purge_job_logs`).

```sql
-- ¿Qué falló hoy?
select job, store_slug, kind, count(*) from sch_core.t_crash_log
 where created_at > now() - interval '1 day' group by 1, 2, 3 order by 4 desc;
```

Reglas: un cambio = un archivo nuevo (nunca editar uno ya aplicado, salvo `capture_offers` en `004`, que tiene
`runOnChange`). `refresh_product_summary` se cambia con un archivo nuevo: no tocar su changeset de `004`, que pisaría
la de `013`. Nada se crea a mano en Supabase.

## Pipeline (`.github/workflows/db-core-comprasperu.yml`)

- **Pull request a `master`:** prueba los cambios en un PostgreSQL vacío (dos veces) y `capture_offers`.
- **Push a `master`:** los aplica en Supabase. Usa el secreto `SUPABASE_POOLER_URL` (pooler en modo sesión,
  puerto 5432: GitHub no tiene IPv6 y la conexión directa de Supabase solo responde por IPv6).

## Local

```
liquibase --changelog-file=changelog.yaml --url=jdbc:postgresql://localhost:5432/db_comprasperu \
  --username=pgadmin --password=*** update
```
