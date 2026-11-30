import type { AlertOut } from "../repositories/alerts.repository";
import type { AlertIn } from "../schemas/alerts.schema";

export interface AlertsService {
  create(a: AlertIn): Promise<AlertOut>;
}
