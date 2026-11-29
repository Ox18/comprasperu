--liquibase formatted sql

--changeset comprasperu:009-notification-log-expired
--comment: Cuándo se editó el aviso en Telegram porque la oferta se acabó (sin stock o subió de precio).
ALTER TABLE sch_core.t_notification_log ADD COLUMN expired_at timestamptz;
ALTER TABLE sch_core.t_notification_log ADD COLUMN message text;  -- texto enviado, para poder editarlo
CREATE INDEX ix_t_notification_log_vigentes ON sch_core.t_notification_log (created_at)
    WHERE expired_at IS NULL AND telegram_messages IS NOT NULL;
--rollback DROP INDEX sch_core.ix_t_notification_log_vigentes; ALTER TABLE sch_core.t_notification_log DROP COLUMN message; ALTER TABLE sch_core.t_notification_log DROP COLUMN expired_at;
