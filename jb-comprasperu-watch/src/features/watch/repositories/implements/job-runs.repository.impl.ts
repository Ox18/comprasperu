import type { Sql } from "../../../../shared/db/client";
import type { CrashEntry } from "../../../../shared/errors/classify";
import type { JobRunsRepository, RunStatus } from "../job-runs.repository";

export class JobRunsRepositoryImpl implements JobRunsRepository {
  constructor(private readonly sql: Sql) {}

  async start(job: string): Promise<number> {
    const [{ id }] = await this.sql`insert into sch_core.t_job_runs (job) values (${job}) returning id`;
    return Number(id);
  }

  async finish(runId: number, status: RunStatus, result: unknown, error?: { message: string; stack?: string }): Promise<void> {
    await this.sql`update sch_core.t_job_runs
                      set finished_at = now(), status = ${status}, result = ${this.sql.json((result ?? null) as never)},
                          error = ${error?.message ?? null}, error_stack = ${error?.stack?.slice(0, 4000) ?? null}
                    where id = ${runId}`;
  }

  async crash(runId: number | null, job: string, e: CrashEntry): Promise<void> {
    await this.sql`insert into sch_core.t_crash_log (run_id, job, store_slug, target, kind, http_status, message)
                   values (${runId}, ${job}, ${e.store ?? null}, ${e.target?.slice(0, 300) ?? null}, ${e.kind},
                           ${e.httpStatus ?? null}, ${e.message.slice(0, 2000)})`;
  }
}
