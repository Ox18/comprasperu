import { errorMessage } from "../../../../shared/errors";
import type { CrashEntry } from "../../../../shared/errors/classify";
import { realDiscount } from "../../../../shared/utils/real-discount";
import { topicsFor } from "../../../../shared/utils/topics";
import type { SentMessage, TelegramProvider } from "../../../../providers/telegram.provider";
import type { EgressRepository } from "../../repositories/egress.repository";
import type { NotificationLogRepository } from "../../repositories/notification-log.repository";
import type { OffersRepository } from "../../repositories/offers.repository";
import type { EgressResult, EgressService } from "../egress.service";

export class EgressServiceImpl implements EgressService {
  constructor(
    private readonly egress: EgressRepository,
    private readonly offers: OffersRepository,
    private readonly log: NotificationLogRepository,
    private readonly telegram: TelegramProvider,
    /** Guarda cada falla en t_crash_log. */
    private readonly report: (entry: CrashEntry) => Promise<void>,
  ) {}

  async run(minDiscountPct: number): Promise<EgressResult> {
    const candidates = await this.egress.candidates();
    let notified = 0, already = 0, below = 0, fake = 0, crashes = 0;

    for (const c of candidates) {
      // 1) Descuento de la tienda (contra su «precio antes»).
      if (c.pct < minDiscountPct) { below++; continue; }
      // 2) ¿Es una bajada real según el historial? (40 → 80 → 40 no es descuento)
      const real = realDiscount(c);
      if (!real.notify) { fake++; continue; }
      // 3) Idempotencia: primera vez o el precio bajó ≥ 5 % desde el último aviso. Si no gana, no se avisa.
      if (!(await this.offers.claimNotification(c.id))) { already++; continue; }

      const topics = topicsFor(Number(c.price), c.pct);
      let ok = true, error: string | null = null, messages: SentMessage[] = [];
      try {
        messages = await this.telegram.send({ text: `${c.title} — S/ ${c.price} (-${c.pct}%)`, topics });
      } catch (e) {
        ok = false; error = errorMessage(e); crashes++;
        await this.report({ kind: "telegram", message: errorMessage(e, 2000), store: c.store_slug, target: `oferta ${c.id}` });
      }
      await this.log.insert({
        offerId: c.id, price: c.price, listPrice: c.list_price, pct: c.pct, topics, mode: this.telegram.mode,
        ok, error, messages, usualPrice: c.usual_price, minPrice: c.min_price, historyDays: c.history_days,
        realPct: real.realPct, reason: real.reason as Exclude<typeof real.reason, "descuento_falso">,
      });
      notified++;
    }

    await this.egress.advanceCursor(candidates.map((c) => c.id));
    return { candidates: candidates.length, notified, already_notified: already, below_min_pct: below,
             fake_discount: fake, crashes };
  }
}
