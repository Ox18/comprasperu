/**
 * jb-comprasperu-ingress (cada minuto): pide a la API Offers unas pocas páginas filtradas (tienda + filtro + página,
 * con categoría si la tienda la necesita) y las guarda con capture_offers(): producto, oferta e historial si cambió.
 */
import { CaptureTargetsRepositoryImpl } from "./features/ingress/repositories/implements/capture-targets.repository.impl";
import { JobRunsRepositoryImpl } from "./features/ingress/repositories/implements/job-runs.repository.impl";
import { OffersRepositoryImpl } from "./features/ingress/repositories/implements/offers.repository.impl";
import { IngressServiceImpl } from "./features/ingress/services/implements/ingress.service.impl";
import { OffersProviderApi } from "./providers/api/offers.provider.api";
import { createDb } from "./shared/db/client";
import { intVar } from "./shared/utils/env";
import { runJob } from "./shared/utils/run-job";

export interface Env {
  HYPERDRIVE: Hyperdrive;
  OFFERS_API_URL: string;   // se-business-comprasperu-offers
  OFFERS_API_KEY?: string;  // secreto
  INGRESS_TARGETS_PER_RUN: string;
}

const offersApi = (env: Env) => new OffersProviderApi({ baseUrl: env.OFFERS_API_URL, apiKey: env.OFFERS_API_KEY });

async function run(env: Env) {
  const sql = createDb(env.HYPERDRIVE);
  const runs = new JobRunsRepositoryImpl(sql);
  try {
    await runJob("ingress", runs, (runId) => new IngressServiceImpl(
      new CaptureTargetsRepositoryImpl(sql),
      new OffersRepositoryImpl(sql),
      offersApi(env),
      (entry) => runs.crash(runId, "ingress", entry),
    ).run(intVar(env.INGRESS_TARGETS_PER_RUN, 2)));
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
    return new Response("jb-comprasperu-ingress: solo corre por cron\n", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
