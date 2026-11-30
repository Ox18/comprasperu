import { intParam, requiredParam } from "../../../shared/utils/http";

export interface SearchQuery {
  store: string;
  q: string;
  limit: number;
}

/** GET /buscar?tienda=plazavea&q=iphone&limite=24 — lo usa se-business-comprasperu-web (búsqueda de la web). */
export function parseSearchQuery(url: URL): SearchQuery {
  const q = requiredParam(url, "q").slice(0, 100);
  return { store: requiredParam(url, "tienda").toLowerCase(), q, limit: intParam(url, "limite", 24, 1, 50) };
}
