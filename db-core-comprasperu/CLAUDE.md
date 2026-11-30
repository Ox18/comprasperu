# db-core-comprasperu

Esquema `sch_core` de Supabase con Liquibase. Skill: `nueva-migracion`.
- Un cambio = un archivo nuevo `sql/NNN-<tema>.sql` con `--rollback`. Nunca editar uno ya mergeado (el hook lo frena),
  salvo el changeset `004-capture-offers` de `004-funciones.sql` (`runOnChange`).
- `refresh_product_summary` vigente está en `013-precio-vigente.sql`. El changeset `004-refresh-product-summary` no se
  toca: si cambia, Liquibase lo vuelve a aplicar y pisa la versión de `013` (la web vuelve a mostrar precios viejos).
- Las demás funciones (`005`, `007`, `008`, `012`, `013`) se cambian con un archivo nuevo (`CREATE OR REPLACE`).
- Solo `sch_core`, tablas `t_`. `public` es el respaldo del comparador: no se toca.
- Se aplica solo al mergear a `master` (pipeline `db-core-comprasperu`); nunca a mano.
- Historial por intervalos (`valid_from` → `last_seen_on`): nunca una fila por día con el mismo precio.
