import type { Gate, Sql } from "../../../../shared/db/client";
import type { MissedOffer, MissedReason, MissedRepository } from "../missed.repository";

/** Ofertas de 70 % o más vistas en las últimas 24 h, con stock, que NO llegaron al grupo de Telegram, y por qué.
 *  Mismas reglas que jb-comprasperu-egress (se copian aquí: cada pieza es independiente). El orden del motivo
 *  va de lo más claro a lo menos: ya avisada antes → comida/súper → «antes» bajo → descartada al revisar → sin revisar. */
const BASE = `
  with c as (
    select o.id, o.product_id, o.title, o.url, o.image_url, o.store_slug, coalesce(st.name, o.store_slug) as store_name,
           o.price::float8 as price, o.list_price::float8 as list_price, o.notified_price::float8 as notified_price,
           round((1 - o.price / o.list_price) * 100)::int as pct,
           case
             when o.notified_at is not null and o.price > o.notified_price * 0.95 then 'ya_avisada'
             when coalesce(cat.family, '') in ('comida', 'supermercado') then 'super'
             when o.list_price < 30 then 'precio_bajo'
             when o.egress_checked_price = o.price then 'descartada'
             else 'sin_revisar'
           end as reason
      from sch_core.t_offers o
      join sch_core.t_products p on p.id = o.product_id
      left join sch_core.t_categories cat on cat.slug = p.category_slug
      left join sch_core.t_stores st on st.slug = o.store_slug
     where o.last_seen >= now() - interval '24 hours' and o.in_stock and o.price > 0 and o.list_price > 0
       and o.price <= o.list_price * 0.305
       -- avisada en las últimas 24 h a este precio (o más alto): sí llegó al grupo
       and not coalesce(o.notified_at >= now() - interval '24 hours' and o.price <= o.notified_price, false))`;

export class MissedRepositoryImpl implements MissedRepository {
  constructor(private readonly sql: Sql, private readonly gate: Gate) {}

  async list(reason: MissedReason | null, limit: number, offset: number) {
    const [items, counts] = await Promise.all([
      this.gate(() => this.sql.unsafe(`${BASE}
        select * from c where ($1::text is null or reason = $1) order by pct desc, price desc, id limit $2 offset $3`,
        [reason, limit, offset]) as unknown as Promise<MissedOffer[]>),
      this.gate(() => this.sql.unsafe(`${BASE} select reason, count(*)::int as n from c group by reason`) as unknown as Promise<{ reason: string; n: number }[]>),
    ]);
    return { items, counts: Object.fromEntries(counts.map((r) => [r.reason, r.n])) };
  }
}
