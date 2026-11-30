import { HttpError } from "../../shared/errors";
import type { ImagesService } from "./services/images.service";

export class ImagesController {
  constructor(private readonly service: ImagesService) {}

  async get(request: Request): Promise<Response> {
    const u = new URL(request.url).searchParams.get("u") ?? "";
    const img = await this.service.get(u);
    if (!img) throw new HttpError(404, "foto no disponible");
    return new Response(img.body, { headers: { "content-type": img.type, "cache-control": "public, max-age=86400" } });
  }
}
