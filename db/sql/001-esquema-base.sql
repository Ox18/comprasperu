--liquibase formatted sql

--changeset compras:001-esquema-base splitStatements:true
--comment: Esquema que ya existía al 2026-11-27 (local y Supabase). En esas bases se marca como aplicado con changelog-sync, no se ejecuta.







CREATE TABLE public.alerts (
    id integer NOT NULL,
    product_id integer NOT NULL,
    target_price numeric(12,2) NOT NULL,
    channel character varying(20) NOT NULL,
    contact character varying(200) NOT NULL,
    active boolean NOT NULL,
    created_at timestamp with time zone NOT NULL,
    triggered_at timestamp with time zone
);



CREATE SEQUENCE public.alerts_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;



ALTER SEQUENCE public.alerts_id_seq OWNED BY public.alerts.id;



CREATE TABLE public.categories (
    slug character varying(60) NOT NULL,
    name character varying(80) NOT NULL,
    family character varying(60) NOT NULL
);



CREATE TABLE public.comparison_matches (
    id integer NOT NULL,
    product_id integer NOT NULL,
    store_slug character varying(40) NOT NULL,
    offer_id integer NOT NULL,
    score double precision NOT NULL,
    matched_title text NOT NULL,
    checked_at timestamp with time zone NOT NULL
);



CREATE SEQUENCE public.comparison_matches_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;



ALTER SEQUENCE public.comparison_matches_id_seq OWNED BY public.comparison_matches.id;



CREATE TABLE public.comparisons (
    product_id integer NOT NULL,
    query character varying(200) NOT NULL,
    status character varying(20) NOT NULL,
    checked_at timestamp with time zone,
    report jsonb NOT NULL
);



CREATE TABLE public.external_import_progress (
    source character varying(30) NOT NULL,
    external_id character varying(200) NOT NULL,
    status character varying(20) NOT NULL,
    product_id integer,
    points_read integer NOT NULL,
    points_saved integer NOT NULL,
    rows_invalid integer NOT NULL,
    message text NOT NULL,
    updated_at timestamp with time zone NOT NULL
);



CREATE TABLE public.external_links (
    id integer NOT NULL,
    source character varying(30) NOT NULL,
    external_id character varying(200) NOT NULL,
    product_id integer NOT NULL,
    external_url text NOT NULL,
    external_title text NOT NULL,
    method character varying(20) NOT NULL,
    score double precision NOT NULL,
    created_at timestamp with time zone NOT NULL
);



CREATE SEQUENCE public.external_links_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;



ALTER SEQUENCE public.external_links_id_seq OWNED BY public.external_links.id;



CREATE TABLE public.external_price_points (
    id integer NOT NULL,
    source character varying(30) NOT NULL,
    product_id integer NOT NULL,
    store character varying(60) NOT NULL,
    day date NOT NULL,
    price numeric(12,2) NOT NULL,
    card_price numeric(12,2),
    list_price numeric(12,2),
    imported_at timestamp with time zone NOT NULL,
    card_prices jsonb
);



CREATE SEQUENCE public.external_price_points_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;



ALTER SEQUENCE public.external_price_points_id_seq OWNED BY public.external_price_points.id;



CREATE TABLE public.offers (
    id integer NOT NULL,
    product_id integer NOT NULL,
    store_slug character varying(40) NOT NULL,
    external_id character varying(200) NOT NULL,
    title character varying(300) NOT NULL,
    url text NOT NULL,
    image_url text NOT NULL,
    price numeric(12,2),
    list_price numeric(12,2),
    card_price numeric(12,2),
    card_name character varying(40),
    in_stock boolean NOT NULL,
    first_seen timestamp with time zone NOT NULL,
    last_seen timestamp with time zone NOT NULL,
    card_prices jsonb
);



CREATE SEQUENCE public.offers_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;



ALTER SEQUENCE public.offers_id_seq OWNED BY public.offers.id;



CREATE TABLE public.price_points (
    id integer NOT NULL,
    offer_id integer NOT NULL,
    day date NOT NULL,
    price numeric(12,2),
    list_price numeric(12,2),
    card_price numeric(12,2),
    card_prices jsonb
);



CREATE SEQUENCE public.price_points_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;



ALTER SEQUENCE public.price_points_id_seq OWNED BY public.price_points.id;



CREATE TABLE public.products (
    id integer NOT NULL,
    key character varying(200) NOT NULL,
    title character varying(300) NOT NULL,
    brand character varying(80) NOT NULL,
    category_slug character varying(60),
    image_url text NOT NULL,
    best_price numeric(12,2),
    best_store_slug character varying(40),
    best_discount_pct integer,
    change_pct integer,
    offers_count integer NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);



CREATE SEQUENCE public.products_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;



ALTER SEQUENCE public.products_id_seq OWNED BY public.products.id;



CREATE TABLE public.stores (
    slug character varying(40) NOT NULL,
    name character varying(80) NOT NULL,
    host character varying(120) NOT NULL,
    store_type character varying(40) NOT NULL,
    card_name character varying(40),
    active boolean NOT NULL
);



ALTER TABLE ONLY public.alerts ALTER COLUMN id SET DEFAULT nextval('public.alerts_id_seq'::regclass);



ALTER TABLE ONLY public.comparison_matches ALTER COLUMN id SET DEFAULT nextval('public.comparison_matches_id_seq'::regclass);



ALTER TABLE ONLY public.external_links ALTER COLUMN id SET DEFAULT nextval('public.external_links_id_seq'::regclass);



ALTER TABLE ONLY public.external_price_points ALTER COLUMN id SET DEFAULT nextval('public.external_price_points_id_seq'::regclass);



ALTER TABLE ONLY public.offers ALTER COLUMN id SET DEFAULT nextval('public.offers_id_seq'::regclass);



ALTER TABLE ONLY public.price_points ALTER COLUMN id SET DEFAULT nextval('public.price_points_id_seq'::regclass);



ALTER TABLE ONLY public.products ALTER COLUMN id SET DEFAULT nextval('public.products_id_seq'::regclass);



ALTER TABLE ONLY public.alerts
    ADD CONSTRAINT alerts_pkey PRIMARY KEY (id);



ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (slug);



ALTER TABLE ONLY public.comparison_matches
    ADD CONSTRAINT comparison_matches_pkey PRIMARY KEY (id);



ALTER TABLE ONLY public.comparisons
    ADD CONSTRAINT comparisons_pkey PRIMARY KEY (product_id);



ALTER TABLE ONLY public.external_import_progress
    ADD CONSTRAINT external_import_progress_pkey PRIMARY KEY (source, external_id);



ALTER TABLE ONLY public.external_links
    ADD CONSTRAINT external_links_pkey PRIMARY KEY (id);



ALTER TABLE ONLY public.external_price_points
    ADD CONSTRAINT external_price_points_pkey PRIMARY KEY (id);



ALTER TABLE ONLY public.offers
    ADD CONSTRAINT offers_pkey PRIMARY KEY (id);



ALTER TABLE ONLY public.price_points
    ADD CONSTRAINT price_points_pkey PRIMARY KEY (id);



ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_key_key UNIQUE (key);



ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_pkey PRIMARY KEY (id);



ALTER TABLE ONLY public.stores
    ADD CONSTRAINT stores_pkey PRIMARY KEY (slug);



ALTER TABLE ONLY public.external_links
    ADD CONSTRAINT uq_external_link UNIQUE (source, external_id);



ALTER TABLE ONLY public.external_price_points
    ADD CONSTRAINT uq_external_point UNIQUE (source, product_id, store, day);



ALTER TABLE ONLY public.comparison_matches
    ADD CONSTRAINT uq_match_product_store UNIQUE (product_id, store_slug);



ALTER TABLE ONLY public.offers
    ADD CONSTRAINT uq_offer_store_external UNIQUE (store_slug, external_id);



ALTER TABLE ONLY public.price_points
    ADD CONSTRAINT uq_price_point_day UNIQUE (offer_id, day);



CREATE INDEX ix_external_links_product ON public.external_links USING btree (product_id);



CREATE INDEX ix_external_points_product ON public.external_price_points USING btree (product_id, day);



CREATE INDEX ix_offers_product ON public.offers USING btree (product_id);



CREATE INDEX ix_products_category ON public.products USING btree (category_slug);



CREATE INDEX ix_products_change ON public.products USING btree (change_pct);



CREATE INDEX ix_products_discount ON public.products USING btree (best_discount_pct);



ALTER TABLE ONLY public.alerts
    ADD CONSTRAINT alerts_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;



ALTER TABLE ONLY public.comparison_matches
    ADD CONSTRAINT comparison_matches_offer_id_fkey FOREIGN KEY (offer_id) REFERENCES public.offers(id) ON DELETE CASCADE;



ALTER TABLE ONLY public.comparison_matches
    ADD CONSTRAINT comparison_matches_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;



ALTER TABLE ONLY public.comparison_matches
    ADD CONSTRAINT comparison_matches_store_slug_fkey FOREIGN KEY (store_slug) REFERENCES public.stores(slug);



ALTER TABLE ONLY public.comparisons
    ADD CONSTRAINT comparisons_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;



ALTER TABLE ONLY public.external_links
    ADD CONSTRAINT external_links_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;



ALTER TABLE ONLY public.external_price_points
    ADD CONSTRAINT external_price_points_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;



ALTER TABLE ONLY public.offers
    ADD CONSTRAINT offers_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;



ALTER TABLE ONLY public.offers
    ADD CONSTRAINT offers_store_slug_fkey FOREIGN KEY (store_slug) REFERENCES public.stores(slug);



ALTER TABLE ONLY public.price_points
    ADD CONSTRAINT price_points_offer_id_fkey FOREIGN KEY (offer_id) REFERENCES public.offers(id) ON DELETE CASCADE;



ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_best_store_slug_fkey FOREIGN KEY (best_store_slug) REFERENCES public.stores(slug);



ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_category_slug_fkey FOREIGN KEY (category_slug) REFERENCES public.categories(slug);




