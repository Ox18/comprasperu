import type { Gate, Sql } from "../../../../shared/db/client";
import type { Facets, ProductCard } from "../../../../shared/types";
import type { ProductFilters } from "../../schemas/products.schema";
import type { IntervalRow, OfferRow, ProductsRepository } from "../products.repository";

/** Texto comparable sin tildes ni mayúsculas (como se busca en la web). */
const PLAIN = (col: string) => `translate(lower(${col}), 'áéíóúüñ', 'aeiouun')`;
/** Igual que sch_core.refresh_product_summary: una oferta sin verse en 3 días ya no es precio actual. */
const FRESH = "last_seen >= now() - interval '3 days'";
const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

const ORDER: Record<ProductFilters["sort"], string> = {
  oferta: "p.best_discount_pct desc nulls last",
  precio_asc: "p.best_price asc",
  precio_desc: "p.best_price desc",
  nuevos: "p.created_at desc",
  relevancia: "p.offers_count desc", // primero lo que está en más tiendas
};

/** Datos de la mejor oferta (link y tarjeta) para la tarjeta del listado. */
const CARD_SELECT = `
  p.id, p.title, coalesce(p.brand, '') as brand, coalesce(p.image_url, '') as image_url, p.category_slug,
  p.best_price::float8 as best_price, p.best_store_slug, p.best_discount_pct, p.change_pct, p.offers_count,
  coalesce(b.url, '') as best_url, b.card_price::float8 as best_card_price, b.card_name as best_card_name`;
const BEST_JOIN = `
  left join lateral (select o.url, o.card_price, o.card_name from sch_core.t_offers o
                      where o.product_id = p.id and o.store_slug = p.best_store_slug and o.${FRESH}
                      order by o.in_stock desc, o.price limit 1) b on true`;

export class ProductsRepositoryImpl implements ProductsRepository {
  constructor(private readonly sql: Sql, private readonly gate: Gate) {}

  private q<T>(text: string, args: unknown[] = []): Promise<T[]> {
    return this.gate(() => this.sql.unsafe(text, args as never[]) as unknown as Promise<T[]>);
  }

  /** where de la búsqueda (texto): base de los contadores. */
  private baseWhere(f: ProductFilters, args: unknown[]): string[] {
    const w = ["p.best_price is not null"];
    for (const word of f.q.split(/\s+/).filter(Boolean).slice(0, 8)) {
      args.push(`%${plain(word)}%`);
      w.push(`${PLAIN("p.title")} like $${args.length}`);
    }
    return w;
  }

  private where(f: ProductFilters, args: unknown[]): string[] {
    const w = this.baseWhere(f, args);
    const push = (v: unknown) => { args.push(v); return `$${args.length}`; };
    // Listas como texto «a,b,c» (postgres.js no pasa arreglos en consultas armadas a mano).
    const list = (v: (string | number)[]) => `string_to_array(${push(v.join(","))}, ',')`;
    if (f.stores.length) w.push(`exists (select 1 from sch_core.t_offers so where so.product_id = p.id and so.${FRESH} and so.store_slug = any(${list(f.stores)}))`);
    if (f.brands.length) w.push(`upper(p.brand) = any(${list(f.brands.map((b) => b.toUpperCase().replace(/,/g, " ")))})`);
    if (f.categories.length) w.push(`p.category_slug = any(${list(f.categories)})`);
    if (f.top) w.push("p.best_discount_pct >= 40");
    if (f.errores) {
      // Posible error de precio (sin importar si cuesta S/ 1 o S/ 1000):
      //  · descuento de 70-95 % sobre un «antes» de al menos S/ 10 (más de 95 % es dato roto de la tienda), o
      //  · cuesta la mitad o menos que en otra tienda con stock (y esa otra pide al menos S/ 10).
      w.push(`(
        (p.best_discount_pct between 70 and 95 and p.best_price / (1 - p.best_discount_pct / 100.0) >= 10)
        or exists (select 1 from sch_core.t_offers eo where eo.product_id = p.id and eo.store_slug <> p.best_store_slug
                   and eo.in_stock and eo.${FRESH} and eo.price >= greatest(p.best_price * 2, 10)))`);
      // Regla de Christian: si en los últimos 60 días estuvo más barato, ahora subió; no es error de precio
      // (p. ej. el dormitorio de Promart: S/ 1,749 → S/ 1,999 con un «antes» inflado de S/ 6,799).
      w.push(`not exists (select 1 from sch_core.t_price_points hp join sch_core.t_offers ho on ho.id = hp.offer_id
                           where ho.product_id = p.id and hp.price > 0 and hp.price < p.best_price
                             and hp.last_seen_on >= (now() at time zone 'America/Lima')::date - 60)`);
    }
    if (f.ids.length) w.push(`p.id = any(${list(f.ids)}::int[])`);
    // Bajó ≥ 10 % y el precio nuevo empezó hoy (change_pct solo se recalcula al capturar; sin esto saldrían bajas de días atrás).
    if (f.bajaron) w.push(`p.change_pct <= -10 and exists (
      select 1 from sch_core.t_price_points bp join sch_core.t_offers bo on bo.id = bp.offer_id
       where bo.product_id = p.id and bo.store_slug = p.best_store_slug and bo.${FRESH} and bp.price = p.best_price
         and bp.valid_from = (now() at time zone 'America/Lima')::date)`);
    if (f.discount) w.push("p.best_discount_pct > 0");
    if (f.card) w.push(`exists (select 1 from sch_core.t_offers co where co.product_id = p.id and co.${FRESH} and co.card_price is not null)`);
    if (f.multi) w.push("p.offers_count >= 2");
    if (f.min_price !== null) w.push(`p.best_price >= ${push(f.min_price)}`);
    if (f.max_price !== null) w.push(`p.best_price <= ${push(f.max_price)}`);
    return w;
  }

  async list(f: ProductFilters): Promise<{ items: ProductCard[]; total: number }> {
    const args: unknown[] = [];
    const where = this.where(f, args).join(" and ");
    const n = args.length;
    const [items, [{ total }]] = await Promise.all([
      this.q<ProductCard>(`
        select ${CARD_SELECT} from sch_core.t_products p ${BEST_JOIN}
         where ${where}
         order by ${ORDER[f.sort]}, p.best_discount_pct desc nulls last, p.id
         limit $${n + 1} offset $${n + 2}`, [...args, f.size, (f.page - 1) * f.size]),
      this.q<{ total: number }>(`select count(*)::int as total from sch_core.t_products p where ${where}`, args),
    ]);
    return { items, total };
  }

  /** Contadores por tienda, marca y categoría de la búsqueda (sin los demás filtros, para que las opciones no desaparezcan). */
  async facets(f: ProductFilters): Promise<Facets> {
    const args: unknown[] = [];
    const where = this.baseWhere(f, args).join(" and ");
    const a = args;
    const [stores, brands, cats, [range]] = await Promise.all([
      this.q<{ k: string; n: number }>(`
        select o.store_slug as k, count(distinct o.product_id)::int as n from sch_core.t_offers o
         where o.${FRESH} and o.in_stock and o.product_id in (select p.id from sch_core.t_products p where ${where}) group by 1`, a),
      this.q<{ k: string; n: number }>(`
        select upper(p.brand) as k, count(*)::int as n from sch_core.t_products p where ${where} and coalesce(p.brand, '') <> ''
         group by 1 order by 2 desc limit 15`, a),
      this.q<{ k: string; n: number }>(`
        select p.category_slug as k, count(*)::int as n from sch_core.t_products p where ${where} and p.category_slug is not null group by 1`, a),
      this.q<{ lo: number | null; hi: number | null }>(`
        select min(p.best_price)::float8 as lo, max(p.best_price)::float8 as hi from sch_core.t_products p where ${where}`, a),
    ]);
    return {
      stores: Object.fromEntries(stores.map((r) => [r.k, r.n])),
      brands: brands.map((r) => ({ name: r.k, count: r.n })),
      categories: Object.fromEntries(cats.map((r) => [r.k, r.n])),
      price_min: range.lo, price_max: range.hi,
    };
  }

  async card(id: number): Promise<ProductCard | null> {
    const rows = await this.q<ProductCard>(`select ${CARD_SELECT} from sch_core.t_products p ${BEST_JOIN} where p.id = $1`, [id]);
    return rows[0] ?? null;
  }

  offers(productId: number): Promise<OfferRow[]> {
    return this.gate(() => this.sql<OfferRow[]>`
      select id, store_slug, title, url, price::float8 as price, list_price::float8 as list_price,
             card_price::float8 as card_price, card_name, in_stock
        from sch_core.t_offers where product_id = ${productId} and last_seen >= now() - interval '3 days'`);
  }

  intervals(productId: number, since: string): Promise<IntervalRow[]> {
    return this.gate(() => this.sql<IntervalRow[]>`
      select pp.offer_id, pp.valid_from::text as valid_from, pp.last_seen_on::text as last_seen_on,
             pp.price::float8 as price, pp.card_price::float8 as card_price
        from sch_core.t_price_points pp join sch_core.t_offers o on o.id = pp.offer_id
       where o.product_id = ${productId} and pp.price > 0 and pp.last_seen_on >= ${since}::date
       order by pp.valid_from`);
  }

  async today(): Promise<string> {
    const [r] = await this.gate(() => this.sql<{ d: string }[]>`select ((now() at time zone 'America/Lima')::date)::text as d`);
    return r.d;
  }
}
