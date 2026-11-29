import type { Filter, StoreItem } from "../shared/types";

/** Una API de tiendas (se-external-comprasperu-stores), en Render o en la Mac. */
export interface StoresProvider {
  offers(store: string, filter: Filter, limit: number, page: number, category?: string): Promise<StoreItem[]>;
  product(store: string, id: string, url?: string): Promise<StoreItem | null>;
}
