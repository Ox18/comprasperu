/** Contrato con la web (compras-comparador/frontend/src/api.ts): mismos nombres y formas. */
export interface ProductCard {
  id: number;
  title: string;
  brand: string;
  image_url: string;
  category_slug: string | null;
  best_price: number | null;
  best_store_slug: string | null;
  best_discount_pct: number | null;
  change_pct: number | null;
  offers_count: number;
  best_url: string;
  best_card_price: number | null;
  best_card_name: string | null;
}

export interface OfferOut {
  store_slug: string;
  title: string;
  url: string;
  price: number | null;
  list_price: number | null;
  card_price: number | null;
  card_name: string | null;
  in_stock: boolean;
  discount_pct: number | null;
  list_seen: boolean | null;
  list_reason: "tiendas" | "historial" | null;
  max_seen: number | null;
}

export interface HistoryPoint { day: string; best_price: number | null; best_card_price: number | null }

export interface Verdict { kind: "comprar" | "esperar" | "normal" | "pocos_datos"; title: string; text: string }

export interface ProductDetail extends ProductCard {
  offers: OfferOut[];
  history: HistoryPoint[];
  price_level: "bajo" | "habitual" | "alto" | null;
  verdict: Verdict | null;
}

export interface StoreReport { store: string; products: number; error: string }

export interface Facets {
  stores: Record<string, number>;
  brands: { name: string; count: number }[];
  categories: Record<string, number>;
  price_min: number | null;
  price_max: number | null;
}

export interface ProductPage {
  items: ProductCard[];
  total: number;
  page: number;
  size: number;
  stores: StoreReport[] | null;
  facets: Facets | null;
  /** «tiendas»: armado con la respuesta directa de las tiendas porque la base no tenía o no respondía. Sin ficha ni historial. */
  source?: "tiendas";
}

/** Producto tal como lo devuelve API Offers /buscar (listo para sch_core.capture_offers). */
export interface StoreItem {
  external_id: string; title: string; url: string; price: number; key: string;
  image_url?: string; list_price?: number | null; card_price?: number | null; card_name?: string | null;
  in_stock?: boolean; brand?: string; category?: string | null;
  [k: string]: unknown;
}
/** Producto de una búsqueda en vivo, con la tienda que lo devolvió. */
export type LiveItem = StoreItem & { store: string };
