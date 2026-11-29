import type { CaptureTarget, StoreItem } from "../shared/types";

/** se-business-comprasperu-offers (API Offers): decide si cada tienda se lee en Render o en la Mac. */
export interface OffersProvider {
  /** Una página de un listado (tienda + filtro + página, con categoría si la tienda la necesita). */
  list(target: CaptureTarget): Promise<StoreItem[]>;
  /** Un producto por su id en la tienda (y su link, que piden Ripley y Shopify). null = ya no existe. */
  product(store: string, id: string, url: string): Promise<StoreItem | null>;
}
