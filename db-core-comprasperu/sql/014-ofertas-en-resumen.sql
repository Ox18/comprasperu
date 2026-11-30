--liquibase formatted sql

--changeset comprasperu:014-ofertas-en-resumen
--comment: El resumen sale cada hora y no repite ofertas: guarda cuándo y a qué precio salió cada una. Solo vuelve a salir si baja ≥ 5 % desde ese precio.
ALTER TABLE sch_core.t_offers ADD COLUMN IF NOT EXISTS summarized_at timestamptz;
ALTER TABLE sch_core.t_offers ADD COLUMN IF NOT EXISTS summarized_price numeric(12,2);
--rollback ALTER TABLE sch_core.t_offers DROP COLUMN IF EXISTS summarized_price; ALTER TABLE sch_core.t_offers DROP COLUMN IF EXISTS summarized_at;
