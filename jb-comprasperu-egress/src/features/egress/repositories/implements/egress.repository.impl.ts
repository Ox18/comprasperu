import type { Sql } from "../../../../shared/db/client";
import type { Candidate, ExpiredNotice } from "../../../../shared/types";
import { MIN_HISTORY_DAYS } from "../../../../shared/utils/real-discount";
import { MIN_NORMAL_LIST_PRICE } from "../../../../shared/utils/rules";
import type { EgressRepository } from "../egress.repository";

/** Las mejores ofertas recientes primero (mayor descuento de la tienda), no por orden de llegada. Lo ya avisado (salvo
 *  que haya bajado ≥ 5 %) y lo ya revisado a ese mismo precio se descarta en la base, antes de calcular el historial. */
export class EgressRepositoryImpl implements EgressRepository {
  constructor(private readonly sql: Sql) {}

  async candidates(minDiscountPct: number, limit: number, hours: number): Promise<Candidate[]> {
    const maxRatio = 1 - (minDiscountPct - 0.5) / 100; // como el bot: 29.5 % redondea a 30 %
    return this.sql<Candidate[]>`
      with best as (
        select o.id from sch_core.t_offers o
          join sch_core.t_products bp on bp.id = o.product_id
          left join sch_core.t_categories bc on bc.slug = bp.category_slug
         where o.last_seen > now() - make_interval(hours => ${hours})
           -- Reglas del bot que se pueden ver en la base (las demás, en shared/utils/rules.ts):
           and o.list_price >= ${MIN_NORMAL_LIST_PRICE}
           and coalesce(bc.family, '') not in ('comida', 'supermercado')
           and o.in_stock and o.price > 0 and o.list_price > o.price
           and o.price <= o.list_price * ${maxRatio}
           and (o.notified_at is null or o.price <= o.notified_price * 0.95)
           and o.egress_checked_price is distinct from o.price
         order by o.price / o.list_price, o.last_seen desc
         limit ${limit})
      select o.id, o.price, o.list_price, o.title, o.url, o.image_url, o.store_slug, o.card_prices,
             coalesce(st.name, o.store_slug) as store_name, coalesce(p.brand, '') as brand,
             p.category_slug as category, c.family,
             round((1 - o.price / o.list_price) * 100)::int as pct,
             s.usual_price, s.min_price, s.history_days
        from best b
        join sch_core.t_offers o on o.id = b.id
        join sch_core.t_products p on p.id = o.product_id
        left join sch_core.t_categories c on c.slug = p.category_slug
        left join sch_core.t_stores st on st.slug = o.store_slug
        -- Regla de Christian: historial de la oferta; si tiene menos de 7 días (p. ej. tienda nueva), el del producto
        -- en todas las tiendas.
        cross join lateral (
          select * from sch_core.offer_price_stats(o.id, 60) os where os.history_days >= ${MIN_HISTORY_DAYS}
          union all
          select * from sch_core.product_price_stats(o.product_id, 60)
          limit 1) s
       order by o.price / o.list_price, o.last_seen desc`;
  }

  async markChecked(offerIds: number[]): Promise<void> {
    if (offerIds.length === 0) return;
    await this.sql`update sch_core.t_offers set egress_checked_price = price
                    where id = any(string_to_array(${offerIds.join(",")}, ',')::int[])`;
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
