import type { Sql } from "../../../../shared/db/client";
import type { CaptureTarget } from "../../../../shared/types";
import type { CaptureTargetsRepository } from "../capture-targets.repository";

export class CaptureTargetsRepositoryImpl implements CaptureTargetsRepository {
  constructor(private readonly sql: Sql) {}

  take(n: number, onlyStale: boolean): Promise<CaptureTarget[]> {
    return this.sql<CaptureTarget[]>`
      update sch_core.t_capture_targets t set last_run_at = now()
       where t.id in (
         select id from sch_core.t_capture_targets
          where active
            and (${!onlyStale} or last_ok_at is null or last_ok_at < now() - interval '20 hours')
          order by last_run_at nulls first, id
          limit ${n}
          for update skip locked)
      returning t.id, t.store_slug, t.term, t.filter, t.page, t.runner`;
  }

  async markOk(id: number, count: number): Promise<void> {
    await this.sql`update sch_core.t_capture_targets set last_ok_at = now(), last_count = ${count}, last_error = null
                   where id = ${id}`;
  }

  async markError(id: number, message: string): Promise<void> {
    await this.sql`update sch_core.t_capture_targets set last_error = ${message.slice(0, 500)} where id = ${id}`;
  }
}
