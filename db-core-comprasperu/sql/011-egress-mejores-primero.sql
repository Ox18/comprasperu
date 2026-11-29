--liquibase formatted sql

--changeset comprasperu:011-offers-egress-checked
--comment: egress toma primero las mejores ofertas recientes (no por orden de llegada). Guarda el precio al que ya revisó y descartó una oferta, para no revisarla otra vez mientras ese precio no cambie.
ALTER TABLE sch_core.t_offers ADD COLUMN egress_checked_price numeric(12,2);
CREATE INDEX ix_t_offers_egress_candidatas ON sch_core.t_offers (last_seen)
    WHERE in_stock AND price > 0 AND list_price > price;
--rollback DROP INDEX sch_core.ix_t_offers_egress_candidatas; ALTER TABLE sch_core.t_offers DROP COLUMN egress_checked_price;
