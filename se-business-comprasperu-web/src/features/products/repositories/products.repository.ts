import type { Facets, ProductCard } from "../../../shared/types";
import type { ProductFilters } from "../schemas/products.schema";

export interface OfferRow {
  id: number; store_slug: string; title: string; url: string; price: number | null; list_price: number | null;
  card_price: number | null; card_name: string | null; in_stock: boolean;
}
export interface IntervalRow { offer_id: number; valid_from: string; last_seen_on: string; price: number; card_price: number | null }

export interface ProductsRepository {
  list(f: ProductFilters): Promise<{ items: ProductCard[]; total: number }>;
  facets(f: ProductFilters): Promise<Facets>;
  card(id: number): Promise<ProductCard | null>;
  offers(productId: number): Promise<OfferRow[]>;
  /** Historial por tramos (t_price_points) de las ofertas del producto, desde una fecha. */
  intervals(productId: number, since: string): Promise<IntervalRow[]>;
  today(): Promise<string>;
}
