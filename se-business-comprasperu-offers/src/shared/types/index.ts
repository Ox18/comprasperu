export type Filter = "descuento" | "menor-precio" | "mayor-precio" | "nuevos" | "recomendados";
export const FILTERS: readonly Filter[] = ["descuento", "menor-precio", "mayor-precio", "nuevos", "recomendados"];
export type Runner = "render" | "mac";

export interface StoreItem {
  external_id: string;
  title: string;
  url: string;
  image_url?: string;
  price: number;
  list_price?: number | null;
  card_price?: number | null;
  card_name?: string | null;
  card_prices?: Record<string, number> | null;
  in_stock?: boolean;
  brand?: string;
  category?: string;
  key: string;
}

export interface OffersPage {
  store: string;
  filter: Filter;
  page: number;
  limit: number;
  runner: Runner;
  items: StoreItem[];
}
