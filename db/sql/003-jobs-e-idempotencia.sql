--liquibase formatted sql

--changeset compras:003-idempotencia-avisos
--comment: Idempotencia de avisos en la misma oferta: cuándo y a qué precio se avisó.
ALTER TABLE public.offers ADD COLUMN IF NOT EXISTS notified_at timestamptz;
ALTER TABLE public.offers ADD COLUMN IF NOT EXISTS notified_price numeric(12,2);
-- egress busca lo que cambió desde su última vuelta: last_seen con índice.
CREATE INDEX IF NOT EXISTS ix_offers_last_seen ON public.offers (last_seen);
--rollback DROP INDEX IF EXISTS public.ix_offers_last_seen; ALTER TABLE public.offers DROP COLUMN IF EXISTS notified_price; ALTER TABLE public.offers DROP COLUMN IF EXISTS notified_at;

--changeset compras:003-capture-targets
--comment: Qué lee ingress (tienda + término o página) y dónde: render = servidor, mac = API de la Mac por el túnel.
CREATE TABLE IF NOT EXISTS public.capture_targets (
    id          serial PRIMARY KEY,
    store_slug  varchar(40) NOT NULL REFERENCES public.stores(slug),
    term        varchar(120) NOT NULL,
    runner      varchar(10) NOT NULL CHECK (runner IN ('render', 'mac')),
    active      boolean NOT NULL DEFAULT true,
    last_run_at timestamptz,
    last_ok_at  timestamptz,
    last_count  integer,
    last_error  text,
    CONSTRAINT uq_capture_target UNIQUE (store_slug, term)
);
--rollback DROP TABLE public.capture_targets;

--changeset compras:003-job-state
--comment: Estado de cada job (cursor de egress, última corrida). Una fila por job.
CREATE TABLE IF NOT EXISTS public.job_state (
    job         varchar(40) PRIMARY KEY,
    cursor_at   timestamptz,
    last_run_at timestamptz,
    last_result jsonb
);
--rollback DROP TABLE public.job_state;

--changeset compras:003-notification-log
--comment: Registro de cada aviso (enviado o simulado). mode = dry-run en local: no llama a Telegram.
CREATE TABLE IF NOT EXISTS public.notification_log (
    id         bigserial PRIMARY KEY,
    offer_id   integer NOT NULL REFERENCES public.offers(id) ON DELETE CASCADE,
    price      numeric(12,2) NOT NULL,
    list_price numeric(12,2),
    pct        integer,
    topic      varchar(60),
    mode       varchar(10) NOT NULL CHECK (mode IN ('dry-run', 'telegram')),
    ok         boolean NOT NULL,
    error      text,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_notification_log_offer ON public.notification_log (offer_id, created_at);
--rollback DROP TABLE public.notification_log;
