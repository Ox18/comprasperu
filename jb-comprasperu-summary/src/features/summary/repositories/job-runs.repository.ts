import type { CrashEntry } from "../../../shared/errors/classify";

export type RunStatus = "ok" | "parcial" | "error";

/** Bitácora de ejecuciones (t_job_runs) y de fallas (t_crash_log). */
export interface JobRunsRepository {
  start(job: string): Promise<number>;
  finish(runId: number, status: RunStatus, result: unknown, error?: { message: string; stack?: string }): Promise<void>;
  crash(runId: number | null, job: string, entry: CrashEntry): Promise<void>;
}
