export interface StoreOut { slug: string; name: string; host: string; card_name: string | null }
export interface CategoryOut { slug: string; name: string; family: string }

export interface CatalogRepository {
  stores(): Promise<StoreOut[]>;
  categories(): Promise<CategoryOut[]>;
}
