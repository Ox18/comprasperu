export type Runner = "render" | "mac";

/** Una búsqueda programada (tabla capture_targets). */
export interface CaptureTarget {
  id: number;
  store_slug: string;
  term: string;
  runner: Runner;
}

/** Un producto tal como lo devuelve la API de tiendas, listo para capture_offers(). */
export interface StoreItem {
  external_id: string;
  title: string;
  url: string;
  image_url?: string;
  price: number;
  list_price?: number | null;
  card_price?: number | null;
  card_name?: string | null;
  card_prices?: Record<string, number> | null;
  in_stock?: boolean;
  brand?: string;
  category?: string;
  key: string;
}

/** Lo que devuelve capture_offers() en la base. */
export interface CaptureSummary {
  received: number;
  saved: number;
  skipped: number;
  new_points: number;
  extended: number;
  products: number;
}

export interface CaptureResult extends Partial<CaptureSummary> {
  target: string;
  runner: Runner;
  error?: string;
}

export type JobName = "ingress";
