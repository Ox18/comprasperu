import type { CaptureSummary, StoreItem } from "../../../shared/types";

export interface OffersRepository {
  /** Producto + oferta + historial (solo si cambió) en una llamada a capture_offers(). */
  capture(store: string, items: StoreItem[]): Promise<CaptureSummary>;
  /** Ofertas cuyo último precio confirmado no es de hoy (Lima): las que watch debe volver a mirar. */
  countWithoutPriceToday(): Promise<number>;
  /** Borra t_job_runs y t_crash_log de más de N días. */
  purgeLogs(days: number): Promise<number>;
}
