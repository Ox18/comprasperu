import { requiredParam } from "../../../shared/utils/http";

export interface ProductQuery {
  store: string;
  id: string;
  /** Link del producto: obligatorio en Ripley y Shopify. */
  url?: string;
}

/** GET /producto?tienda=tottus&id=113712230 — lo usa jb-comprasperu-watch. */
export function parseProductQuery(url: URL): ProductQuery {
  return { store: requiredParam(url, "tienda").toLowerCase(), id: requiredParam(url, "id"),
           url: url.searchParams.get("url")?.trim() || undefined };
}
