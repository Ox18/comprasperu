import type { SummaryRow } from "../../../shared/types";

export interface SummaryRepository {
  /** Desde cuándo resumir: el corte anterior, o las últimas 6 h la primera vez. */
  since(): Promise<Date>;
  /** Avisos enviados (no importados) desde ese momento, sin las ofertas que ya salieron en un resumen
   *  (salvo que ahora estén ≥ 5 % más baratas que entonces). */
  rows(since: Date, mode: "dry-run" | "telegram"): Promise<SummaryRow[]>;
  /** Marca las ofertas que salieron en el resumen (y a qué precio) para no repetirlas. */
  markSummarized(rows: SummaryRow[], at: Date): Promise<void>;
  saveCut(at: Date): Promise<void>;
}
