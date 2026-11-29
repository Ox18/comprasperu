--liquibase formatted sql

--changeset comprasperu:005-price-points-intervalos
--comment: Historial por intervalos: una fila por precio mientras no cambie. valid_from = primer día visto con ese
--  precio, last_seen_on = último día confirmado. Si el precio sigue igual solo se mueve last_seen_on.
ALTER TABLE sch_core.t_price_points RENAME COLUMN day TO valid_from;
ALTER TABLE sch_core.t_price_points ADD COLUMN last_seen_on date;
UPDATE sch_core.t_price_points SET last_seen_on = valid_from WHERE last_seen_on IS NULL;
ALTER TABLE sch_core.t_price_points ALTER COLUMN last_seen_on SET NOT NULL;
ALTER TABLE sch_core.t_price_points ADD CONSTRAINT ck_t_price_points_rango CHECK (last_seen_on >= valid_from);
ALTER TABLE sch_core.t_price_points RENAME CONSTRAINT uq_price_point_day TO uq_t_price_points_offer_from;
-- watch busca ofertas sin precio confirmado hoy.
CREATE INDEX ix_t_price_points_last_seen ON sch_core.t_price_points (last_seen_on);
--rollback DROP INDEX sch_core.ix_t_price_points_last_seen; ALTER TABLE sch_core.t_price_points RENAME CONSTRAINT uq_t_price_points_offer_from TO uq_price_point_day; ALTER TABLE sch_core.t_price_points DROP CONSTRAINT ck_t_price_points_rango; ALTER TABLE sch_core.t_price_points DROP COLUMN last_seen_on; ALTER TABLE sch_core.t_price_points RENAME COLUMN valid_from TO day;

--changeset comprasperu:005-job-runs
--comment: Una fila por cada vez que corre un job (aunque se caiga): estado, resultado y error.
CREATE TABLE sch_core.t_job_runs (
    id           bigserial PRIMARY KEY,
    job          varchar(40) NOT NULL,
    started_at   timestamptz NOT NULL DEFAULT now(),
    finished_at  timestamptz,
    status       varchar(10) NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'ok', 'parcial', 'error')),
    result       jsonb,
    error        text,
    error_stack  text
);
CREATE INDEX ix_t_job_runs_job_started ON sch_core.t_job_runs (job, started_at DESC);
CREATE INDEX ix_t_job_runs_status ON sch_core.t_job_runs (status) WHERE status <> 'ok';
--rollback DROP TABLE sch_core.t_job_runs;

--changeset comprasperu:005-crash-log
--comment: t_crash_log: cada falla o caída dentro de una vuelta (o del job entero): tienda caída, bloqueo, Mac apagada, timeout, datos, base…
CREATE TABLE sch_core.t_crash_log (
    id           bigserial PRIMARY KEY,
    run_id       bigint REFERENCES sch_core.t_job_runs(id) ON DELETE CASCADE,
    job          varchar(40) NOT NULL,
    store_slug   varchar(40),
    target       varchar(300),
    kind         varchar(20) NOT NULL CHECK (kind IN ('tienda_caida', 'bloqueo', 'mac_apagada', 'timeout',
                                                       'datos_invalidos', 'bd', 'telegram', 'crash', 'otro')),
    http_status  integer,
    message      text NOT NULL,
    created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_t_crash_log_created ON sch_core.t_crash_log (created_at DESC);
CREATE INDEX ix_t_crash_log_store ON sch_core.t_crash_log (store_slug, created_at DESC);
--rollback DROP TABLE sch_core.t_crash_log;

--changeset comprasperu:005-purge-job-logs splitStatements:false runOnChange:true
--comment: Borra ejecuciones y errores de más de N días (los errores se van en cascada). La llama watch.
CREATE OR REPLACE FUNCTION sch_core.purge_job_logs(p_days integer DEFAULT 30)
RETURNS integer
LANGUAGE sql
SET search_path = sch_core, pg_temp
AS $$
    WITH d AS (DELETE FROM t_job_runs WHERE started_at < now() - make_interval(days => p_days) RETURNING 1),
         e AS (DELETE FROM t_crash_log WHERE run_id IS NULL AND created_at < now() - make_interval(days => p_days) RETURNING 1)
    SELECT (SELECT count(*) FROM d)::int + (SELECT count(*) FROM e)::int;
$$;
--rollback DROP FUNCTION IF EXISTS sch_core.purge_job_logs(integer);
