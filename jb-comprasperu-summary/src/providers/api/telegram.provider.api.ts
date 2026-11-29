import { ProviderError } from "../../shared/errors";
import type { TelegramProvider } from "../telegram.provider";

export class TelegramProviderApi implements TelegramProvider {
  readonly mode = "telegram" as const;

  constructor(private readonly token: string, private readonly chatId: string) {}

  async sendSummary(thread: number, image: Uint8Array | null, text: string): Promise<number[]> {
    const ids: number[] = [];
    if (image) {
      const form = new FormData();
      form.set("chat_id", this.chatId);
      form.set("message_thread_id", String(thread));
      form.set("photo", new Blob([image], { type: "image/png" }), "resumen.png");
      const photo = await this.call("sendPhoto", form, false) as { message_id: number } | null;
      if (photo) ids.push(photo.message_id);
    }
    const msg = await this.call("sendMessage", {
      chat_id: this.chatId, message_thread_id: thread, parse_mode: "HTML", text,
      link_preview_options: { is_disabled: true },
    }, true) as { message_id: number };
    ids.push(msg.message_id);
    return ids;
  }

  private async call(method: string, body: FormData | object, required: boolean): Promise<unknown> {
    const form = body instanceof FormData;
    const r = await fetch(`https://api.telegram.org/bot${this.token}/${method}`, {
      method: "POST", headers: form ? undefined : { "content-type": "application/json" },
      body: form ? body : JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
    const data = (await r.json().catch(() => ({}))) as { ok?: boolean; result?: unknown; description?: string };
    if (data.ok) return data.result;
    if (required) throw new ProviderError("telegram", `${method}: ${data.description ?? r.status}`, r.status);
    return null;
  }
}
