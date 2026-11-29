--liquibase formatted sql

--changeset comprasperu:004-capture-offers splitStatements:false runOnChange:true
--comment: Guarda lo que trae ingress/watch en una sola llamada: producto, oferta, historial por intervalos y resumen.
--  Es la misma regla que app/ingest.py (save + refresh_summary), pero dentro de la base: así los jobs de
--  Cloudflare solo mandan JSON y no repiten la lógica. Es idempotente: llamarla dos veces con lo mismo no
--  agrega filas de historial.
--  p_items: [{external_id, title, url, image_url, price, list_price, card_price, card_name, card_prices,
--             in_stock, key, brand, category}]
DROP FUNCTION IF EXISTS sch_core.capture_offers(text, jsonb);
CREATE OR REPLACE FUNCTION sch_core.capture_offers(p_store text, p_items jsonb, p_day date DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = sch_core, pg_temp
AS $$
DECLARE
    it          jsonb;
    -- p_day: solo para pruebas y cargas históricas; los jobs no lo mandan (= hoy en Lima).
    v_today     date := coalesce(p_day, (now() AT TIME ZONE 'America/Lima')::date);
    v_product   integer;
    v_offer     integer;
    v_price     numeric(12,2);
    v_list      numeric(12,2);
    v_card      numeric(12,2);
    v_cards     jsonb;
    v_last      record;
    v_products  integer[] := '{}';
    v_saved     integer := 0;
    v_points    integer := 0;
    v_skipped   integer := 0;
    v_extended  integer := 0;
BEGIN
    FOR it IN SELECT * FROM jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) LOOP
        v_price := nullif(it->>'price', '')::numeric;
        IF v_price IS NULL OR v_price <= 0 OR coalesce(it->>'key', '') = '' THEN
            v_skipped := v_skipped + 1;
            CONTINUE;
        END IF;
        v_list  := nullif(it->>'list_price', '')::numeric;
        v_card  := nullif(it->>'card_price', '')::numeric;
        v_cards := CASE WHEN jsonb_typeof(it->'card_prices') = 'object' THEN it->'card_prices' END;

        INSERT INTO t_products (key, title, brand, category_slug, image_url, offers_count, created_at, updated_at)
        VALUES (left(it->>'key', 200), left(it->>'title', 300), left(coalesce(it->>'brand', ''), 80),
                (SELECT slug FROM t_categories WHERE slug = it->>'category'),
                coalesce(it->>'image_url', ''), 0, now(), now())
        ON CONFLICT (key) DO UPDATE SET updated_at = now()
        RETURNING id INTO v_product;

        INSERT INTO t_offers (product_id, store_slug, external_id, title, url, image_url, price, list_price,
                            card_price, card_name, card_prices, in_stock, first_seen, last_seen)
        VALUES (v_product, p_store, left(it->>'external_id', 200), left(it->>'title', 300), it->>'url',
                coalesce(it->>'image_url', ''), v_price, v_list, v_card, left(it->>'card_name', 40), v_cards,
                coalesce((it->>'in_stock')::boolean, true), now(), now())
        ON CONFLICT ON CONSTRAINT uq_offer_store_external DO UPDATE SET
            product_id = EXCLUDED.product_id, title = EXCLUDED.title, url = EXCLUDED.url,
            image_url = EXCLUDED.image_url, price = EXCLUDED.price, list_price = EXCLUDED.list_price,
            card_price = EXCLUDED.card_price, card_name = EXCLUDED.card_name,
            card_prices = EXCLUDED.card_prices, in_stock = EXCLUDED.in_stock, last_seen = now()
        RETURNING id INTO v_offer;

        -- Historial por intervalos (ver 005): una fila por precio mientras no cambie.
        --   mismo precio que la fila abierta  → solo last_seen_on = hoy
        --   precio distinto (otro día)        → fila nueva desde hoy; la anterior queda con su último día visto
        --   precio distinto el mismo día      → queda el más bajo del día
        SELECT id, price, list_price, card_price, card_prices, valid_from, last_seen_on INTO v_last
          FROM t_price_points WHERE offer_id = v_offer ORDER BY valid_from DESC LIMIT 1 FOR UPDATE;
        IF NOT FOUND THEN
            INSERT INTO t_price_points (offer_id, valid_from, last_seen_on, price, list_price, card_price, card_prices)
            VALUES (v_offer, v_today, v_today, v_price, v_list, v_card, v_cards);
            v_points := v_points + 1;
        ELSIF v_last.price = v_price
              AND v_last.list_price IS NOT DISTINCT FROM v_list
              AND v_last.card_price IS NOT DISTINCT FROM v_card
              AND (v_cards IS NULL OR v_last.card_prices IS NOT DISTINCT FROM v_cards) THEN
            IF v_last.last_seen_on < v_today THEN
                UPDATE t_price_points SET last_seen_on = v_today WHERE id = v_last.id;
                v_extended := v_extended + 1;
            END IF;
        ELSIF v_last.valid_from = v_today THEN
            IF v_price < v_last.price THEN
                UPDATE t_price_points SET price = v_price, list_price = v_list, card_price = v_card,
                                          card_prices = v_cards, last_seen_on = v_today
                 WHERE id = v_last.id;
                v_points := v_points + 1;
            END IF;
        ELSIF v_last.valid_from < v_today THEN
            INSERT INTO t_price_points (offer_id, valid_from, last_seen_on, price, list_price, card_price, card_prices)
            VALUES (v_offer, v_today, v_today, v_price, v_list, v_card, v_cards);
            v_points := v_points + 1;
        END IF;

        v_saved := v_saved + 1;
        IF NOT v_product = ANY (v_products) THEN
            v_products := v_products || v_product;
        END IF;
    END LOOP;

    PERFORM sch_core.refresh_product_summary(p, v_today) FROM unnest(v_products) AS p;

    RETURN jsonb_build_object('received', jsonb_array_length(coalesce(p_items, '[]'::jsonb)),
                              'saved', v_saved, 'skipped', v_skipped, 'new_points', v_points, 'extended', v_extended,
                              'products', coalesce(array_length(v_products, 1), 0));
END;
$$;
--rollback DROP FUNCTION IF EXISTS sch_core.capture_offers(text, jsonb, date);

--changeset comprasperu:004-refresh-product-summary splitStatements:false runOnChange:true
--comment: Mejor precio, tienda, descuento, N tiendas y variación contra ayer (igual que refresh_summary en Python).
DROP FUNCTION IF EXISTS sch_core.refresh_product_summary(integer);
CREATE OR REPLACE FUNCTION sch_core.refresh_product_summary(p_product integer, p_day date DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SET search_path = sch_core, pg_temp
AS $$
DECLARE
    v_today date := coalesce(p_day, (now() AT TIME ZONE 'America/Lima')::date);
    v_best  record;
    v_prev  numeric;
BEGIN
    SELECT o.price, o.list_price, o.store_slug, o.image_url INTO v_best
      FROM t_offers o WHERE o.product_id = p_product AND o.in_stock AND o.price > 0
     ORDER BY o.price LIMIT 1;

    IF NOT FOUND THEN
        UPDATE t_products SET offers_count = 0, best_price = NULL, best_store_slug = NULL,
                            best_discount_pct = NULL, updated_at = now()
         WHERE id = p_product;
        RETURN;
    END IF;

    -- Mejor precio de ayer: último precio guardado hasta ayer de cada oferta.
    SELECT min(last_price) INTO v_prev FROM (
        SELECT DISTINCT ON (pp.offer_id) pp.price AS last_price
          FROM t_price_points pp JOIN t_offers o ON o.id = pp.offer_id
         WHERE o.product_id = p_product AND pp.valid_from < v_today
         ORDER BY pp.offer_id, pp.valid_from DESC) s
     WHERE last_price > 0;

    UPDATE t_products SET
        offers_count = (SELECT count(DISTINCT store_slug) FROM t_offers
                         WHERE product_id = p_product AND in_stock AND price > 0),
        best_price = v_best.price,
        best_store_slug = v_best.store_slug,
        best_discount_pct = CASE WHEN v_best.list_price > v_best.price
                                 THEN round((1 - v_best.price / v_best.list_price) * 100) END,
        change_pct = CASE WHEN v_prev > 0 THEN round((v_best.price / v_prev - 1) * 100) END,
        image_url = CASE WHEN image_url = '' THEN coalesce(v_best.image_url, '') ELSE image_url END,
        updated_at = now()
     WHERE id = p_product;
END;
$$;
--rollback DROP FUNCTION IF EXISTS sch_core.refresh_product_summary(integer, date);
