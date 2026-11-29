import type { Sql } from "../../../../shared/db/client";
import type { CaptureSummary, StoreItem } from "../../../../shared/types";
import type { OffersRepository } from "../offers.repository";

export class OffersRepositoryImpl implements OffersRepository {
  constructor(private readonly sql: Sql) {}

  async capture(store: string, items: StoreItem[]): Promise<CaptureSummary> {
    const [{ res }] = await this.sql`select sch_core.capture_offers(${store}, ${this.sql.json(items as never)}) as res`;
    return res as CaptureSummary;
  }

  async countNotSeenSince(hours: number): Promise<number> {
    const [{ n }] = await this.sql`select count(*)::int as n from sch_core.t_offers
                                   where last_seen < now() - make_interval(hours => ${hours})`;
    return n as number;
  }
}
