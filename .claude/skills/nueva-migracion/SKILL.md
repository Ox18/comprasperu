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
   - Funciones (siempre con `SET search_path = sch_core, pg_temp`):
     - `capture_offers` se edita en `004-funciones.sql` (changeset `004-capture-offers`, `runOnChange:true`).
     - `refresh_product_summary` vigente está en `013`: cambiarla con un archivo nuevo. Nunca tocar el changeset
       `004-refresh-product-summary`, porque se volvería a aplicar y pisaría la de `013`.
     - Las demás (`005`, `007`, `008`, `012`, `013`): archivo nuevo con `CREATE OR REPLACE`.
   - Nunca editar un changeset ya aplicado: la validación falla por checksum.
3. Agregar la fila del archivo a la tabla de `db-core-comprasperu/README.md`.
4. PR a `master`. El pipeline `db-core-comprasperu` prueba en un Postgres vacío (validate, update dos veces y prueba de humo).
5. Al mergear, el pipeline hace `validate` → `status` → `update` en Supabase. Revisar en el log del run que la clave no aparezca.
6. Si un job usa la columna nueva, cambiar ese job en **otro PR**, después de que la base esté aplicada.
