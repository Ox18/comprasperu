import type { Runner, StoreItem } from "../../../shared/types";
import type { SearchQuery } from "../schemas/search.schema";

export interface SearchResult {
  store: string;
  runner: Runner;
  /** false: la plataforma de esa tienda aún no busca por texto. */
  supported: boolean;
  count: number;
  items: StoreItem[];
}

export interface SearchService {
  search(query: SearchQuery): Promise<SearchResult>;
}
