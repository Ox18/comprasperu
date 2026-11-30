import { HttpError } from "../../shared/errors";
import type { StoreItem } from "../../shared/types";
import type { OffersProvider } from "../offers.provider";

export class OffersProviderApi implements OffersProvider {
  constructor(private readonly baseUrl: string, private readonly key?: string, private readonly timeoutMs = 20_000) {}

  async search(store: string, q: string, limit: number): Promise<{ supported: boolean; items: StoreItem[] }> {
    const qs = new URLSearchParams({ tienda: store, q, limite: String(limit) });
    const r = await fetch(`${this.baseUrl.replace(/\/$/, "")}/buscar?${qs}`, {
      headers: this.key ? { "x-api-key": this.key } : {}, signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!r.ok) throw new HttpError(502, `HTTP ${r.status}: ${(await r.text()).slice(0, 150)}`);
    const body = (await r.json()) as { supported?: boolean; items?: StoreItem[] };
    return { supported: body.supported !== false, items: body.items ?? [] };
  }
}
