import type { Sql } from "../../../../shared/db/client";
import type { StoreItem } from "../../../../shared/types";
import type { CaptureRepository } from "../capture.repository";

export class CaptureRepositoryImpl implements CaptureRepository {
  constructor(private readonly sql: Sql) {}

  async save(store: string, items: StoreItem[]): Promise<number> {
    if (!items.length) return 0;
    await this.sql`select sch_core.capture_offers(${store}, ${this.sql.json(items as never)})`;
    return items.length;
  }
}
