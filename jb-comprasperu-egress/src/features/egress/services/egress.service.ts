export interface EgressResult {
  candidates: number;
  processed: number;
  notified: number;
  already_notified: number;
  below_min_pct: number;
  skipped_rules: number;
  fake_discount: number;
  expired_edited: number;
  crashes: number;
}

export interface EgressOptions {
  minDiscountPct: number;
  /** Tope de avisos por vuelta (Telegram admite ~20 mensajes por minuto en un grupo). Lo que falte va en la siguiente. */
  maxNotices: number;
  maxExpiredEdits: number;
  /** Cuántas de las mejores ofertas revisar por vuelta. */
  candidates: number;
  /** Ventana de ofertas recientes (horas desde que se vieron por última vez). */
  hours: number;
}

export interface EgressService {
  run(opts: EgressOptions): Promise<EgressResult>;
}
