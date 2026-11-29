import type { SentMessage, TelegramMessage, TelegramProvider } from "../telegram.provider";

/** No llama a Telegram: el aviso solo queda en t_notification_log. El envío real se agrega en el paso 6. */
export class TelegramDryRunProvider implements TelegramProvider {
  readonly mode = "dry-run" as const;

  async send(_message: TelegramMessage): Promise<SentMessage[]> {
    return [];
  }
}
