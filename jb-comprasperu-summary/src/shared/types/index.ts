export type JobName = "summary";

/** Un aviso del periodo, con lo necesario para el resumen. */
export interface SummaryRow {
  offer_id: number;
  product_id: number;
  title: string;
  url: string;
  image_url: string;
  store_name: string;
  price: string;
  list_price: string;
  pct: number;
  real_pct: number | null;
  card_price: string | null;
  card_name: string | null;
}
