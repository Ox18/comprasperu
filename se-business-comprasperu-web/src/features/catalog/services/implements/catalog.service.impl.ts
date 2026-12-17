import type { CatalogRepository, CategoryOut, StoreOut } from "../../repositories/catalog.repository";
import { withTimeout } from "../../../../shared/utils/timeout";
import { STORES_FALLBACK } from "../../stores-fallback";
import type { CatalogService } from "../catalog.service";

/** Tiendas y categorías cambian poco: se guardan 10 minutos en memoria. */
const TTL = 10 * 60_000;
const DB_TIMEOUT_MS = 8_000;

export class CatalogServiceImpl implements CatalogService {
  private cache = new Map<string, { at: number; data: unknown }>();
  constructor(private readonly repo: CatalogRepository) {}

  private async cached<T>(key: string, load: () => Promise<T>, fallback?: T): Promise<T> {
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < TTL) return hit.data as T;
    let data: T;
    try {
      data = await withTimeout(load(), DB_TIMEOUT_MS, "la base");
    } catch (e) {
      // Base caída: lo último que se leyó, aunque esté vencido, o la lista fija.
      const last = (hit?.data as T | undefined) ?? fallback;
      if (last === undefined) throw e;
      return last;
    }
    this.cache.set(key, { at: Date.now(), data });
    return data;
  }

  stores(): Promise<StoreOut[]> { return this.cached("stores", () => this.repo.stores(), STORES_FALLBACK); }
  categories(): Promise<CategoryOut[]> { return this.cached("categories", () => this.repo.categories()); }
}
