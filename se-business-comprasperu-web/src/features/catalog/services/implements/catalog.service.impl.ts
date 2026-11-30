import type { CatalogRepository, CategoryOut, StoreOut } from "../../repositories/catalog.repository";
import type { CatalogService } from "../catalog.service";

/** Tiendas y categorías cambian poco: se guardan 10 minutos en memoria. */
const TTL = 10 * 60_000;

export class CatalogServiceImpl implements CatalogService {
  private cache = new Map<string, { at: number; data: unknown }>();
  constructor(private readonly repo: CatalogRepository) {}

  private async cached<T>(key: string, load: () => Promise<T>): Promise<T> {
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < TTL) return hit.data as T;
    const data = await load();
    this.cache.set(key, { at: Date.now(), data });
    return data;
  }

  stores(): Promise<StoreOut[]> { return this.cached("stores", () => this.repo.stores()); }
  categories(): Promise<CategoryOut[]> { return this.cached("categories", () => this.repo.categories()); }
}
