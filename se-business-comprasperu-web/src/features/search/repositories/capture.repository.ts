import type { StoreItem } from "../../../shared/types";

export interface CaptureRepository {
  /** Guarda lo encontrado con sch_core.capture_offers (crea productos/ofertas y el historial por tramos). */
  save(store: string, items: StoreItem[]): Promise<number>;
}
