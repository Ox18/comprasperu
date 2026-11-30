import type { AlertIn } from "../schemas/alerts.schema";

export interface AlertOut extends AlertIn { id: number; active: boolean; created_at: string }

export interface AlertsRepository {
  productExists(id: number): Promise<boolean>;
  create(a: AlertIn): Promise<AlertOut>;
}
