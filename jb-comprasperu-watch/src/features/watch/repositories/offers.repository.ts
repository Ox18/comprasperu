import type { CaptureSummary, StoreItem } from "../../../shared/types";

export interface StaleOffer {
  id: number;
  store_slug: string;
  external_id: string;
  url: string;
  /** 0 avisada (7 días), 1 descuento ≥ 30 %, 2 vista en 7 días, 3 resto. */
  priority: number;
}

export interface OffersRepository {
  /** Producto + oferta + historial (solo si cambió) en una llamada a capture_offers(). */
  capture(store: string, items: StoreItem[]): Promise<CaptureSummary>;
  /** Ofertas con stock cuyo último precio confirmado no es de hoy (Lima): las que watch debe volver a mirar. */
  countWithoutPriceToday(): Promise<number>;
  /** Las ofertas con stock sin precio de hoy, por prioridad (avisadas, con descuento, recientes) y atraso.
   *  Se saltan las tiendas sin /producto y, en las que buscan por id, las que aún tienen id provisional. */
  staleOffers(limit: number, skipStores: string[], urlStores: string[]): Promise<StaleOffer[]>;
  /** La tienda ya no tiene el producto: queda sin stock (egress edita su aviso si lo hubo). */
  markUnavailable(offerId: number): Promise<void>;
  /** Borra t_job_runs y t_crash_log de más de N días. */
  purgeLogs(days: number): Promise<number>;
}
