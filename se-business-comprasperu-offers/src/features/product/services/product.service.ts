import type { Runner, StoreItem } from "../../../shared/types";
import type { ProductQuery } from "../schemas/product.schema";

export interface ProductResult {
  store: string;
  runner: Runner;
  item: StoreItem | null;
}

export interface ProductService {
  get(query: ProductQuery): Promise<ProductResult>;
}
