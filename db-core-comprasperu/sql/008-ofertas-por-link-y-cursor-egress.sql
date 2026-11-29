--liquibase formatted sql

--changeset comprasperu:008-norm-url splitStatements:false runOnChange:true
--comment: Link normalizado (sin http, www, parámetros ni / final). Sirve para reconocer una oferta cargada sin su
--  id de tienda (avisos antiguos de Telegram: external_id provisional = 'url:' + md5 del link normalizado).
CREATE OR REPLACE FUNCTION sch_core.norm_url(p_url text)
RETURNS text
LANGUAGE sql IMMUTABLE
AS $$
    SELECT lower(regexp_replace(regexp_replace(split_part(split_part(coalesce(p_url, ''), '#', 1), '?', 1),
                                               '^https?://(www\.)?', ''), '/+$', ''));
$$;

CREATE OR REPLACE FUNCTION sch_core.url_external_id(p_url text)
RETURNS text
LANGUAGE sql IMMUTABLE
AS $$
    SELECT 'url:' || md5(sch_core.norm_url(p_url));
$$;
--rollback DROP FUNCTION IF EXISTS sch_core.url_external_id(text); DROP FUNCTION IF EXISTS sch_core.norm_url(text);

--changeset comprasperu:008-cursor-egress
--comment: egress empieza desde ahora: lo ya migrado o cargado no se avisa de nuevo al desplegar.
INSERT INTO sch_core.t_job_state (job, cursor_at) VALUES ('egress', now())
ON CONFLICT (job) DO UPDATE SET cursor_at = greatest(sch_core.t_job_state.cursor_at, EXCLUDED.cursor_at);
--rollback DELETE FROM sch_core.t_job_state WHERE job = 'egress';
