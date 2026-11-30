import type { ProductDetail, ProductPage } from "../../../shared/types";
import type { ProductFilters } from "../schemas/products.schema";

export interface ProductsService {
  list(f: ProductFilters): Promise<ProductPage>;
  detail(id: number): Promise<ProductDetail | null>;
}
