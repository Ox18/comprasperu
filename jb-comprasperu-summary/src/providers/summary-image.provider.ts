import type { SummaryRow } from "../shared/types";

export interface SummaryImageProvider {
  /** El top en una sola imagen PNG (foto, título, precio, descuento y tienda, en orden). null si no se pudo armar. */
  render(title: string, subtitle: string, top: SummaryRow[]): Promise<Uint8Array | null>;
}
