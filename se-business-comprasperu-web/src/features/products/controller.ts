import { HttpError } from "../../shared/errors";
import { parseProductFilters } from "./schemas/products.schema";
import type { ProductsService } from "./services/products.service";

export class ProductsController {
  constructor(private readonly service: ProductsService) {}

  async list(request: Request): Promise<Response> {
    return Response.json(await this.service.list(parseProductFilters(new URL(request.url))));
  }

  async detail(_request: Request, params: Record<string, string>): Promise<Response> {
    if (!/^\d+$/.test(params.id)) throw new HttpError(400, "id inválido");
    const p = await this.service.detail(Number(params.id));
    if (!p) throw new HttpError(404, "Producto no encontrado");
    return Response.json(p);
  }
}
