import type { StoreReport } from "../../../shared/types";

export interface LiveSearchService {
  /** Pregunta a las tiendas en ese momento y guarda lo que traen. null si el término se buscó hace poco. */
  search(term: string): Promise<StoreReport[] | null>;
}
