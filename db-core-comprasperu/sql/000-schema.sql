--liquibase formatted sql

--changeset comprasperu:000-schema-sch-core
--comment: Esquema propio de Compras Perú. Las tablas usan el prefijo t_. public queda para lo antiguo.
CREATE SCHEMA IF NOT EXISTS sch_core;
--rollback DROP SCHEMA sch_core;
