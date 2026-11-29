import type { CaptureResult } from "../../../shared/types";

export interface WatchResult {
  targets: number;
  results: CaptureResult[];
  products_checked: number;
  products_updated: number;
  products_gone: number;
  /** No se pidieron porque su tienda ya falló en esta vuelta. */
  products_skipped: number;
  products_by_priority: Record<string, number>;
  stores_failed: string[];
  crashes: number;
  offers_without_price_today: number;
  purged_logs: number;
}

export interface WatchOptions {
  targetsPerRun: number;
  productsPerRun: number;
  /** Tiendas sin /producto (HTML): se vuelven a leer solo por sus listados. */
  skipStores: string[];
  /** Tiendas que buscan por link (Ripley, Shopify): sirven aunque la oferta tenga id provisional. */
  urlStores: string[];
}

export interface WatchService {
  run(opts: WatchOptions): Promise<WatchResult>;
}
