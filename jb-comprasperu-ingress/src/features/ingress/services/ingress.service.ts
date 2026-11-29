import type { CaptureResult } from "../../../shared/types";
import type { TakeOptions } from "../repositories/capture-targets.repository";

export interface IngressResult {
  targets: number;
  /** Tiendas distintas leídas en esta vuelta. */
  stores: number;
  results: CaptureResult[];
  crashes: number;
}

export interface IngressService {
  /** parallel = cuántas lecturas a la vez (Workers abre como mucho 6 conexiones simultáneas). */
  run(o: TakeOptions & { parallel: number }): Promise<IngressResult>;
}
