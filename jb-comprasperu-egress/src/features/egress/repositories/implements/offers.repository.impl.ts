import type { Sql } from "../../../../shared/db/client";
import type { OffersRepository } from "../offers.repository";

export class OffersRepositoryImpl implements OffersRepository {
  constructor(private readonly sql: Sql) {}

  async claimNotification(offerId: number): Promise<boolean> {
    const won = await this.sql`
      update sch_core.t_offers o set notified_at = now(), notified_price = o.price
       where o.id = ${offerId}
         and (o.notified_at is null
              or o.notified_at < now() - interval '30 days'
              or o.price <= o.notified_price * 0.95)
         and not exists (            -- el mismo producto ya avisado en otra tienda a igual o menor precio
              select 1 from sch_core.t_offers s
               where s.product_id = o.product_id and s.id <> o.id
                 and s.notified_at > now() - interval '30 days' and s.notified_price <= o.price)
      returning o.id`;
    return won.length > 0;
  }
}
