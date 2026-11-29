/**
 * jb-comprasperu-watch (7, 11, 15 y 19 h de Lima): vuelve a leer lo que no tiene precio reciente y lo guarda con
 * capture_offers(), para que todo producto tenga su precio del día.
 */
import { CaptureTargetsRepositoryImpl } from "./features/watch/repositories/implements/capture-targets.repository.impl";
import { JobRunsRepositoryImpl } from "./features/watch/repositories/implements/job-runs.repository.impl";
import { OffersRepositoryImpl } from "./features/watch/repositories/implements/offers.repository.impl";
import { WatchServiceImpl } from "./features/watch/services/implements/watch.service.impl";
import { StoresProviderApi } from "./providers/api/stores.provider.api";
import { createDb } from "./shared/db/client";
import { intVar } from "./shared/utils/env";
import { runJob } from "./shared/utils/run-job";

export interface Env {
  HYPERDRIVE: Hyperdrive;
  RENDER_API_URL: string;
  MAC_API_URL: string;
  MAC_API_KEY?: string;
  WATCHER_TARGETS_PER_RUN: string;
}

async function run(env: Env) {
  const sql = createDb(env.HYPERDRIVE);
  const runs = new JobRunsRepositoryImpl(sql);
  try {
    await runJob("watch", runs, (runId) => new WatchServiceImpl(
      new CaptureTargetsRepositoryImpl(sql),
      new OffersRepositoryImpl(sql),
      new StoresProviderApi({ renderUrl: env.RENDER_API_URL, macUrl: env.MAC_API_URL, macKey: env.MAC_API_KEY }),
      (entry) => runs.crash(runId, "watch", entry),
    ).run(intVar(env.WATCHER_TARGETS_PER_RUN, 10)));
  } finally {
    await sql.end({ timeout: 5 });
  }
}

export default {
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    // Cualquier caída ya quedó en t_job_runs / t_crash_log (o en los logs si la base no respondía).
    ctx.waitUntil(run(env).catch(() => undefined));
  },
  async fetch() {
    return new Response("jb-comprasperu-watch: solo corre por cron\n", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
