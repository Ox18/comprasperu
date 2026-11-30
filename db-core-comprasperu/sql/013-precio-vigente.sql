--liquibase formatted sql

--changeset comprasperu:013-refresh-product-summary-vigente splitStatements:false
--comment: El mejor precio de un producto solo cuenta ofertas vistas en los últimos 3 días (antes contaba cualquiera, aunque la tienda ya no la mostrara: la web salía con datos viejos). Un «antes» más de 20 veces el precio (descuento > 95 %) no cuenta como descuento.
CREATE OR REPLACE FUNCTION sch_core.refresh_product_summary(p_product integer, p_day date DEFAULT NULL::date)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'sch_core', 'pg_temp'
AS $function$
DECLARE
    v_today date := coalesce(p_day, (now() AT TIME ZONE 'America/Lima')::date);
    v_best  record;
    v_prev  numeric;
BEGIN
    SELECT o.price, o.list_price, o.store_slug, o.image_url INTO v_best
      FROM t_offers o WHERE o.product_id = p_product AND o.in_stock AND o.price > 0
                        AND o.last_seen >= now() - interval '3 days'
     ORDER BY o.price LIMIT 1;

    IF NOT FOUND THEN
        UPDATE t_products SET offers_count = 0, best_price = NULL, best_store_slug = NULL,
                            best_discount_pct = NULL, change_pct = NULL, updated_at = now()
         WHERE id = p_product;
        RETURN;
    END IF;

    SELECT min(last_price) INTO v_prev FROM (
        SELECT DISTINCT ON (pp.offer_id) pp.price AS last_price
          FROM t_price_points pp JOIN t_offers o ON o.id = pp.offer_id
         WHERE o.product_id = p_product AND pp.valid_from < v_today
           AND o.last_seen >= now() - interval '3 days'
         ORDER BY pp.offer_id, pp.valid_from DESC) s
     WHERE last_price > 0;

    UPDATE t_products SET
        offers_count = (SELECT count(DISTINCT store_slug) FROM t_offers
                         WHERE product_id = p_product AND in_stock AND price > 0
                           AND last_seen >= now() - interval '3 days'),
        best_price = v_best.price,
        best_store_slug = v_best.store_slug,
        best_discount_pct = CASE WHEN v_best.list_price > v_best.price AND v_best.list_price <= v_best.price * 20
                                 THEN round((1 - v_best.price / v_best.list_price) * 100) END,
        change_pct = CASE WHEN v_prev > 0 THEN round((v_best.price / v_prev - 1) * 100) END,
        image_url = CASE WHEN image_url = '' THEN coalesce(v_best.image_url, '') ELSE image_url END,
        updated_at = now()
     WHERE id = p_product;
END;
$function$;
--rollback SELECT 1;

--changeset comprasperu:013-refresh-stale-products splitStatements:false
--comment: Recalcula los productos cuyo resumen usa una oferta que ya pasó los 3 días sin verse (nadie los vuelve a capturar, así que capture_offers no los toca).
CREATE OR REPLACE FUNCTION sch_core.refresh_stale_products(p_limit integer DEFAULT 20000)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO 'sch_core', 'pg_temp'
AS $function$
DECLARE
    v_n integer := 0;
    v_id integer;
BEGIN
    FOR v_id IN
        SELECT p.id FROM t_products p
         WHERE p.best_price IS NOT NULL
           AND NOT EXISTS (SELECT 1 FROM t_offers o
                            WHERE o.product_id = p.id AND o.store_slug = p.best_store_slug AND o.price = p.best_price
                              AND o.in_stock AND o.last_seen >= now() - interval '3 days')
         LIMIT p_limit
    LOOP
        PERFORM refresh_product_summary(v_id);
        v_n := v_n + 1;
    END LOOP;
    RETURN v_n;
END;
$function$;
--rollback DROP FUNCTION sch_core.refresh_stale_products(integer);

--changeset comprasperu:013-cron-refresh-stale splitStatements:false
--comment: Cada 30 minutos, en la misma base (pg_cron de Supabase). En la base de prueba del PR no hay pg_cron: se salta.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron') THEN
        CREATE EXTENSION IF NOT EXISTS pg_cron;
        PERFORM cron.schedule('comprasperu-refresh-stale', '*/30 * * * *', 'select sch_core.refresh_stale_products()');
    END IF;
END $$;
--rollback SELECT 1;
