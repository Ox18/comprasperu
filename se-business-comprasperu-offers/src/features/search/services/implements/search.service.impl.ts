import type { StoresRouter } from "../../../../providers/stores-router";
import type { SearchQuery } from "../../schemas/search.schema";
import type { SearchResult, SearchService } from "../search.service";

export class SearchServiceImpl implements SearchService {
  constructor(private readonly router: StoresRouter) {}

  async search(q: SearchQuery): Promise<SearchResult> {
    const { runner, provider } = await this.router.pick(q.store);
    const r = await provider.search(q.store, q.q, q.limit);
    return { store: q.store, runner, supported: r.supported, count: r.items.length, items: r.items };
  }
}
