/**
 * jb-comprasperu-egress (cada 2 min): toma las ofertas vistas desde su última vuelta, «reserva» el aviso con
 * UPDATE ... RETURNING (idempotencia en offers.notified_*) y lo registra en notification_log.
 * Todavía NO llama a Telegram: solo existe el proveedor dry-run.
 */
import { EgressRepositoryImpl } from "./features/egress/repositories/implements/egress.repository.impl";
import { JobStateRepositoryImpl } from "./features/egress/repositories/implements/job-state.repository.impl";
import { NotificationLogRepositoryImpl } from "./features/egress/repositories/implements/notification-log.repository.impl";
import { OffersRepositoryImpl } from "./features/egress/repositories/implements/offers.repository.impl";
import { EgressServiceImpl } from "./features/egress/services/implements/egress.service.impl";
import { TelegramDryRunProvider } from "./providers/implements/telegram-dry-run.provider.impl";
import { createDb } from "./shared/db/client";
import { intVar } from "./shared/utils/env";

export interface Env {
  HYPERDRIVE: Hyperdrive;
  SEND_MODE: string;
  MIN_DISCOUNT_PCT: string;
}

async function run(env: Env) {
  if (env.SEND_MODE !== "dry-run") throw new Error(`SEND_MODE=${env.SEND_MODE}: el envío real aún no existe`);
  const sql = createDb(env.HYPERDRIVE);
  try {
    const started = Date.now();
    const service = new EgressServiceImpl(
      new EgressRepositoryImpl(sql),
      new OffersRepositoryImpl(sql),
      new NotificationLogRepositoryImpl(sql),
      new TelegramDryRunProvider(),
    );
    const result = await service.run(intVar(env.MIN_DISCOUNT_PCT, 30));
    const summary = { job: "egress", ms: Date.now() - started, ...result };
    await new JobStateRepositoryImpl(sql).saveResult("egress", summary);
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
    return new Response("jb-comprasperu-egress: solo corre por cron\n", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
