/**
 * jb-comprasperu-egress (cada 2 min): toma las ofertas vistas desde su última vuelta, aplica las reglas del bot
 * (≥ 30 %, sin comida/accesorios/reacondicionados), comprueba que sea una bajada real según el historial,
 * «reserva» el aviso (idempotencia en t_offers.notified_*) y lo manda a Telegram con sus temas.
 * Después edita los avisos de los últimos 7 días cuya oferta se acabó.
 *
 * SEND_MODE: "dry-run" (por defecto: no llama a Telegram, solo t_notification_log) o "telegram" (al arrancar).
 */
import { EgressRepositoryImpl } from "./features/egress/repositories/implements/egress.repository.impl";
import { JobRunsRepositoryImpl } from "./features/egress/repositories/implements/job-runs.repository.impl";
import { NotificationLogRepositoryImpl } from "./features/egress/repositories/implements/notification-log.repository.impl";
import { OffersRepositoryImpl } from "./features/egress/repositories/implements/offers.repository.impl";
import { EgressServiceImpl } from "./features/egress/services/implements/egress.service.impl";
import { TelegramProviderApi } from "./providers/api/telegram.provider.api";
import { TelegramDryRunProvider } from "./providers/implements/telegram-dry-run.provider.impl";
import type { TelegramProvider } from "./providers/telegram.provider";
import { createDb } from "./shared/db/client";
import { intVar } from "./shared/utils/env";
import { runJob } from "./shared/utils/run-job";

export interface Env {
  HYPERDRIVE: Hyperdrive;
  SEND_MODE: string;
  MIN_DISCOUNT_PCT: string;
  MAX_NOTICES_PER_RUN: string;
  TELEGRAM_BOT_TOKEN?: string; // secreto
  TELEGRAM_CHAT_ID?: string;   // secreto
}

function telegramFor(env: Env): TelegramProvider {
  if (env.SEND_MODE === "dry-run") return new TelegramDryRunProvider();
  if (env.SEND_MODE !== "telegram") throw new Error(`SEND_MODE inválido: ${env.SEND_MODE}`);
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) throw new Error("SEND_MODE=telegram sin TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID");
  return new TelegramProviderApi(env.TELEGRAM_BOT_TOKEN, env.TELEGRAM_CHAT_ID);
}

async function run(env: Env) {
  const sql = createDb(env.HYPERDRIVE);
  const runs = new JobRunsRepositoryImpl(sql);
  try {
    await runJob("egress", runs, (runId) => new EgressServiceImpl(
      new EgressRepositoryImpl(sql),
      new OffersRepositoryImpl(sql),
      new NotificationLogRepositoryImpl(sql),
      telegramFor(env),
      (entry) => runs.crash(runId, "egress", entry),
    ).run({ minDiscountPct: intVar(env.MIN_DISCOUNT_PCT, 30), maxNotices: intVar(env.MAX_NOTICES_PER_RUN, 6), maxExpiredEdits: 5 }));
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
