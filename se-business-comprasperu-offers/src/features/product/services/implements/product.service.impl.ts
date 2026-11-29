import type { StoresRouter } from "../../../../providers/stores-router";
import type { ProductQuery } from "../../schemas/product.schema";
import type { ProductResult, ProductService } from "../product.service";

export class ProductServiceImpl implements ProductService {
  constructor(private readonly router: StoresRouter) {}

  async get(q: ProductQuery): Promise<ProductResult> {
    const { runner, provider } = await this.router.pick(q.store);
    return { store: q.store, runner, item: await provider.product(q.store, q.id, q.url) };
  }
}
