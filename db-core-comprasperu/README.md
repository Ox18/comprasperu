# db-core-comprasperu

Base de datos de Compras Perú en Supabase (PostgreSQL), versionada con Liquibase. Todo vive en el schema
**`sch_core`** y las tablas usan el prefijo **`t_`**. `public` queda con lo antiguo del comparador.

| Archivo | Qué hace |
|---|---|
| `sql/000-schema.sql` | Crea `sch_core` |
| `sql/001-tablas-base.sql` | `t_stores`, `t_categories`, `t_products`, `t_offers`, `t_price_points`, `t_alerts`, `t_comparisons`, `t_comparison_matches`, `t_external_*` |
| `sql/002-tiendas-y-categorias.sql` | Tiendas y categorías (no duplica si ya existen) |
| `sql/003-jobs-e-idempotencia.sql` | `t_offers.notified_at/notified_price`, `t_capture_targets`, `t_job_state`, `t_notification_log` |
| `sql/004-funciones.sql` | `sch_core.capture_offers()` y `sch_core.refresh_product_summary()`: guardan lo capturado y el historial solo si cambió |

Reglas: un cambio = un archivo nuevo (nunca editar uno ya aplicado, salvo las funciones, que tienen
`runOnChange`). Nada se crea a mano en Supabase.

## Pipeline (`.github/workflows/db-core-comprasperu.yml`)

- **Pull request a `master`:** prueba los cambios en un PostgreSQL vacío (dos veces) y `capture_offers`.
- **Push a `master`:** los aplica en Supabase. Usa el secreto `SUPABASE_POOLER_URL` (pooler en modo sesión,
  puerto 5432: GitHub no tiene IPv6 y la conexión directa de Supabase solo responde por IPv6).

## Local

```
liquibase --changelog-file=changelog.yaml --url=jdbc:postgresql://localhost:5432/db_comprasperu \
  --username=pgadmin --password=*** update
```
