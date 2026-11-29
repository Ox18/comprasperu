import type { Sql } from "../../../../shared/db/client";
import type { JobName } from "../../../../shared/types";
import type { JobStateRepository } from "../job-state.repository";

export class JobStateRepositoryImpl implements JobStateRepository {
  constructor(private readonly sql: Sql) {}

  async saveResult(job: JobName, result: unknown): Promise<void> {
    await this.sql`insert into sch_core.t_job_state (job, last_run_at, last_result) values (${job}, now(), ${this.sql.json(result as never)})
                   on conflict (job) do update set last_run_at = now(), last_result = excluded.last_result`;
  }
}
