import type { CategoryOut, StoreOut } from "../repositories/catalog.repository";

export interface CatalogService {
  stores(): Promise<StoreOut[]>;
  categories(): Promise<CategoryOut[]>;
}
