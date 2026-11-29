import type { Sql } from "../../../../shared/db/client";
import type { CaptureSummary, StoreItem } from "../../../../shared/types";
import type { OffersRepository, StaleOffer } from "../offers.repository";

export class OffersRepositoryImpl implements OffersRepository {
  constructor(private readonly sql: Sql) {}

  async capture(store: string, items: StoreItem[]): Promise<CaptureSummary> {
    const [{ res }] = await this.sql`select sch_core.capture_offers(${store}, ${this.sql.json(items as never)}) as res`;
    return res as CaptureSummary;
  }

  async countWithoutPriceToday(): Promise<number> {
    const [{ n }] = await this.sql`
      select count(*)::int as n from sch_core.t_offers o
       where o.in_stock and not exists (select 1 from sch_core.t_price_points pp
                          where pp.offer_id = o.id
                            and pp.last_seen_on = (now() at time zone 'America/Lima')::date)`;
    return n as number;
  }

  staleOffers(limit: number, skipStores: string[], urlStores: string[]): Promise<StaleOffer[]> {
    // Prioridad: 0 avisada en Telegram en los últimos 7 días (para saber si subió o se acabó y editar el aviso),
    // 1 con descuento de tienda ≥ 30 %, 2 vista en los últimos 7 días, 3 el resto. Dentro de cada una, la más atrasada.
    return this.sql<StaleOffer[]>`
      select o.id, o.store_slug, o.external_id, o.url,
             case when o.notified_at > now() - interval '7 days' then 0
                  when o.list_price > 0 and o.price <= o.list_price * 0.7 then 1
                  when o.last_seen > now() - interval '7 days' then 2
                  else 3 end as priority
        from sch_core.t_offers o
        left join lateral (select max(last_seen_on) as seen from sch_core.t_price_points where offer_id = o.id) pp on true
       where o.in_stock
         and (pp.seen is null or pp.seen < (now() at time zone 'America/Lima')::date)
         and o.store_slug <> all(string_to_array(${skipStores.join(",")}, ','))
         and (o.external_id not like 'url:%' or o.store_slug = any(string_to_array(${urlStores.join(",")}, ',')))
       order by priority, pp.seen nulls first, o.id
       limit ${limit}`;
  }

  async markUnavailable(offerId: number): Promise<void> {
    await this.sql`update sch_core.t_offers set in_stock = false where id = ${offerId}`;
  }

  async purgeLogs(days: number): Promise<number> {
    const [{ n }] = await this.sql`select sch_core.purge_job_logs(${days}) as n`;
    return n as number;
  }
}
