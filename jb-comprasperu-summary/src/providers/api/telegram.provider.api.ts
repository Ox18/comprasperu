import { ProviderError } from "../../shared/errors";
import type { TelegramProvider } from "../telegram.provider";

export class TelegramProviderApi implements TelegramProvider {
  readonly mode = "telegram" as const;

  constructor(private readonly token: string, private readonly chatId: string) {}

  async sendSummary(thread: number, photos: string[], text: string): Promise<number[]> {
    const ids: number[] = [];
    if (photos.length >= 2) {
      // Si Telegram no puede bajar alguna foto (Ripley, WebP), el álbum falla: se sigue solo con el texto.
      const album = await this.call("sendMediaGroup", {
        chat_id: this.chatId, message_thread_id: thread,
        media: photos.slice(0, 10).map((url) => ({ type: "photo", media: url })),
      }, false) as { message_id: number }[] | null;
      for (const m of album ?? []) ids.push(m.message_id);
    }
    const msg = await this.call("sendMessage", {
      chat_id: this.chatId, message_thread_id: thread, parse_mode: "HTML", text,
      link_preview_options: { is_disabled: true },
    }, true) as { message_id: number };
    ids.push(msg.message_id);
    return ids;
  }

  private async call(method: string, body: unknown, required: boolean): Promise<unknown> {
    const r = await fetch(`https://api.telegram.org/bot${this.token}/${method}`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
    const data = (await r.json().catch(() => ({}))) as { ok?: boolean; result?: unknown; description?: string };
    if (data.ok) return data.result;
    if (required) throw new ProviderError("telegram", `${method}: ${data.description ?? r.status}`, r.status);
    return null;
  }
}
