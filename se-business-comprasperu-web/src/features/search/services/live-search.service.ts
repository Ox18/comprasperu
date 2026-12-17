import type { LiveItem, StoreReport } from "../../../shared/types";

export interface LiveSearchService {
  /** Pregunta a las tiendas en ese momento y guarda lo que traen. null si el término se buscó hace poco. */
  search(term: string): Promise<StoreReport[] | null>;
  /** Lo que trajeron las tiendas la última vez que se buscó el término (en memoria: sirve aunque la base esté caída). */
  found(term: string): LiveItem[];
}
