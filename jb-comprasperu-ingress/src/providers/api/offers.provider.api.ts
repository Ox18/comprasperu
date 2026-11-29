import { ProviderError } from "../../shared/errors";
import type { CaptureTarget, StoreItem } from "../../shared/types";
import type { OffersProvider } from "../offers.provider";

export interface OffersApiConfig {
  baseUrl: string;
  apiKey?: string;
  limit?: number;
  timeoutMs?: number;
}

export class OffersProviderApi implements OffersProvider {
  constructor(private readonly cfg: OffersApiConfig) {}

  async list(t: CaptureTarget): Promise<StoreItem[]> {
    const qs = new URLSearchParams({ tienda: t.store_slug, filtro: t.filter ?? "descuento",
                                     limite: String(this.cfg.limit ?? 50), page: String(t.page) });
    if (t.term) qs.set("categoria", t.term);
    const data = await this.get(`/ofertas?${qs}`);
    return (data as { items: StoreItem[] }).items ?? [];
  }

  async product(store: string, id: string, url: string): Promise<StoreItem | null> {
    const data = await this.get(`/producto?${new URLSearchParams({ tienda: store, id, url })}`, true);
    return (data as { item?: StoreItem | null } | null)?.item ?? null;
  }

  private async get(path: string, notFoundIsNull = false): Promise<unknown> {
    const headers: Record<string, string> = {};
    if (this.cfg.apiKey) headers["x-api-key"] = this.cfg.apiKey;
    let r: Response;
    try {
      r = await fetch(`${this.cfg.baseUrl}${path}`, { headers, signal: AbortSignal.timeout(this.cfg.timeoutMs ?? 90_000) });
    } catch (e) {
      if (e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError")) throw e;
      throw new ProviderError("offers", `no responde: ${e instanceof Error ? e.message : e}`, 503);
    }
    if (notFoundIsNull && r.status === 404) return null;
    // La API Offers responde 503 «stores-mac no responde» si la Mac está apagada o el túnel caído.
    if (!r.ok) throw new ProviderError("offers", `HTTP ${r.status}: ${(await r.text()).slice(0, 300)}`, r.status);
    return r.json();
  }
}
