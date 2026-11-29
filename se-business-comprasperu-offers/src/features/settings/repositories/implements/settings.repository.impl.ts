import type { Sql } from "../../../../shared/db/client";
import type { SettingsRepository } from "../settings.repository";

export class SettingsRepositoryImpl implements SettingsRepository {
  constructor(private readonly sql: Sql) {}

  async all(): Promise<Record<string, string | null>> {
    const rows = await this.sql<{ key: string; value: string | null }[]>`select key, value from sch_core.t_settings`;
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  }
}
