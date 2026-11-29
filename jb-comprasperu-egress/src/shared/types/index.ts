export type JobName = "egress";

/** Oferta vista desde la última vuelta, con descuento de la tienda y su referencia histórica. */
export interface Candidate {
  id: number;
  title: string;
  store_slug: string;
  price: string;
  list_price: string;
  pct: number;              // descuento según la tienda (contra su «precio antes»)
  usual_price: string | null; // precio habitual de los últimos 60 días (sin hoy)
  min_price: string | null;   // mínimo de los últimos 60 días (sin hoy)
  history_days: number;       // días con precio confirmado en esa ventana
}

export type NotifyReason = "minimo_60d" | "bajo_habitual" | "sin_historial";
