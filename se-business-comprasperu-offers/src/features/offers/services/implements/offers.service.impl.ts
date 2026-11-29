import type { StoresRouter } from "../../../../providers/stores-router";
import type { OffersPage } from "../../../../shared/types";
import type { OffersQuery } from "../../schemas/offers.schema";
import type { OffersService } from "../offers.service";

export class OffersServiceImpl implements OffersService {
  constructor(private readonly router: StoresRouter) {}

  async list(q: OffersQuery): Promise<OffersPage> {
    const { runner, provider } = await this.router.pick(q.store);
    const items = await provider.offers(q.store, q.filter, q.limit, q.page, q.category);
    return { store: q.store, filter: q.filter, page: q.page, limit: q.limit, runner, items };
  }
}
