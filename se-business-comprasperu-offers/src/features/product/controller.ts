import { parseProductQuery } from "./schemas/product.schema";
import type { ProductService } from "./services/product.service";

export class ProductController {
  constructor(private readonly service: ProductService) {}

  async get(request: Request): Promise<Response> {
    const result = await this.service.get(parseProductQuery(new URL(request.url)));
    return Response.json(result, { status: result.item ? 200 : 404 });
  }
}
