import { HttpError } from "../../shared/errors";
import type { Filter, StoreItem } from "../../shared/types";
import { toStoreItems } from "../mappers/store-item.mapper";
import type { StoresProvider } from "../stores.provider";

/** Cliente HTTP de se-external-comprasperu-stores. Se usa una instancia para Render y otra para la Mac. */
export class StoresProviderApi implements StoresProvider {
  constructor(private readonly name: string, private readonly baseUrl: string, private readonly key?: string) {}

  async offers(store: string, filter: Filter, limit: number, page: number, category?: string): Promise<StoreItem[]> {
    const qs = new URLSearchParams({ tienda: store, filtro: filter, limite: String(limit), page: String(page) });
    if (category) qs.set("categoria", category);
    return toStoreItems(await this.get(`/ofertas?${qs}`));
  }

  async product(store: string, id: string, url?: string): Promise<StoreItem | null> {
    const qs = new URLSearchParams({ tienda: store, id });
    if (url) qs.set("url", url);
    return toStoreItems(await this.get(`/producto?${qs}`))[0] ?? null;
  }

  async search(store: string, q: string, limit: number): Promise<{ supported: boolean; items: StoreItem[] }> {
    const qs = new URLSearchParams({ tienda: store, q, limite: String(limit) });
    const body = await this.get(`/buscar?${qs}`) as { supported?: boolean };
    return { supported: body?.supported !== false, items: toStoreItems(body) };
  }

  private async get(path: string): Promise<unknown> {
    const headers: Record<string, string> = {};
    if (this.key) headers["x-capture-key"] = this.key;
    let r: Response;
    try {
      r = await fetch(`${this.baseUrl}${path}`, { headers, signal: AbortSignal.timeout(60_000) });
    } catch (e) {
      // Mac apagada o túnel caído: el job lo anota y watch lo recupera después.
      throw new HttpError(503, `${this.name} no responde: ${e instanceof Error ? e.message : e}`);
    }
    if (r.status === 400) throw new HttpError(400, `${this.name}: ${(await r.text()).slice(0, 200)}`);
    if (!r.ok) throw new HttpError(r.status === 429 || r.status === 403 ? r.status : 502, `${this.name} HTTP ${r.status}: ${(await r.text()).slice(0, 200)}`);
    return r.json();
  }
}
