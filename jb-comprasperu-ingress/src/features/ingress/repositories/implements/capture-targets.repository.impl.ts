import type { Sql } from "../../../../shared/db/client";
import type { CaptureTarget } from "../../../../shared/types";
import type { CaptureTargetsRepository, TakeOptions } from "../capture-targets.repository";

export class CaptureTargetsRepositoryImpl implements CaptureTargetsRepository {
  constructor(private readonly sql: Sql) {}

  take(o: TakeOptions): Promise<CaptureTarget[]> {
    // top = 1: primeras páginas de mayor descuento sin categoría (errores de precio). Van primero y cada topMinutes.
    return this.sql<CaptureTarget[]>`
      update sch_core.t_capture_targets t set last_run_at = now()
       where t.id in (
         select id from sch_core.t_capture_targets
          where id in (
            select id from (
              select id, last_run_at, top,
                     row_number() over (partition by store_slug order by top desc, last_run_at nulls first, id) as n
                from (select *, (filter = 'descuento' and coalesce(term, '') = '' and page <= ${o.topPages})::int as top
                        from sch_core.t_capture_targets) c
               where active
                 and (${o.runner} = '' or runner = ${o.runner})
                 and (last_run_at is null or last_run_at < now() - case when top = 1
                        then make_interval(mins => ${o.topMinutes}) else make_interval(hours => ${o.minHours}) end)
            ) x
            where n <= ${o.perStore}
            order by top desc, last_run_at nulls first, id
            limit ${o.max})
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
