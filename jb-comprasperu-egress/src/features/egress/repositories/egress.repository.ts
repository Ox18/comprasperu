import type { Candidate, ExpiredNotice } from "../../../shared/types";

export interface EgressRepository {
  /** Las mejores ofertas de las últimas `hours` horas (mayor descuento primero), con descuento ≥ minDiscountPct,
   *  sin avisar (o que bajaron ≥ 5 % desde el aviso) y no revisadas a ese mismo precio. */
  candidates(minDiscountPct: number, limit: number, hours: number): Promise<Candidate[]>;
  /** Anota el precio al que se revisaron y descartaron: no vuelven a salir mientras su precio no cambie. */
  markChecked(offerIds: number[]): Promise<void>;
  /** Avisos de los últimos 7 días, aún vigentes en Telegram, cuya oferta se acabó (sin stock o subió de precio). */
  expiredNotices(limit: number): Promise<ExpiredNotice[]>;
  markExpired(logId: number): Promise<void>;
}
