export type JobName = "egress";

/** Oferta vista desde la última vuelta, con descuento. */
export interface Candidate {
  id: number;
  title: string;
  store_slug: string;
  price: string;
  list_price: string;
  pct: number;
}
