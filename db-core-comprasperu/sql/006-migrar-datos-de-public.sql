--liquibase formatted sql

--changeset comprasperu:006-migrar-datos-de-public splitStatements:true
--preconditions onFail:MARK_RAN
--precondition-sql-check expectedResult:1 SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'products'
--precondition-sql-check expectedResult:0 SELECT count(*) FROM sch_core.t_products
--comment: Copia una sola vez los datos del comparador (public) a sch_core, con los mismos id. En una base sin public
--  (nueva o la prueba del pipeline) o con sch_core ya cargado, se marca como hecho sin ejecutar.
--  El historial pasa a intervalos: precios iguales seguidos = una fila; cada intervalo dura hasta el día antes
--  del siguiente cambio (así funcionaba public: solo guardaba cuando cambiaba) y el último hasta la última vez
--  que se vio la oferta.
INSERT INTO sch_core.t_stores (slug, name, host, store_type, card_name, active)
SELECT slug, name, host, store_type, card_name, active FROM public.stores
ON CONFLICT (slug) DO NOTHING;
INSERT INTO sch_core.t_categories (slug, name, family)
SELECT slug, name, family FROM public.categories
ON CONFLICT (slug) DO NOTHING;
INSERT INTO sch_core.t_products (id, key, title, brand, category_slug, image_url, best_price, best_store_slug, best_discount_pct, change_pct, offers_count, created_at, updated_at)
SELECT id, key, title, brand, category_slug, image_url, best_price, best_store_slug, best_discount_pct, change_pct, offers_count, created_at, updated_at FROM public.products;
INSERT INTO sch_core.t_offers (id, product_id, store_slug, external_id, title, url, image_url, price, list_price, card_price, card_name, in_stock, first_seen, last_seen, card_prices)
SELECT id, product_id, store_slug, external_id, title, url, image_url, price, list_price, card_price, card_name, in_stock, first_seen, last_seen, card_prices FROM public.offers;

WITH s AS (
    SELECT pp.*,
           row_number() OVER w AS rn,
           lag(price) OVER w AS p_price, lag(list_price) OVER w AS p_list,
           lag(card_price) OVER w AS p_card, lag(card_prices) OVER w AS p_cards
      FROM public.price_points pp
    WINDOW w AS (PARTITION BY offer_id ORDER BY day)
), g AS (
    SELECT *, sum(CASE WHEN rn = 1 OR price IS DISTINCT FROM p_price OR list_price IS DISTINCT FROM p_list
                            OR card_price IS DISTINCT FROM p_card OR card_prices IS DISTINCT FROM p_cards
                       THEN 1 ELSE 0 END) OVER (PARTITION BY offer_id ORDER BY day) AS grp
      FROM s
), iv AS (
    SELECT min(id) AS id, offer_id, min(day) AS valid_from,
           (array_agg(price ORDER BY day))[1] AS price, (array_agg(list_price ORDER BY day))[1] AS list_price,
           (array_agg(card_price ORDER BY day))[1] AS card_price, (array_agg(card_prices ORDER BY day))[1] AS card_prices
      FROM g GROUP BY offer_id, grp
)
INSERT INTO sch_core.t_price_points (id, offer_id, valid_from, last_seen_on, price, list_price, card_price, card_prices)
SELECT iv.id, iv.offer_id, iv.valid_from,
       coalesce(lead(iv.valid_from) OVER (PARTITION BY iv.offer_id ORDER BY iv.valid_from) - 1,
                greatest(iv.valid_from, (o.last_seen AT TIME ZONE 'America/Lima')::date)),
       iv.price, iv.list_price, iv.card_price, iv.card_prices
  FROM iv JOIN public.offers o ON o.id = iv.offer_id;

INSERT INTO sch_core.t_alerts (id, product_id, target_price, channel, contact, active, created_at, triggered_at)
SELECT id, product_id, target_price, channel, contact, active, created_at, triggered_at FROM public.alerts;
INSERT INTO sch_core.t_comparisons (product_id, query, status, checked_at, report)
SELECT product_id, query, status, checked_at, report FROM public.comparisons;
INSERT INTO sch_core.t_comparison_matches (id, product_id, store_slug, offer_id, score, matched_title, checked_at)
SELECT id, product_id, store_slug, offer_id, score, matched_title, checked_at FROM public.comparison_matches;
INSERT INTO sch_core.t_external_links (id, source, external_id, product_id, external_url, external_title, method, score, created_at)
SELECT id, source, external_id, product_id, external_url, external_title, method, score, created_at FROM public.external_links;
INSERT INTO sch_core.t_external_price_points (id, source, product_id, store, day, price, card_price, list_price, imported_at, card_prices)
SELECT id, source, product_id, store, day, price, card_price, list_price, imported_at, card_prices FROM public.external_price_points;
INSERT INTO sch_core.t_external_import_progress (source, external_id, status, product_id, points_read, points_saved, rows_invalid, message, updated_at)
SELECT source, external_id, status, product_id, points_read, points_saved, rows_invalid, message, updated_at FROM public.external_import_progress;

-- Las secuencias siguen desde el último id copiado.
SELECT setval('sch_core.t_alerts_id_seq', greatest((SELECT max(id) FROM sch_core.t_alerts), 1));
SELECT setval('sch_core.t_comparison_matches_id_seq', greatest((SELECT max(id) FROM sch_core.t_comparison_matches), 1));
SELECT setval('sch_core.t_external_links_id_seq', greatest((SELECT max(id) FROM sch_core.t_external_links), 1));
SELECT setval('sch_core.t_external_price_points_id_seq', greatest((SELECT max(id) FROM sch_core.t_external_price_points), 1));
SELECT setval('sch_core.t_offers_id_seq', greatest((SELECT max(id) FROM sch_core.t_offers), 1));
SELECT setval('sch_core.t_price_points_id_seq', greatest((SELECT max(id) FROM sch_core.t_price_points), 1));
SELECT setval('sch_core.t_products_id_seq', greatest((SELECT max(id) FROM sch_core.t_products), 1));
--rollback TRUNCATE sch_core.t_external_import_progress, sch_core.t_external_price_points, sch_core.t_external_links, sch_core.t_comparison_matches, sch_core.t_comparisons, sch_core.t_alerts, sch_core.t_price_points, sch_core.t_offers, sch_core.t_products CASCADE;
