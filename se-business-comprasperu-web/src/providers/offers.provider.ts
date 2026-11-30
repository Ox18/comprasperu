import type { StoreItem } from "../shared/types";

/** API Offers (se-business-comprasperu-offers): pasa la búsqueda a la API de tiendas de Render o de la Mac. */
export interface OffersProvider {
  search(store: string, q: string, limit: number): Promise<{ supported: boolean; items: StoreItem[] }>;
}
