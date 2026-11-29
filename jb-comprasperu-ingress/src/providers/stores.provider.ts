import type { CaptureTarget, StoreItem } from "../shared/types";

/** Quien lee la tienda. Paso 3 del plan: será se-business-comprasperu-offers (tienda + filtro + página). */
export interface StoresProvider {
  search(target: CaptureTarget): Promise<StoreItem[]>;
}
