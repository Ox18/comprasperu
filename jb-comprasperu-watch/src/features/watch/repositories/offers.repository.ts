import type { CaptureSummary, StoreItem } from "../../../shared/types";

export interface OffersRepository {
  /** Producto + oferta + historial (solo si cambió) en una llamada a capture_offers(). */
  capture(store: string, items: StoreItem[]): Promise<CaptureSummary>;
  countNotSeenSince(hours: number): Promise<number>;
}
