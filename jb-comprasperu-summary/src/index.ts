/**
 * jb-comprasperu-summary (cada hora): resume en el tema «Resumen del día» lo avisado desde el corte anterior: una
 * sola imagen con el top (grilla con el marco de Compras Perú, la arma la API de tiendas) y el texto con los links.
 * Una oferta que ya salió en un resumen no vuelve a salir, salvo que baje ≥ 5 %.
 * SEND_MODE: "dry-run" (por defecto) o "telegram" (al arrancar).
 */
import { JobRunsRepositoryImpl } from "./features/summary/repositories/implements/job-runs.repository.impl";
import { SummaryRepositoryImpl } from "./features/summary/repositories/implements/summary.repository.impl";
import { SummaryServiceImpl } from "./features/summary/services/implements/summary.service.impl";
import { SummaryImageProviderApi } from "./providers/api/summary-image.provider.api";
import { TelegramProviderApi } from "./providers/api/telegram.provider.api";
import { TelegramDryRunProvider } from "./providers/implements/telegram-dry-run.provider.impl";
import type { TelegramProvider } from "./providers/telegram.provider";
import { createDb } from "./shared/db/client";
import { intVar } from "./shared/utils/env";
import { runJob } from "./shared/utils/run-job";

export interface Env {
  HYPERDRIVE: Hyperdrive;
  SEND_MODE: string;
  SUMMARY_TOPIC: string;
  TOP: string;
  STORES_API_URL?: string;     // API de tiendas en Render: arma la imagen del resumen
  STORES_API_KEY?: string;     // secreto
  TELEGRAM_BOT_TOKEN?: string; // secreto
  TELEGRAM_CHAT_ID?: string;   // secreto
}

function telegramFor(env: Env): TelegramProvider {
  if (env.SEND_MODE === "dry-run") return new TelegramDryRunProvider();
  if (env.SEND_MODE !== "telegram") throw new Error(`SEND_MODE inválido: ${env.SEND_MODE}`);
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) throw new Error("SEND_MODE=telegram sin TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID");
  return new TelegramProviderApi(env.TELEGRAM_BOT_TOKEN, env.TELEGRAM_CHAT_ID);
}

function imageFor(env: Env) {
  return env.STORES_API_URL && env.STORES_API_KEY ? new SummaryImageProviderApi(env.STORES_API_URL, env.STORES_API_KEY) : null;
}

async function run(env: Env) {
  const sql = createDb(env.HYPERDRIVE);
  const runs = new JobRunsRepositoryImpl(sql);
  try {
    await runJob("summary", runs, () => new SummaryServiceImpl(new SummaryRepositoryImpl(sql), telegramFor(env), imageFor(env))
      .run({ topic: intVar(env.SUMMARY_TOPIC, 7), top: intVar(env.TOP, 10) }));
  } finally {
    await sql.end({ timeout: 5 });
  }
}

export default {
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(run(env).catch(() => undefined));
  },
  async fetch() {
    return new Response("jb-comprasperu-summary: solo corre por cron\n", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
