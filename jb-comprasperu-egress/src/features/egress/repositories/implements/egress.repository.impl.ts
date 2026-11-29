import type { Sql } from "../../../../shared/db/client";
import type { Candidate } from "../../../../shared/types";
import type { EgressRepository } from "../egress.repository";

/** El cursor nunca pasa por JavaScript: el driver redondea a milisegundos y Postgres guarda microsegundos,
 *  así que se repetirían filas. La base lo lee y lo avanza sola. */
export class EgressRepositoryImpl implements EgressRepository {
  constructor(private readonly sql: Sql) {}

  async candidates(): Promise<Candidate[]> {
    await this.sql`insert into sch_core.t_job_state (job, cursor_at) values ('egress', '-infinity') on conflict (job) do nothing`;
    return this.sql<Candidate[]>`
      select o.id, o.price, o.list_price, o.title, o.store_slug,
             round((1 - o.price / o.list_price) * 100)::int as pct,
             s.usual_price, s.min_price, s.history_days
        from sch_core.t_offers o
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
}
