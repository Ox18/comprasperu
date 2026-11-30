import { HttpError } from "../../../../shared/errors";
import type { AlertOut, AlertsRepository } from "../../repositories/alerts.repository";
import type { AlertIn } from "../../schemas/alerts.schema";
import type { AlertsService } from "../alerts.service";

export class AlertsServiceImpl implements AlertsService {
  constructor(private readonly repo: AlertsRepository) {}

  async create(a: AlertIn): Promise<AlertOut> {
    if (!(await this.repo.productExists(a.product_id))) throw new HttpError(404, "Producto no encontrado");
    return this.repo.create(a);
  }
}
