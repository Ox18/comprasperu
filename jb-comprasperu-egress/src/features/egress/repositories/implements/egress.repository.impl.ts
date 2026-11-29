import type { Sql } from "../../../../shared/db/client";
import type { Candidate, ExpiredNotice } from "../../../../shared/types";
import type { EgressRepository } from "../egress.repository";

/** El cursor nunca pasa por JavaScript: el driver redondea a milisegundos y Postgres guarda microsegundos,
 *  así que se repetirían filas. La base lo lee y lo avanza sola. */
export class EgressRepositoryImpl implements EgressRepository {
  constructor(private readonly sql: Sql) {}

  async candidates(): Promise<Candidate[]> {
    await this.sql`insert into sch_core.t_job_state (job, cursor_at) values ('egress', now()) on conflict (job) do nothing`;
    return this.sql<Candidate[]>`
      select o.id, o.price, o.list_price, o.title, o.url, o.image_url, o.store_slug, o.card_prices,
             coalesce(st.name, o.store_slug) as store_name, coalesce(p.brand, '') as brand,
             p.category_slug as category, c.family,
             round((1 - o.price / o.list_price) * 100)::int as pct,
             s.usual_price, s.min_price, s.history_days
        from sch_core.t_offers o
        join sch_core.t_products p on p.id = o.product_id
        left join sch_core.t_categories c on c.slug = p.category_slug
        left join sch_core.t_stores st on st.slug = o.store_slug
        cross join lateral sch_core.offer_price_stats(o.id, 60) s
       where o.last_seen > (select cursor_at from sch_core.t_job_state where job = 'egress')
         and o.in_stock and o.price > 0 and o.list_price > o.price
       order by o.last_seen
       fetch first 300 rows with ties`;
  }

  async advanceCursor(offerIds: number[]): Promise<void> {
    if (offerIds.length === 0) return;
    await this.sql`update sch_core.t_job_state
                      set cursor_at = (select max(last_seen) from sch_core.t_offers
                                        where id = any(string_to_array(${offerIds.join(",")}, ',')::int[]))
                    where job = 'egress'`;
  }

  expiredNotices(limit: number): Promise<ExpiredNotice[]> {
    return this.sql<ExpiredNotice[]>`
      select l.id as log_id, o.title, o.price, o.in_stock, l.telegram_messages as messages, l.message
        from sch_core.t_notification_log l
        join sch_core.t_offers o on o.id = l.offer_id
       where l.expired_at is null and l.mode = 'telegram' and l.ok
         and jsonb_array_length(coalesce(l.telegram_messages, '[]'::jsonb)) > 0
         and l.created_at > now() - interval '7 days'
         and (not o.in_stock or o.price > l.price * 1.05)
       order by l.created_at
       limit ${limit}`;
  }

  async markExpired(logId: number): Promise<void> {
    await this.sql`update sch_core.t_notification_log set expired_at = now() where id = ${logId}`;
  }
}
