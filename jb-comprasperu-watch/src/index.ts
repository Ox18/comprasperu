/**
 * jb-comprasperu-watch (cada 30 minutos): vuelve a leer lo que no tiene precio de hoy y lo guarda con
 * capture_offers(), que arma el historial por tramos (solo cambia cuando cambia el precio).
 */
import { CaptureTargetsRepositoryImpl } from "./features/watch/repositories/implements/capture-targets.repository.impl";
import { JobRunsRepositoryImpl } from "./features/watch/repositories/implements/job-runs.repository.impl";
import { OffersRepositoryImpl } from "./features/watch/repositories/implements/offers.repository.impl";
import { WatchServiceImpl } from "./features/watch/services/implements/watch.service.impl";
import { OffersProviderApi } from "./providers/api/offers.provider.api";
import { createDb } from "./shared/db/client";
import { intVar } from "./shared/utils/env";
import { runJob } from "./shared/utils/run-job";

export interface Env {
  HYPERDRIVE: Hyperdrive;
  OFFERS_API_URL: string;   // se-business-comprasperu-offers
  OFFERS_API_KEY?: string;  // secreto
  WATCHER_TARGETS_PER_RUN: string;
  WATCH_PRODUCTS_PER_RUN: string;
  WATCH_SKIP_STORES: string; // sin /producto (HTML)
  WATCH_URL_STORES: string;  // buscan por link (Ripley, Shopify)
}

const list = (v: string | undefined) => (v ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const offersApi = (env: Env) => new OffersProviderApi({ baseUrl: env.OFFERS_API_URL, apiKey: env.OFFERS_API_KEY });

async function run(env: Env) {
  const sql = createDb(env.HYPERDRIVE);
  const runs = new JobRunsRepositoryImpl(sql);
  try {
    await runJob("watch", runs, (runId) => new WatchServiceImpl(
      new CaptureTargetsRepositoryImpl(sql),
      new OffersRepositoryImpl(sql),
      offersApi(env),
      (entry) => runs.crash(runId, "watch", entry),
    ).run({
      targetsPerRun: intVar(env.WATCHER_TARGETS_PER_RUN, 5),
      productsPerRun: intVar(env.WATCH_PRODUCTS_PER_RUN, 40),
      skipStores: list(env.WATCH_SKIP_STORES),
      urlStores: list(env.WATCH_URL_STORES),
    }));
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
