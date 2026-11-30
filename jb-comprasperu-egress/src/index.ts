/**
 * jb-comprasperu-egress (cada minuto): toma las MEJORES ofertas recientes (mayor descuento primero, últimas 12 h), aplica
 * las reglas del bot de la Mac y la de Christian (bajada real según el historial) y avisa por Telegram sin repetir.
 * Lo descartado no se vuelve a revisar mientras su precio no cambie (t_offers.egress_checked_price).
 * Después edita los avisos de los últimos 7 días cuya oferta se acabó.
 *
 * SEND_MODE: "dry-run" (no llama a Telegram, solo t_notification_log) o "telegram".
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
  MAX_MESSAGES_PER_RUN: string; // cupo de mensajes por vuelta (Telegram: ~20 por minuto por grupo)
  EGRESS_CANDIDATES?: string; // mejores ofertas a revisar por vuelta
  EGRESS_HOURS?: string;      // ventana de ofertas recientes
  PHOTO_PROXY_URL?: string;   // API de tiendas en Render: /foto para las tiendas de PHOTO_PROXY_HOSTS
  PHOTO_PROXY_HOSTS?: string;
  TELEGRAM_BOT_TOKEN?: string; // secreto
  TELEGRAM_CHAT_ID?: string;   // secreto
}

function telegramFor(env: Env): TelegramProvider {
  if (env.SEND_MODE === "dry-run") return new TelegramDryRunProvider();
  if (env.SEND_MODE !== "telegram") throw new Error(`SEND_MODE inválido: ${env.SEND_MODE}`);
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) throw new Error("SEND_MODE=telegram sin TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID");
  const hosts = new Set((env.PHOTO_PROXY_HOSTS ?? "").split(",").map((h) => h.trim()).filter(Boolean));
  const proxy = env.PHOTO_PROXY_URL && hosts.size ? { url: env.PHOTO_PROXY_URL, hosts } : null;
  return new TelegramProviderApi(env.TELEGRAM_BOT_TOKEN, env.TELEGRAM_CHAT_ID, proxy);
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
    ).run({
      minDiscountPct: intVar(env.MIN_DISCOUNT_PCT, 30), maxMessages: intVar(env.MAX_MESSAGES_PER_RUN, 18), maxExpiredEdits: 5,
      candidates: intVar(env.EGRESS_CANDIDATES, 100), hours: intVar(env.EGRESS_HOURS, 12),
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
    return new Response("jb-comprasperu-egress: solo corre por cron\n", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
