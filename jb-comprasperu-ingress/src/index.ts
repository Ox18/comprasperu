/**
 * jb-comprasperu-ingress (cada minuto): pide a la API de tiendas unas pocas búsquedas y las guarda con
 * capture_offers(): producto, oferta e historial si cambió.
 */
import { CaptureTargetsRepositoryImpl } from "./features/ingress/repositories/implements/capture-targets.repository.impl";
import { JobStateRepositoryImpl } from "./features/ingress/repositories/implements/job-state.repository.impl";
import { OffersRepositoryImpl } from "./features/ingress/repositories/implements/offers.repository.impl";
import { IngressServiceImpl } from "./features/ingress/services/implements/ingress.service.impl";
import { StoresProviderApi } from "./providers/api/stores.provider.api";
import { createDb } from "./shared/db/client";
import { intVar } from "./shared/utils/env";

export interface Env {
  HYPERDRIVE: Hyperdrive;
  RENDER_API_URL: string;
  MAC_API_URL: string;
  MAC_API_KEY?: string;
  INGRESS_TARGETS_PER_RUN: string;
}

async function run(env: Env) {
  const sql = createDb(env.HYPERDRIVE);
  try {
    const started = Date.now();
    const service = new IngressServiceImpl(
      new CaptureTargetsRepositoryImpl(sql),
      new OffersRepositoryImpl(sql),
      new StoresProviderApi({ renderUrl: env.RENDER_API_URL, macUrl: env.MAC_API_URL, macKey: env.MAC_API_KEY }),
    );
    const result = await service.run(intVar(env.INGRESS_TARGETS_PER_RUN, 2));
    const summary = { job: "ingress", ms: Date.now() - started, ...result };
    await new JobStateRepositoryImpl(sql).saveResult("ingress", summary);
    console.log(JSON.stringify(summary));
  } finally {
    await sql.end({ timeout: 5 });
  }
}

export default {
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(run(env));
  },
  async fetch() {
    return new Response("jb-comprasperu-ingress: solo corre por cron\n", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
