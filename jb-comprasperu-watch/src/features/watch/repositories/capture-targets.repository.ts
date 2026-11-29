import type { CaptureTarget } from "../../../shared/types";

export interface CaptureTargetsRepository {
  /** Reserva N búsquedas (marca last_run_at) para que dos ejecuciones no tomen la misma.
   *  onlyStale = solo las que no se leyeron bien en las últimas 20 h. */
  take(n: number, onlyStale: boolean): Promise<CaptureTarget[]>;
  markOk(id: number, count: number): Promise<void>;
  markError(id: number, message: string): Promise<void>;
}
