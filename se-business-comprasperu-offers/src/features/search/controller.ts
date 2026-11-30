import { parseSearchQuery } from "./schemas/search.schema";
import type { SearchService } from "./services/search.service";

export class SearchController {
  constructor(private readonly service: SearchService) {}

  async search(request: Request): Promise<Response> {
    return Response.json(await this.service.search(parseSearchQuery(new URL(request.url))));
  }
}
