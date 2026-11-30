import type { Gate, Sql } from "../../../../shared/db/client";
import type { StoreItem } from "../../../../shared/types";
import type { CaptureRepository } from "../capture.repository";

export class CaptureRepositoryImpl implements CaptureRepository {
  constructor(private readonly sql: Sql, private readonly gate: Gate) {}

  async save(store: string, items: StoreItem[]): Promise<number> {
    if (!items.length) return 0;
    await this.gate(() => this.sql`select sch_core.capture_offers(${store}, ${this.sql.json(items as never)})`);
    return items.length;
  }
}
