import { HttpError } from "../../../shared/errors";
import { FILTERS, type Filter } from "../../../shared/types";
import { intParam, requiredParam } from "../../../shared/utils/http";

export interface OffersQuery {
  store: string;
  filter: Filter;
  limit: number;
  page: number;
  /** Falabella, Tottus y Ripley: ruta de categoría (o búsqueda en Falabella/Tottus). */
  category?: string;
}

/** GET /ofertas?tienda=tottus&filtro=descuento&limite=50&page=1 */
export function parseOffersQuery(url: URL): OffersQuery {
  const filter = (url.searchParams.get("filtro") ?? "descuento") as Filter;
  if (!FILTERS.includes(filter)) throw new HttpError(400, `filtro debe ser uno de: ${FILTERS.join(", ")}`);
  return {
    store: requiredParam(url, "tienda").toLowerCase(),
    filter,
    limit: intParam(url, "limite", 50, 1, 100),
    page: intParam(url, "page", 1, 1, 200),
    category: url.searchParams.get("categoria")?.trim() || undefined,
  };
}
