import { HttpError } from "../../shared/errors";
import type { MissedReason } from "./repositories/missed.repository";
import { REASONS, type MissedService } from "./services/missed.service";

export class MissedController {
  constructor(private readonly service: MissedService) {}

  async list(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const raw = url.searchParams.get("motivo") || null;
    if (raw && !REASONS.includes(raw as MissedReason)) throw new HttpError(400, `motivo debe ser uno de: ${REASONS.join(", ")}`);
    const page = Math.max(1, Math.min(200, Number(url.searchParams.get("page")) || 1));
    const size = Math.max(1, Math.min(60, Number(url.searchParams.get("size")) || 24));
    return Response.json(await this.service.list(raw as MissedReason | null, page, size));
  }
}
