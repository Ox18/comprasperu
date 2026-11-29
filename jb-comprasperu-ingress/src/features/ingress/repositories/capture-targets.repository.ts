import type { CaptureTarget } from "../../../shared/types";

export interface TakeOptions {
  /** Tope de lecturas por vuelta (bajo el límite de 50 llamadas del plan gratis de Workers). */
  max: number;
  /** Lecturas por tienda en cada vuelta: así todas las tiendas avanzan a la vez. */
  perStore: number;
  /** Horas mínimas antes de volver a leer la misma lectura (las tiendas chicas no se leen cada pocos minutos). */
  minHours: number;
  /** Primeras páginas de «mayor descuento» (sin categoría): ahí salen los errores de precio. Se leen antes que todo y
   *  más seguido (cada topMinutes). 0 = sin prioridad. */
  topPages: number;
  topMinutes: number;
  /** Solo las de este lado ("render" en Cloudflare, "mac" en la Mac); vacío = todas. */
  runner: string;
}

export interface CaptureTargetsRepository {
  /** Reserva lecturas (marca last_run_at) para que dos ejecuciones no tomen la misma: hasta perStore por tienda,
   *  las más atrasadas de cada una. */
  take(o: TakeOptions): Promise<CaptureTarget[]>;
  markOk(id: number, count: number): Promise<void>;
  markError(id: number, message: string): Promise<void>;
}
