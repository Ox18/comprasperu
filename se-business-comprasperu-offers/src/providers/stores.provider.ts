import type { Filter, StoreItem } from "../shared/types";

/** Una API de tiendas (se-external-comprasperu-stores), en Render o en la Mac. */
export interface StoresProvider {
  offers(store: string, filter: Filter, limit: number, page: number, category?: string): Promise<StoreItem[]>;
  product(store: string, id: string, url?: string): Promise<StoreItem | null>;
  /** Búsqueda por texto en la tienda. supported=false si su plataforma aún no busca. */
  search(store: string, q: string, limit: number): Promise<{ supported: boolean; items: StoreItem[] }>;
}
