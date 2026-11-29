import type { TelegramProvider } from "../telegram.provider";

/** No llama a Telegram: el resumen solo queda en t_job_runs. */
export class TelegramDryRunProvider implements TelegramProvider {
  readonly mode = "dry-run" as const;

  async sendSummary(): Promise<number[]> {
    return [];
  }
}
