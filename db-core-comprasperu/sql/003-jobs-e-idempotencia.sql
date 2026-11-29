--liquibase formatted sql

--changeset comprasperu:003-idempotencia-avisos
--comment: Idempotencia de avisos en la misma oferta: cuándo y a qué precio se avisó.
ALTER TABLE sch_core.t_offers ADD COLUMN IF NOT EXISTS notified_at timestamptz;
ALTER TABLE sch_core.t_offers ADD COLUMN IF NOT EXISTS notified_price numeric(12,2);
-- egress busca lo que cambió desde su última vuelta: last_seen con índice.
CREATE INDEX IF NOT EXISTS ix_t_offers_last_seen ON sch_core.t_offers (last_seen);
--rollback DROP INDEX IF EXISTS sch_core.ix_t_offers_last_seen; ALTER TABLE sch_core.t_offers DROP COLUMN IF EXISTS notified_price; ALTER TABLE sch_core.t_offers DROP COLUMN IF EXISTS notified_at;

--changeset comprasperu:003-capture-targets
--comment: Qué lee ingress (tienda + término o página) y dónde: render = servidor, mac = API de la Mac por el túnel.
CREATE TABLE IF NOT EXISTS sch_core.t_capture_targets (
    id          serial PRIMARY KEY,
    store_slug  varchar(40) NOT NULL REFERENCES sch_core.t_stores(slug),
    term        varchar(120) NOT NULL,
    runner      varchar(10) NOT NULL CHECK (runner IN ('render', 'mac')),
    active      boolean NOT NULL DEFAULT true,
    last_run_at timestamptz,
    last_ok_at  timestamptz,
    last_count  integer,
    last_error  text,
    CONSTRAINT uq_t_capture_target UNIQUE (store_slug, term)
);
--rollback DROP TABLE sch_core.t_capture_targets;

--changeset comprasperu:003-job-state
--comment: Estado de cada job (cursor de egress, última corrida). Una fila por job.
CREATE TABLE IF NOT EXISTS sch_core.t_job_state (
    job         varchar(40) PRIMARY KEY,
    cursor_at   timestamptz,
    last_run_at timestamptz,
    last_result jsonb
);
--rollback DROP TABLE sch_core.t_job_state;

--changeset comprasperu:003-notification-log
--comment: Registro de cada aviso (enviado o simulado). mode = dry-run en local: no llama a Telegram.
CREATE TABLE IF NOT EXISTS sch_core.t_notification_log (
    id         bigserial PRIMARY KEY,
    offer_id   integer NOT NULL REFERENCES sch_core.t_offers(id) ON DELETE CASCADE,
    price      numeric(12,2) NOT NULL,
    list_price numeric(12,2),
    pct        integer,
    topic      varchar(60),
    mode       varchar(10) NOT NULL CHECK (mode IN ('dry-run', 'telegram')),
    ok         boolean NOT NULL,
    error      text,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_t_notification_log_offer ON sch_core.t_notification_log (offer_id, created_at);
--rollback DROP TABLE sch_core.t_notification_log;
