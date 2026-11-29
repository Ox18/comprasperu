import type { SentMessage, TelegramMessage, TelegramProvider } from "../telegram.provider";

/** No llama a Telegram: el aviso solo queda en t_notification_log. */
export class TelegramDryRunProvider implements TelegramProvider {
  readonly mode = "dry-run" as const;

  async send(_message: TelegramMessage): Promise<SentMessage[]> {
    return [];
  }

  async edit(_message: SentMessage, _text: string): Promise<void> {}
}
