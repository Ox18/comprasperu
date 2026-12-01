import type { Candidate, NotifyReason } from "../types";

/** Días mínimos de historial para confiar en el precio habitual. Con menos, se usa el descuento de la tienda. */
export const MIN_HISTORY_DAYS = 7;
/** Cuánto por debajo del precio habitual debe estar para contar como bajada real. */
export const MIN_REAL_PCT = 5;

export interface RealDiscount {
  notify: boolean;
  reason: NotifyReason | "descuento_falso";
  realPct: number | null;
}

/** Idea de Christian: si era 40, subió a 80 y «bajó» a 40, no es descuento. Se compara contra el historial. */
export function realDiscount(c: Candidate): RealDiscount {
  const price = Number(c.price);
  if (c.history_days < MIN_HISTORY_DAYS || c.usual_price === null || c.min_price === null) {
    // Poco historial, pero si ya estuvo más barato, ahora subió: no es oferta (p. ej. Promart S/ 1,749 → S/ 1,999).
    if (c.min_price !== null && price > Number(c.min_price)) return { notify: false, reason: "descuento_falso", realPct: null };
    return { notify: true, reason: "sin_historial", realPct: null };
  }
  const usual = Number(c.usual_price);
  const realPct = Math.round((1 - price / usual) * 100);
  if (price < Number(c.min_price)) return { notify: true, reason: "minimo_60d", realPct };
  if (realPct >= MIN_REAL_PCT) return { notify: true, reason: "bajo_habitual", realPct };
  return { notify: false, reason: "descuento_falso", realPct };
}
