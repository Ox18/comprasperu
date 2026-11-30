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
  /** Avisos que Telegram no dejó salir: se devolvió la reserva y van en la siguiente vuelta. */
  released: number;
  no_photo: number; // la foto no salió: no se avisó (se vuelve a intentar solo si cambia el precio)
}

export interface EgressOptions {
  minDiscountPct: number;
  /** Tope de MENSAJES por vuelta (Telegram admite ~20 por minuto en un grupo; cada aviso usa 1 a 3). */
  maxMessages: number;
  maxExpiredEdits: number;
  /** Cuántas de las mejores ofertas revisar por vuelta. */
  candidates: number;
  /** Ventana de ofertas recientes (horas desde que se vieron por última vez). */
  hours: number;
}

export interface EgressService {
  run(opts: EgressOptions): Promise<EgressResult>;
}
