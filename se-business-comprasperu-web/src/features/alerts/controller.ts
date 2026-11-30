import { HttpError } from "../../shared/errors";
import { parseAlert } from "./schemas/alerts.schema";
import type { AlertsService } from "./services/alerts.service";

export class AlertsController {
  constructor(private readonly service: AlertsService) {}

  async create(request: Request): Promise<Response> {
    const body = await request.json().catch(() => { throw new HttpError(400, "JSON inválido"); });
    return Response.json(await this.service.create(parseAlert(body)), { status: 201 });
  }
}
