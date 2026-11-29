import type { Sql } from "../../../../shared/db/client";
import type { CaptureSummary, StoreItem } from "../../../../shared/types";
import type { OffersRepository } from "../offers.repository";

export class OffersRepositoryImpl implements OffersRepository {
  constructor(private readonly sql: Sql) {}

  async capture(store: string, items: StoreItem[]): Promise<CaptureSummary> {
    const [{ res }] = await this.sql`select sch_core.capture_offers(${store}, ${this.sql.json(items as never)}) as res`;
    return res as CaptureSummary;
  }

  async countWithoutPriceToday(): Promise<number> {
    const [{ n }] = await this.sql`
      select count(*)::int as n from sch_core.t_offers o
       where not exists (select 1 from sch_core.t_price_points pp
                          where pp.offer_id = o.id
                            and pp.last_seen_on = (now() at time zone 'America/Lima')::date)`;
    return n as number;
  }

  async purgeLogs(days: number): Promise<number> {
    const [{ n }] = await this.sql`select sch_core.purge_job_logs(${days}) as n`;
    return n as number;
  }
}
