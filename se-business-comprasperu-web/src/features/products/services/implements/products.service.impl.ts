import type { HistoryPoint, OfferOut, ProductDetail, ProductPage } from "../../../../shared/types";
import { buyOrWait, discountPct, priceLevel } from "../../../../shared/utils/pricing";
import type { LiveSearchService } from "../../../search/services/live-search.service";
import type { IntervalRow, OfferRow, ProductsRepository } from "../../repositories/products.repository";
import type { ProductFilters } from "../../schemas/products.schema";
import type { ProductsService } from "../products.service";

/** Días de historial que se muestran en la ficha. */
const HISTORY_DAYS = 180;

const addDays = (d: string, n: number) => new Date(Date.parse(d) + n * 86_400_000).toISOString().slice(0, 10);
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

export class ProductsServiceImpl implements ProductsService {
  constructor(private readonly repo: ProductsRepository, private readonly live: LiveSearchService | null) {}

  async list(f: ProductFilters): Promise<ProductPage> {
    // Con texto: primero se pregunta en vivo a las tiendas (si no se buscó hace poco) y se guarda; luego se responde de la base.
    const stores = f.q && f.live && f.page === 1 && this.live ? await this.live.search(f.q) : null;
    const [{ items, total }, facets] = await Promise.all([this.repo.list(f), this.repo.facets(f)]);
    return { items, total, page: f.page, size: f.size, stores, facets };
  }

  async detail(id: number): Promise<ProductDetail | null> {
    const card = await this.repo.card(id);
    if (!card) return null;
    const [all, today] = await Promise.all([this.repo.offers(id), this.repo.today()]);
    // Una fila por tienda: su oferta más barata con stock (los colores se repiten).
    const byStore = new Map<string, OfferRow>();
    for (const o of [...all].sort((a, b) => Number(!a.in_stock) - Number(!b.in_stock) || (a.price ?? 1e12) - (b.price ?? 1e12))) {
      if (!byStore.has(o.store_slug)) byStore.set(o.store_slug, o);
    }
    const offers = [...byStore.values()];
    const intervals = await this.repo.intervals(id, addDays(today, -HISTORY_DAYS));
    const history = dailyHistory(intervals, addDays(today, -HISTORY_DAYS), today);
    const offersOut = offers.map((o) => this.offerOut(o, offers, intervals.filter((i) => i.offer_id === o.id), today));
    const others = offers.filter((o) => o.in_stock && o.price && o.store_slug !== card.best_store_slug).map((o) => o.price!);
    return {
      ...card, offers: offersOut, history,
      price_level: priceLevel(card.best_price, history.slice(0, -1).map((h) => h.best_price!).filter(Boolean)),
      verdict: buyOrWait(card, history, others, today),
    };
  }

  /** ¿El «antes» de esta tienda es real? (1) ninguna tienda lo cobra ni cerca → inflado; (2) lo seguimos ≥ 7 días y nunca
   *  costó eso → inflado; (3) alguna vez lo vimos a ese precio → real. */
  private offerOut(o: OfferRow, offers: OfferRow[], pts: IntervalRow[], today: string): OfferOut {
    const seen = pts.map((p) => p.price);
    const base: OfferOut = {
      store_slug: o.store_slug, title: o.title, url: o.url, price: o.price, list_price: o.list_price,
      card_price: o.card_price, card_name: o.card_name, in_stock: o.in_stock,
      discount_pct: discountPct(o.price, o.list_price), list_seen: null, list_reason: null,
      max_seen: seen.length ? Math.max(...seen) : null,
    };
    if (!o.list_price) return base;
    const highestReal = Math.max(0, ...offers.filter((x) => x.in_stock && x.price).map((x) => x.price!));
    if (seen.length && o.list_price <= Math.max(...seen) * 1.05) return { ...base, list_seen: true, list_reason: "historial" };
    if (highestReal && offers.length > 1 && o.list_price > highestReal * 1.25) return { ...base, list_seen: false, list_reason: "tiendas" };
    const tracked = pts.length ? daysBetween(pts[0].valid_from, today) + 1 : 0;
    if (tracked >= 7) return { ...base, list_seen: false, list_reason: "historial" };
    return base;
  }
}

/** Un valor por día: el mejor precio entre las tiendas que tenían precio confirmado ese día. Los días sin captura quedan
 *  fuera (no se inventan). Solo se devuelven los días en que el valor cambia, más el último. */
export function dailyHistory(rows: IntervalRow[], since: string, today: string): HistoryPoint[] {
  const out: HistoryPoint[] = [];
  if (!rows.length) return out;
  const start = rows.reduce((m, r) => (r.valid_from < m ? r.valid_from : m), today);
  let prevKey = "";
  for (let d = start < since ? since : start; d <= today; d = addDays(d, 1)) {
    const live = rows.filter((r) => r.valid_from <= d && r.last_seen_on >= d);
    if (!live.length) { prevKey = ""; continue; }
    const best = Math.min(...live.map((r) => r.price));
    const cards = live.map((r) => r.card_price).filter((c): c is number => c !== null);
    const point = { day: d, best_price: best, best_card_price: cards.length ? Math.min(...cards) : null };
    const key = `${point.best_price}|${point.best_card_price}`;
    if (key !== prevKey || d === today) out.push(point);
    prevKey = key;
  }
  return out;
}
