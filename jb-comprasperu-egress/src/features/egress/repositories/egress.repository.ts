import type { Candidate } from "../../../shared/types";

export interface EgressRepository {
  /** Ofertas con descuento vistas después del cursor (máx. 300, sin cortar un lote con la misma hora). */
  candidates(): Promise<Candidate[]>;
  /** Avanza el cursor hasta la última hora vista de esas ofertas. */
  advanceCursor(offerIds: number[]): Promise<void>;
}
