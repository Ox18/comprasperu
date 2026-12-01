export type MissedReason = "ya_avisada" | "super" | "precio_bajo" | "descartada" | "sin_revisar";

export interface MissedOffer {
  id: number;
  product_id: number;
  title: string;
  url: string;
  image_url: string;
  store_slug: string;
  store_name: string;
  price: number;
  list_price: number;
  pct: number;
  reason: MissedReason;
  notified_price: number | null;
}

export interface MissedRepository {
  list(reason: MissedReason | null, limit: number, offset: number): Promise<{ items: MissedOffer[]; counts: Record<string, number> }>;
}
