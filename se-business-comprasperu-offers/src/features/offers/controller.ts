import { parseOffersQuery } from "./schemas/offers.schema";
import type { OffersService } from "./services/offers.service";

export class OffersController {
  constructor(private readonly service: OffersService) {}

  async list(request: Request): Promise<Response> {
    return Response.json(await this.service.list(parseOffersQuery(new URL(request.url))));
  }
}
