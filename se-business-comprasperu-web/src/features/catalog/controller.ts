import type { CatalogService } from "./services/catalog.service";

export class CatalogController {
  constructor(private readonly service: CatalogService) {}
  async stores(): Promise<Response> { return Response.json(await this.service.stores()); }
  async categories(): Promise<Response> { return Response.json(await this.service.categories()); }
}
