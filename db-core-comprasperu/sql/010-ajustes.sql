--liquibase formatted sql

--changeset comprasperu:010-t-settings
--comment: Ajustes que cambian sin desplegar (los lee la API Offers cada minuto). Vacío = usa la variable del servicio.
CREATE TABLE sch_core.t_settings (
    key        text PRIMARY KEY,
    value      text,
    note       text NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO sch_core.t_settings (key, value, note) VALUES
    ('stores_mac_url', NULL, 'Dirección pública (túnel) de la API de tiendas en la Mac, sin / al final. Vacío = STORES_MAC_URL.'),
    ('mac_stores', NULL, 'Tiendas que van a la Mac, separadas por coma. Vacío = MAC_STORES.');
--rollback DROP TABLE sch_core.t_settings;
