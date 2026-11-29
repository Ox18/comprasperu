import type { SummaryRow } from "../../shared/types";
import type { SummaryImageProvider } from "../summary-image.provider";

/** La imagen la arma la API de tiendas en Render (Pillow): en un Worker no alcanza el tiempo de CPU. */
export class SummaryImageProviderApi implements SummaryImageProvider {
  constructor(private readonly baseUrl: string, private readonly key: string) {}

  async render(title: string, subtitle: string, top: SummaryRow[]): Promise<Uint8Array | null> {
    try {
      const r = await fetch(`${this.baseUrl.replace(/\/$/, "")}/resumen/imagen`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-capture-key": this.key },
        body: JSON.stringify({
          title, subtitle,
          items: top.map((r) => ({ title: r.title, price: Number(r.price), list_price: Number(r.list_price), pct: r.pct,
                                   store: r.store_name, image_url: r.image_url || null })),
        }),
        signal: AbortSignal.timeout(60_000), // Render puede estar despertando
      });
      if (!r.ok || r.headers.get("content-type") !== "image/png") return null;
      return new Uint8Array(await r.arrayBuffer());
    } catch {
      return null; // sin imagen el resumen sale igual, solo con el texto
    }
  }
}
