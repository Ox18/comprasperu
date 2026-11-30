import { errorMessage, ProviderError } from "../../../../shared/errors";
import type { CrashEntry } from "../../../../shared/errors/classify";
import { expiredText, formatDeal } from "../../../../shared/utils/message";
import { realDiscount } from "../../../../shared/utils/real-discount";
import { isPriceError, skipReason } from "../../../../shared/utils/rules";
import { topicsFor } from "../../../../shared/utils/topics";
import type { SentMessage, TelegramProvider } from "../../../../providers/telegram.provider";
import type { EgressRepository } from "../../repositories/egress.repository";
import type { NotificationLogRepository } from "../../repositories/notification-log.repository";
import type { OffersRepository } from "../../repositories/offers.repository";
import type { EgressOptions, EgressResult, EgressService } from "../egress.service";

export class EgressServiceImpl implements EgressService {
  constructor(
    private readonly egress: EgressRepository,
    private readonly offers: OffersRepository,
    private readonly log: NotificationLogRepository,
    private readonly telegram: TelegramProvider,
    /** Guarda cada falla en t_crash_log. */
    private readonly report: (entry: CrashEntry) => Promise<void>,
  ) {}

  async run(opts: EgressOptions): Promise<EgressResult> {
    const r: EgressResult = { candidates: 0, processed: 0, notified: 0, already_notified: 0, below_min_pct: 0,
                              skipped_rules: 0, fake_discount: 0, expired_edited: 0, crashes: 0, released: 0, no_photo: 0 };
    const candidates = await this.egress.candidates(opts.minDiscountPct, opts.candidates, opts.hours);
    r.candidates = candidates.length;
    const processed: number[] = [];
    const checked: number[] = []; // descartadas: no se revisan otra vez mientras su precio no cambie

    let budget = opts.maxMessages; // mensajes que Telegram admite por minuto en el grupo (con margen)
    let throttled = false;
    for (const c of candidates) {
      if (throttled || budget <= 0) break; // el resto va en la siguiente vuelta (siguen siendo candidatas)
      processed.push(c.id);
      // 1) Descuento de la tienda (contra su «precio antes»).
      if (c.pct < opts.minDiscountPct) { r.below_min_pct++; checked.push(c.id); continue; }
      // 2) Mismas reglas que el bot: sin comida, accesorios, reacondicionados ni «antes» muy bajo.
      if (skipReason(c)) { r.skipped_rules++; checked.push(c.id); continue; }
      // 3) ¿Bajada real según el historial? (40 → 80 → 40 no es descuento)
      const real = realDiscount(c);
      if (!real.notify) { r.fake_discount++; checked.push(c.id); continue; }
      const threads = topicsFor(Number(c.price), Number(c.list_price));
      if (threads.length > budget) { processed.pop(); break; } // no cabe entero en esta vuelta
      // 4) Idempotencia: primera vez o el precio bajó ≥ 5 % desde el último aviso.
      //    En modo prueba solo se consulta: marcar la oferta haría que el envío real de después no la avise.
      const dryRun = this.telegram.mode === "dry-run";
      const claim = dryRun ? await this.offers.wouldNotify(c.id) : await this.offers.claimNotification(c.id);
      if (!claim.ok) { r.already_notified++; checked.push(c.id); continue; }

      const text = formatDeal(c, isPriceError(c), { realPct: real.realPct, usual: c.usual_price, previous: claim.previous });
      let ok = true, error: string | null = null, messages: SentMessage[] = [];
      try {
        messages = await this.telegram.send({ text, imageUrl: c.image_url, linkUrl: c.url, threads });
      } catch (e) {
        ok = false; error = errorMessage(e);
        if (e instanceof ProviderError && e.status === 429) throttled = true; // Telegram pidió esperar
        else { r.crashes++; await this.report({ kind: "telegram", message: errorMessage(e, 2000), store: c.store_slug, target: `oferta ${c.id}` }); }
      }
      budget -= Math.max(messages.length, 1);
      if (ok && messages.length === 0 && !dryRun && claim.undo) {
        // La foto no salió: sin foto no se avisa. Se deja como estaba y no se reintenta hasta que cambie el precio.
        await this.offers.releaseClaim(c.id, claim.undo);
        checked.push(c.id);
        r.no_photo++;
        continue;
      }
      if (!ok && messages.length === 0 && !dryRun && claim.undo) {
        await this.offers.releaseClaim(c.id, claim.undo); // no salió: se intenta en la siguiente vuelta
        r.released++;
        continue;
      }
      await this.log.insert({
        offerId: c.id, price: c.price, listPrice: c.list_price, pct: c.pct, topics: threads.map(String),
        mode: this.telegram.mode, ok, error, messages, usualPrice: c.usual_price, minPrice: c.min_price,
        historyDays: c.history_days, realPct: real.realPct,
        reason: real.reason as Exclude<typeof real.reason, "descuento_falso">, message: text,
      });
      r.notified++;
    }
    if (this.telegram.mode !== "dry-run") await this.egress.markChecked(checked); // en prueba no se marca nada
    r.processed = processed.length;

    // 5) Avisos que dejaron de valer: se editan en Telegram («ya no está en oferta»), con lo que quede del cupo.
    const edits = throttled ? 0 : Math.min(opts.maxExpiredEdits, Math.max(0, budget));
    for (const n of edits ? await this.egress.expiredNotices(edits) : []) {
      try {
        for (const m of n.messages) await this.telegram.edit({ ...m, kind: m.kind ?? "photo" }, expiredText(n.message ?? n.title, n.price, n.in_stock));
        await this.egress.markExpired(n.log_id);
        r.expired_edited++;
      } catch (e) {
        r.crashes++;
        await this.report({ kind: "telegram", message: `editar aviso ${n.log_id}: ${errorMessage(e, 1900)}` });
        await this.egress.markExpired(n.log_id); // no reintentar para siempre (p. ej. mensaje borrado)
      }
    }
    return r;
  }
}
