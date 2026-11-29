import type { Sql } from "../../../../shared/db/client";
import type { NotificationLogEntry, NotificationLogRepository } from "../notification-log.repository";

export class NotificationLogRepositoryImpl implements NotificationLogRepository {
  constructor(private readonly sql: Sql) {}

  async insert(e: NotificationLogEntry): Promise<void> {
    await this.sql`insert into sch_core.t_notification_log
                     (offer_id, price, list_price, pct, topic, mode, ok, error, telegram_messages,
                      usual_price, min_price, history_days, real_pct, reason, message)
                   values (${e.offerId}, ${e.price}, ${e.listPrice}, ${e.pct}, ${e.topics.join(" | ")}, ${e.mode},
                           ${e.ok}, ${e.error}, ${this.sql.json(e.messages as never)},
                           ${e.usualPrice}, ${e.minPrice}, ${e.historyDays}, ${e.realPct}, ${e.reason}, ${e.message})`;
  }
}
