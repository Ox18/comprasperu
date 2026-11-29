import { ProviderError } from "../../shared/errors";
import type { CaptureTarget, StoreItem } from "../../shared/types";
import type { StoresProvider } from "../stores.provider";

export interface StoresApiConfig {
  renderUrl: string;
  macUrl: string;
  macKey?: string;
  timeoutMs?: number;
}

/** Llama a la API de tiendas: la de Render o la de la Mac según el target. */
export class StoresProviderApi implements StoresProvider {
  constructor(private readonly cfg: StoresApiConfig) {}

  async search(t: CaptureTarget): Promise<StoreItem[]> {
    const base = t.runner === "mac" ? this.cfg.macUrl : this.cfg.renderUrl;
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (t.runner === "mac" && this.cfg.macKey) headers["x-capture-key"] = this.cfg.macKey;
    let r: Response;
    try {
      r = await fetch(`${base}/capture`, {
        method: "POST",
        headers,
        body: JSON.stringify({ store: t.store_slug, term: t.term, filter: t.filter, page: t.page, limit: 40 }),
        signal: AbortSignal.timeout(this.cfg.timeoutMs ?? 60_000),
      });
    } catch (e) {
      if (e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError")) throw e;
      // No conecta: con la Mac apagada o el túnel caído es lo típico.
      throw new ProviderError(`stores-${t.runner}`, `no responde: ${e instanceof Error ? e.message : e}`, 503);
    }
    if (!r.ok) throw new ProviderError(`stores-${t.runner}`, `HTTP ${r.status}: ${(await r.text()).slice(0, 300)}`, r.status);
    return ((await r.json()) as { items: StoreItem[] }).items;
  }
}
