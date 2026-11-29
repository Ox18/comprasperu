--liquibase formatted sql

--changeset comprasperu:012-product-price-stats splitStatements:false
--comment: Regla de Christian con el historial del producto en todas las tiendas. Una tienda nueva (p. ej. Sodimac) no tiene historial propio, pero el mismo producto sí puede tenerlo en otra tienda. Cada día cuenta el precio más bajo entre tiendas.
CREATE OR REPLACE FUNCTION sch_core.product_price_stats(p_product integer, p_days integer DEFAULT 60, p_day date DEFAULT NULL::date)
 RETURNS TABLE(usual_price numeric, min_price numeric, history_days integer)
 LANGUAGE sql
 STABLE
 SET search_path TO 'sch_core', 'pg_temp'
AS $function$
    WITH bounds AS (
        SELECT coalesce(p_day, (now() AT TIME ZONE 'America/Lima')::date) - p_days AS d_from,
               coalesce(p_day, (now() AT TIME ZONE 'America/Lima')::date) - 1      AS d_to
    ), daily AS (
        SELECT d::date AS day, min(pp.price) AS price
          FROM t_offers o
          JOIN t_price_points pp ON pp.offer_id = o.id AND pp.price > 0
          CROSS JOIN bounds b
          CROSS JOIN LATERAL generate_series(greatest(pp.valid_from, b.d_from), least(pp.last_seen_on, b.d_to), interval '1 day') d
         WHERE o.product_id = p_product
           AND pp.valid_from <= b.d_to AND pp.last_seen_on >= b.d_from
         GROUP BY 1
    ), by_price AS (
        SELECT price, count(*) AS days FROM daily GROUP BY price
    )
    SELECT (SELECT price FROM by_price ORDER BY days DESC, price ASC LIMIT 1),
           (SELECT min(price) FROM by_price),
           coalesce((SELECT sum(days) FROM by_price), 0)::int;
$function$;
--rollback DROP FUNCTION sch_core.product_price_stats(integer, integer, date);
