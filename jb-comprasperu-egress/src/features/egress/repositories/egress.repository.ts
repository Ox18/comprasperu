import type { Candidate, ExpiredNotice } from "../../../shared/types";

export interface EgressRepository {
  /** Ofertas con descuento vistas después del cursor (máx. 300, sin cortar un lote con la misma hora). */
  candidates(): Promise<Candidate[]>;
  /** Avanza el cursor hasta la última hora vista de las ofertas YA procesadas (las demás van en la siguiente vuelta). */
  advanceCursor(offerIds: number[]): Promise<void>;
  /** Avisos de los últimos 7 días, aún vigentes en Telegram, cuya oferta se acabó (sin stock o subió de precio). */
  expiredNotices(limit: number): Promise<ExpiredNotice[]>;
  markExpired(logId: number): Promise<void>;
}
