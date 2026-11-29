import type { SummaryRow } from "../../../shared/types";

export interface SummaryRepository {
  /** Desde cuándo resumir: el corte anterior, o las últimas 6 h la primera vez. */
  since(): Promise<Date>;
  /** Avisos enviados (no importados) desde ese momento. */
  rows(since: Date, mode: "dry-run" | "telegram"): Promise<SummaryRow[]>;
  saveCut(at: Date): Promise<void>;
}
