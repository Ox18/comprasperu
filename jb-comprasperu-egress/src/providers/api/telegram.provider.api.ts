import { ProviderError } from "../../shared/errors";
import type { SentMessage, TelegramMessage, TelegramProvider } from "../telegram.provider";

/** Bot API de Telegram. Foto por link; las tiendas que no dejan a Telegram bajar sus fotos (Sodimac, Tottus, The North
 *  Face, Guess) van por /foto de la API de tiendas en Render. Si la foto no sale, el aviso NO se manda (devuelve []).
 *  Sin foto en la oferta, va el texto. Una pausa entre mensajes para no pasar el límite del grupo. */
export class TelegramProviderApi implements TelegramProvider {
  readonly mode = "telegram" as const;

  private last = 0;
  constructor(private readonly token: string, private readonly chatId: string,
              private readonly photoProxy: { url: string; hosts: Set<string> } | null = null,
              private readonly pauseMs = 3000) {}

  /** Link que Telegram sí puede bajar. */
  private photoUrl(url: string): string {
    if (!this.photoProxy) return url;
    let host = "";
    try { host = new URL(url).hostname; } catch { return url; }
    return this.photoProxy.hosts.has(host) ? `${this.photoProxy.url.replace(/\/$/, "")}/foto?url=${encodeURIComponent(url)}` : url;
  }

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
        let res: { message_id: number } | null;
        let kind: SentMessage["kind"] = "photo";
        if (m.imageUrl) {
          res = await this.call("sendPhoto", { ...base, photo: this.photoUrl(m.imageUrl), caption: m.text }, false);
          if (!res) break; // la foto no salió: sin foto no se avisa (o no se copia a este tema)
        } else {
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
    if (required || r.status === 429) // 429: Telegram pidió esperar, no es una foto mala
 throw new ProviderError("telegram", `${method}: ${data.description ?? r.status}`, r.status);
    return null;
  }
}
