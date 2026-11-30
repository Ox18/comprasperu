import type { Sql } from "../../../../shared/db/client";
import type { SummaryRow } from "../../../../shared/types";
import type { SummaryRepository } from "../summary.repository";

export class SummaryRepositoryImpl implements SummaryRepository {
  constructor(private readonly sql: Sql) {}

  async since(): Promise<Date> {
    const [row] = await this.sql`select coalesce((select cursor_at from sch_core.t_job_state where job = 'summary'),
                                                 now() - interval '6 hours') as since`;
    return new Date(row.since as string);
  }

  rows(since: Date, mode: "dry-run" | "telegram"): Promise<SummaryRow[]> {
    return this.sql<SummaryRow[]>`
      select o.id as offer_id, o.product_id, o.title, o.url, o.image_url, coalesce(st.name, o.store_slug) as store_name,
             l.price, l.list_price, l.pct, l.real_pct, o.card_price, o.card_name
        from sch_core.t_notification_log l
        join sch_core.t_offers o on o.id = l.offer_id
        left join sch_core.t_stores st on st.slug = o.store_slug
       where l.created_at > ${since} and l.ok and l.mode = ${mode} and coalesce(l.reason, '') <> 'importado'
         and (o.summarized_at is null or l.price <= o.summarized_price * 0.95)`;
  }

  async markSummarized(rows: SummaryRow[], at: Date): Promise<void> {
    if (!rows.length) return;
    const data = rows.map((r) => [r.offer_id, Number(r.price)]);
    await this.sql`update sch_core.t_offers o set summarized_at = ${at}, summarized_price = v.price::numeric
                     from (values ${this.sql(data)}) as v(id, price)
                    where o.id = v.id::int`;
  }

  async saveCut(at: Date): Promise<void> {
    await this.sql`insert into sch_core.t_job_state (job, cursor_at) values ('summary', ${at})
                   on conflict (job) do update set cursor_at = excluded.cursor_at`;
  }
}
