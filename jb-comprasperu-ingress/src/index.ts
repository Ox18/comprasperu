/**
 * jb-comprasperu-ingress (cada minuto): toma hasta 2 lecturas de CADA tienda (tienda + filtro + página o categoría) y
 * las pide a la vez a la API Offers, así todas las tiendas avanzan juntas. Una misma página no se repite antes de
 * INGRESS_MIN_HOURS. Guarda con capture_offers() (historial por tramos).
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
  INGRESS_TARGETS_PER_RUN: string; // tope por vuelta (≤ 45: el plan gratis permite 50 llamadas)
  INGRESS_PER_STORE: string;       // lecturas por tienda en cada vuelta
  INGRESS_MIN_HOURS: string;       // horas antes de volver a leer la misma página
  INGRESS_TOP_PAGES: string;       // primeras páginas de mayor descuento que van primero (errores de precio)
  INGRESS_TOP_MINUTES: string;     // cada cuántos minutos se releen esas páginas
  INGRESS_PARALLEL: string;        // lecturas a la vez
  INGRESS_RUNNER?: string;         // "render" (Cloudflare) o "mac" (en la Mac); vacío = todas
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
    ).run({
      max: intVar(env.INGRESS_TARGETS_PER_RUN, 40),
      perStore: intVar(env.INGRESS_PER_STORE, 1),
      minHours: intVar(env.INGRESS_MIN_HOURS, 1),
      topPages: intVar(env.INGRESS_TOP_PAGES, 3),
      topMinutes: intVar(env.INGRESS_TOP_MINUTES, 20),
      parallel: intVar(env.INGRESS_PARALLEL, 6),
      runner: env.INGRESS_RUNNER ?? "",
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
    return new Response("jb-comprasperu-ingress: solo corre por cron\n", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
