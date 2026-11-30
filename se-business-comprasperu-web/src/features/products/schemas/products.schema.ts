import { boolParam, csvParam, intParam, numParam } from "../../../shared/utils/http";

export type Sort = "relevancia" | "oferta" | "precio_asc" | "precio_desc" | "nuevos";
const SORTS: Sort[] = ["relevancia", "oferta", "precio_asc", "precio_desc", "nuevos"];

/** Filtros del listado: los mismos que manda la web (api.ts → Filters). */
export interface ProductFilters {
  q: string;
  stores: string[];
  brands: string[];
  categories: string[];
  sort: Sort;
  top: boolean;       // descuento ≥ 40 %
  bajaron: boolean;   // bajaron ≥ 10 % contra ayer
  discount: boolean;  // con descuento
  card: boolean;      // con precio de tarjeta
  multi: boolean;     // en 2 tiendas o más
  errores: boolean;   // posibles errores de precio
  ids: number[];
  min_price: number | null;
  max_price: number | null;
  page: number;
  size: number;
  live: boolean;      // al buscar, preguntar en vivo a las tiendas
}

export function parseProductFilters(url: URL): ProductFilters {
  const sort = (url.searchParams.get("sort") ?? "relevancia") as Sort;
  return {
    q: (url.searchParams.get("q") ?? "").trim().slice(0, 100),
    stores: csvParam(url, "stores"), brands: csvParam(url, "brands"), categories: csvParam(url, "categories"),
    sort: SORTS.includes(sort) ? sort : "relevancia",
    top: boolParam(url, "top"), bajaron: boolParam(url, "bajaron"), discount: boolParam(url, "discount"),
    card: boolParam(url, "card"), multi: boolParam(url, "multi"), errores: boolParam(url, "errores"),
    ids: csvParam(url, "ids").filter((i) => /^\d+$/.test(i)).map(Number),
    min_price: numParam(url, "min_price"), max_price: numParam(url, "max_price"),
    page: intParam(url, "page", 1, 1, 500), size: intParam(url, "size", 24, 1, 100),
    live: boolParam(url, "live", true),
  };
}
