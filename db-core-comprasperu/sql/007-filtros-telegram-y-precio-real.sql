--liquibase formatted sql

--changeset comprasperu:007-capture-targets-filtros
--comment: ingress lee listados filtrados (descuento, menor precio, nuevos…) por página, no solo palabras.
--  Un target es tienda + filtro + página, o tienda + palabra (búsqueda), según lo que acepte la tienda.
ALTER TABLE sch_core.t_capture_targets ADD COLUMN filter varchar(20)
    CHECK (filter IN ('descuento', 'menor-precio', 'mayor-precio', 'nuevos', 'recomendados'));
ALTER TABLE sch_core.t_capture_targets ADD COLUMN page integer NOT NULL DEFAULT 1 CHECK (page BETWEEN 1 AND 200);
ALTER TABLE sch_core.t_capture_targets ALTER COLUMN term DROP NOT NULL;
ALTER TABLE sch_core.t_capture_targets ADD CONSTRAINT ck_t_capture_targets_que_leer CHECK (term IS NOT NULL OR filter IS NOT NULL);
ALTER TABLE sch_core.t_capture_targets DROP CONSTRAINT uq_t_capture_target;
CREATE UNIQUE INDEX uq_t_capture_targets ON sch_core.t_capture_targets
    (store_slug, coalesce(term, ''), coalesce(filter, ''), page);
--rollback DROP INDEX sch_core.uq_t_capture_targets; ALTER TABLE sch_core.t_capture_targets DROP CONSTRAINT ck_t_capture_targets_que_leer; ALTER TABLE sch_core.t_capture_targets DROP COLUMN page; ALTER TABLE sch_core.t_capture_targets DROP COLUMN filter;

--changeset comprasperu:007-notification-log-telegram
--comment: Ids de los mensajes enviados (uno por tema) para poder editarlos después, y por qué se avisó.
ALTER TABLE sch_core.t_notification_log ADD COLUMN telegram_messages jsonb;      -- [{topic, chat_id, message_id}]
ALTER TABLE sch_core.t_notification_log ADD COLUMN usual_price numeric(12,2);    -- precio habitual 60 días
ALTER TABLE sch_core.t_notification_log ADD COLUMN min_price numeric(12,2);      -- mínimo 60 días
ALTER TABLE sch_core.t_notification_log ADD COLUMN history_days integer;         -- días con historial en esos 60
ALTER TABLE sch_core.t_notification_log ADD COLUMN real_pct integer;             -- descuento contra el precio habitual
ALTER TABLE sch_core.t_notification_log ADD COLUMN reason varchar(30);           -- minimo_60d | bajo_habitual | sin_historial
ALTER TABLE sch_core.t_notification_log ALTER COLUMN topic TYPE varchar(200);
--rollback ALTER TABLE sch_core.t_notification_log DROP COLUMN reason, DROP COLUMN real_pct, DROP COLUMN history_days, DROP COLUMN min_price, DROP COLUMN usual_price, DROP COLUMN telegram_messages;

--changeset comprasperu:007-offer-price-stats splitStatements:false runOnChange:true
--comment: Precio de referencia de una oferta según su historial (idea de Christian: un «descuento» que vuelve al
--  precio de siempre no es descuento). Ventana: los p_days días ANTERIORES a hoy (hoy no cuenta).
--    usual_price  = el precio que más días tuvo en la ventana (si empatan, el más bajo)
--    min_price    = el más bajo de la ventana
--    history_days = cuántos días de la ventana tienen precio confirmado
CREATE OR REPLACE FUNCTION sch_core.offer_price_stats(p_offer integer, p_days integer DEFAULT 60, p_day date DEFAULT NULL)
RETURNS TABLE (usual_price numeric, min_price numeric, history_days integer)
LANGUAGE sql STABLE
SET search_path = sch_core, pg_temp
AS $$
    WITH bounds AS (
        SELECT coalesce(p_day, (now() AT TIME ZONE 'America/Lima')::date) - p_days AS d_from,
               coalesce(p_day, (now() AT TIME ZONE 'America/Lima')::date) - 1      AS d_to
    ), clipped AS (
        SELECT pp.price, least(pp.last_seen_on, b.d_to) - greatest(pp.valid_from, b.d_from) + 1 AS days
          FROM t_price_points pp, bounds b
         WHERE pp.offer_id = p_offer AND pp.price > 0
           AND pp.valid_from <= b.d_to AND pp.last_seen_on >= b.d_from
    ), by_price AS (
        SELECT price, sum(days) AS days FROM clipped GROUP BY price
    )
    SELECT (SELECT price FROM by_price ORDER BY days DESC, price ASC LIMIT 1),
           (SELECT min(price) FROM by_price),
           coalesce((SELECT sum(days) FROM by_price), 0)::int;
$$;
--rollback DROP FUNCTION IF EXISTS sch_core.offer_price_stats(integer, integer, date);
