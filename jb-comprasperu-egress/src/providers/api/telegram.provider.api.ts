import { ProviderError } from "../../shared/errors";
import type { SentMessage, TelegramMessage, TelegramProvider } from "../telegram.provider";

/** Bot API de Telegram. Foto por link; si Telegram no puede bajarla (Ripley 403, WebP de Falabella),
 *  manda el texto con vista previa del link. Una pausa entre mensajes para no pasar el límite del grupo. */
export class TelegramProviderApi implements TelegramProvider {
  readonly mode = "telegram" as const;

  private last = 0;
  constructor(private readonly token: string, private readonly chatId: string, private readonly pauseMs = 3000) {}

  /** Un mensaje cada pauseMs en toda la vuelta (Telegram: ~20 por minuto por grupo), no en ráfagas. */
  private async pace(): Promise<void> {
    const wait = this.last + this.pauseMs - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    this.last = Date.now();
  }

  async send(m: TelegramMessage): Promise<SentMessage[]> {
    const sent: SentMessage[] = [];
    for (const thread of m.threads) {
      await this.pace();
      const base = { chat_id: this.chatId, parse_mode: "HTML", message_thread_id: thread };
      try {
        let res = m.imageUrl ? await this.call("sendPhoto", { ...base, photo: m.imageUrl, caption: m.text }, false) : null;
        let kind: SentMessage["kind"] = "photo";
        if (!res) {
          res = await this.call("sendMessage", { ...base, text: m.text, link_preview_options: { url: m.linkUrl } }, true);
          kind = "text";
        }
        sent.push({ topic: String(thread), chat_id: this.chatId, message_id: res!.message_id, kind });
      } catch (e) {
        if (sent.length) break; // ya salió al menos a su tema principal: queda avisado (las copias faltantes se pierden)
        throw e;
      }
    }
    return sent;
  }

  async edit(msg: SentMessage, text: string): Promise<void> {
    await this.pace();
    const base = { chat_id: msg.chat_id, message_id: msg.message_id, parse_mode: "HTML" };
    if (msg.kind === "photo") await this.call("editMessageCaption", { ...base, caption: text }, true);
    else await this.call("editMessageText", { ...base, text }, true);
  }

  private async call(method: string, body: unknown, required: boolean): Promise<{ message_id: number } | null> {
    const r = await fetch(`https://api.telegram.org/bot${this.token}/${method}`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    const data = (await r.json().catch(() => ({}))) as { ok?: boolean; result?: { message_id: number }; description?: string };
    if (data.ok) return data.result ?? null;
    if (required) throw new ProviderError("telegram", `${method}: ${data.description ?? r.status}`, r.status);
    return null;
  }
}
