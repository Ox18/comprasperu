import type { Gate, Sql } from "../../../../shared/db/client";
import type { AlertIn } from "../../schemas/alerts.schema";
import type { AlertOut, AlertsRepository } from "../alerts.repository";

export class AlertsRepositoryImpl implements AlertsRepository {
  constructor(private readonly sql: Sql, private readonly gate: Gate) {}

  async productExists(id: number): Promise<boolean> {
    const r = await this.gate(() => this.sql`select 1 from sch_core.t_products where id = ${id}`);
    return r.length > 0;
  }

  async create(a: AlertIn): Promise<AlertOut> {
    const [row] = await this.gate(() => this.sql<AlertOut[]>`
      insert into sch_core.t_alerts (product_id, target_price, channel, contact, active, created_at)
      values (${a.product_id}, ${a.target_price}, ${a.channel}, ${a.contact}, true, now())
      returning id, product_id, target_price::float8 as target_price, channel, contact, active, created_at::text as created_at`);
    return row;
  }
}
