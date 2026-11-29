---
name: nueva-migracion
description: Agregar un cambio a la base de Supabase (schema sch_core) con Liquibase en db-core-comprasperu. Usar para crear o cambiar tablas, columnas, índices o funciones.
---

# Nuevo cambio de base (db-core-comprasperu)

1. Rama nueva: `git switch -c feat/<tema>` desde `master` actualizado.
2. Archivo nuevo `db-core-comprasperu/sql/NNN-<tema>.sql` (siguiente número; `changelog.yaml` usa includeAll, no hay que registrarlo):
   ```sql
   --liquibase formatted sql

   --changeset comprasperu:NNN-<id-corto>
   --comment: Qué cambia y por qué, en una línea.
   ALTER TABLE sch_core.t_<tabla> ADD COLUMN <col> <tipo>;
   --rollback ALTER TABLE sch_core.t_<tabla> DROP COLUMN <col>;
   ```
   - Todo en `sch_core`, tablas con prefijo `t_`.
   - Siempre `--rollback`. Si depende de datos, usar `--preconditions onFail:MARK_RAN`.
   - Funciones: se editan en `004-funciones.sql` (changeset `runOnChange:true`, `SET search_path = sch_core, pg_temp`).
   - Nunca editar un changeset ya aplicado: la validación falla por checksum.
3. Agregar la fila del archivo a la tabla de `db-core-comprasperu/README.md`.
4. PR a `master`. El pipeline `db-core-comprasperu` prueba en un Postgres vacío (validate, update dos veces y prueba de humo).
5. Al mergear, el pipeline hace `validate` → `status` → `update` en Supabase. Revisar en el log del run que la clave no aparezca.
6. Si un job usa la columna nueva, cambiar ese job en **otro PR**, después de que la base esté aplicada.
