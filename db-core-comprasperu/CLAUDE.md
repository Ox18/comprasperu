# db-core-comprasperu

Esquema `sch_core` de Supabase con Liquibase. Skill: `nueva-migracion`.
- Un cambio = un archivo nuevo `sql/NNN-<tema>.sql` con `--rollback`. Nunca editar uno ya mergeado (el hook lo frena),
  salvo `004-funciones.sql` (`runOnChange`).
- Solo `sch_core`, tablas `t_`. `public` es el respaldo del comparador: no se toca.
- Se aplica solo al mergear a `master` (pipeline `db-core-comprasperu`); nunca a mano.
- Historial por intervalos (`valid_from` → `last_seen_on`): nunca una fila por día con el mismo precio.
