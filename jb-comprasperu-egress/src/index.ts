/**
 * jb-comprasperu-egress (cada 2 min): toma las ofertas vistas desde su última vuelta, «reserva» el aviso con
 * UPDATE ... RETURNING (idempotencia en t_offers.notified_*) y lo registra en t_notification_log.
 * Todavía NO llama a Telegram: solo existe el proveedor dry-run.
 */
import { EgressRepositoryImpl } from "./features/egress/repositories/implements/egress.repository.impl";
import { JobRunsRepositoryImpl } from "./features/egress/repositories/implements/job-runs.repository.impl";
import { NotificationLogRepositoryImpl } from "./features/egress/repositories/implements/notification-log.repository.impl";
import { OffersRepositoryImpl } from "./features/egress/repositories/implements/offers.repository.impl";
import { EgressServiceImpl } from "./features/egress/services/implements/egress.service.impl";
import { TelegramDryRunProvider } from "./providers/implements/telegram-dry-run.provider.impl";
import { createDb } from "./shared/db/client";
import { intVar } from "./shared/utils/env";
import { runJob } from "./shared/utils/run-job";

export interface Env {
  HYPERDRIVE: Hyperdrive;
  SEND_MODE: string;
  MIN_DISCOUNT_PCT: string;
}

async function run(env: Env) {
  const sql = createDb(env.HYPERDRIVE);
  const runs = new JobRunsRepositoryImpl(sql);
  try {
    await runJob("egress", runs, (runId) => {
      if (env.SEND_MODE !== "dry-run") throw new Error(`SEND_MODE=${env.SEND_MODE}: el envío real aún no existe`);
      return new EgressServiceImpl(
        new EgressRepositoryImpl(sql),
        new OffersRepositoryImpl(sql),
        new NotificationLogRepositoryImpl(sql),
        new TelegramDryRunProvider(),
        (entry) => runs.crash(runId, "egress", entry),
      ).run(intVar(env.MIN_DISCOUNT_PCT, 30));
    });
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
    return new Response("jb-comprasperu-egress: solo corre por cron\n", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
