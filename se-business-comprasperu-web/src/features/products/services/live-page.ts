import type { Facets, LiveItem, ProductCard, ProductPage } from "../../../shared/types";
import { discountPct } from "../../../shared/utils/pricing";
import type { ProductFilters } from "../schemas/products.schema";

const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

interface Group { card: ProductCard; stores: Set<string>; hasCard: boolean }

/** Listado armado solo con lo que respondieron las tiendas, sin la base: mismos filtros, orden y contadores que el normal.
 *  No hay historial, así que «bajaron hoy» sale vacío. Los id son negativos: estos productos no tienen ficha. */
export function livePage(found: LiveItem[], f: ProductFilters): ProductPage {
  const words = plain(f.q).split(/\s+/).filter(Boolean).slice(0, 8);
  const groups = group(found.filter((i) => i.price > 0 && i.in_stock !== false && words.every((w) => plain(i.title).includes(w))));
  const items = groups.filter((g) => matches(g, f)).sort(order(f.sort)).map((g) => g.card);
  return {
    items: items.slice((f.page - 1) * f.size, f.page * f.size),
    total: items.length, page: f.page, size: f.size, stores: null, facets: facets(groups), source: "tiendas",
  };
}

/** Un producto por clave (la misma con la que la base los agrupa), con su tienda más barata. */
function group(items: LiveItem[]): Group[] {
  const byKey = new Map<string, LiveItem[]>();
  for (const i of items) {
    const key = i.key || `${i.store}|${i.external_id}`;
    byKey.set(key, [...(byKey.get(key) ?? []), i]);
  }
  return [...byKey.values()].map((same, n) => {
    const best = same.reduce((a, b) => (b.price < a.price ? b : a));
    const stores = new Set(same.map((i) => i.store));
    const pct = discountPct(best.price, best.list_price ?? null);
    return {
      stores, hasCard: same.some((i) => i.card_price),
      card: {
        id: -(n + 1), title: best.title, brand: best.brand ?? "", image_url: best.image_url || same.find((i) => i.image_url)?.image_url || "",
        category_slug: best.category || null, best_price: best.price, best_store_slug: best.store,
        best_discount_pct: pct !== null && pct <= 95 ? pct : null, // más de 95 % es un «antes» roto de la tienda
        change_pct: null, offers_count: stores.size, best_url: best.url,
        best_card_price: best.card_price ?? null, best_card_name: best.card_name ?? null,
      },
    };
  });
}

function matches({ card: c, stores, hasCard }: Group, f: ProductFilters): boolean {
  const price = c.best_price!, pct = c.best_discount_pct ?? 0;
  return !f.bajaron && !f.ids.length
    && (!f.stores.length || f.stores.some((s) => stores.has(s)))
    && (!f.brands.length || f.brands.some((b) => b.toUpperCase() === c.brand.toUpperCase()))
    && (!f.categories.length || f.categories.includes(c.category_slug ?? ""))
    && (!f.top || pct >= 40) && (!f.errores || pct >= 70) && (!f.discount || pct > 0)
    && (!f.card || hasCard) && (!f.multi || c.offers_count >= 2)
    && (f.min_price === null || price >= f.min_price) && (f.max_price === null || price <= f.max_price);
}

function order(sort: ProductFilters["sort"]): (a: Group, b: Group) => number {
  const pct = (g: Group) => g.card.best_discount_pct ?? -1;
  const byPct = (a: Group, b: Group) => pct(b) - pct(a);
  if (sort === "precio_asc") return (a, b) => a.card.best_price! - b.card.best_price! || byPct(a, b);
  if (sort === "precio_desc") return (a, b) => b.card.best_price! - a.card.best_price! || byPct(a, b);
  if (sort === "oferta") return byPct;
  return (a, b) => b.card.offers_count - a.card.offers_count || byPct(a, b);
}

function facets(groups: Group[]): Facets {
  const stores: Record<string, number> = {}, categories: Record<string, number> = {}, brands: Record<string, number> = {};
  const add = (m: Record<string, number>, k: string | null) => { if (k) m[k] = (m[k] ?? 0) + 1; };
  for (const g of groups) {
    g.stores.forEach((s) => add(stores, s));
    add(categories, g.card.category_slug);
    add(brands, g.card.brand.toUpperCase());
  }
  const prices = groups.map((g) => g.card.best_price!);
  return {
    stores, categories,
    brands: Object.entries(brands).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 15),
    price_min: prices.length ? Math.min(...prices) : null, price_max: prices.length ? Math.max(...prices) : null,
  };
}
