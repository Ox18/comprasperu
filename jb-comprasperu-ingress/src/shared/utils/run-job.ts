import { classify } from "../errors/classify";
import type { JobRunsRepository } from "../../features/ingress/repositories/job-runs.repository";

/** Envuelve una vuelta del job: abre su fila en t_job_runs y SIEMPRE la cierra, aunque se caiga.
 *  Una caída del job entero también queda en t_crash_log (kind = crash). Si la base no responde,
 *  no hay dónde guardar: queda en los logs de Cloudflare (console.error) y el error se relanza. */
export async function runJob<R extends { crashes?: number }>(
  job: string, runs: JobRunsRepository, work: (runId: number) => Promise<R>,
): Promise<R> {
  const started = Date.now();
  let runId: number;
  try {
    runId = await runs.start(job);
  } catch (e) {
    console.error(JSON.stringify({ job, stage: "start", kind: "bd", error: String(e) }));
    throw e;
  }
  try {
    const result = await work(runId);
    const summary = { ms: Date.now() - started, ...result };
    await runs.finish(runId, result.crashes ? "parcial" : "ok", summary);
    console.log(JSON.stringify({ job, runId, ...summary }));
    return result;
  } catch (e) {
    const err = e instanceof Error ? e : new Error(String(e));
    console.error(JSON.stringify({ job, runId, stage: "run", error: err.message, stack: err.stack }));
    try {
      const c = classify(e);
      await runs.crash(runId, job, { ...c, kind: c.kind === "bd" ? "bd" : "crash" });
      await runs.finish(runId, "error", { ms: Date.now() - started }, { message: err.message, stack: err.stack });
    } catch (e2) {
      console.error(JSON.stringify({ job, runId, stage: "finish", error: String(e2) }));
    }
    throw e;
  }
}
