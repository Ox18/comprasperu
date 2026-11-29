export type JobName = "egress";

/** Oferta vista desde la última vuelta, con su descuento según la tienda y su referencia histórica. */
export interface Candidate {
  id: number;
  title: string;
  brand: string;
  url: string;
  image_url: string;
  store_slug: string;
  store_name: string;
  category: string | null;
  family: string | null;
  price: string;
  list_price: string;
  card_prices: Record<string, number> | null;
  pct: number;                 // descuento según la tienda (contra su «precio antes»)
  usual_price: string | null;  // precio habitual de los últimos 60 días (sin hoy)
  min_price: string | null;    // mínimo de los últimos 60 días (sin hoy)
  history_days: number;        // días con precio confirmado en esa ventana
}

/** Un aviso ya enviado que dejó de valer (sin stock o subió de precio): se edita en Telegram. */
export interface ExpiredNotice {
  log_id: number;
  title: string;
  price: string;
  in_stock: boolean;
  message: string | null;
  messages: { topic: string; chat_id: number | string; message_id: number; kind?: "photo" | "text" }[];
}

export type NotifyReason = "minimo_60d" | "bajo_habitual" | "sin_historial";
