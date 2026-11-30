import { buildText, imageTitles, pickTop } from "../../../../shared/utils/summary-text";
import type { SummaryImageProvider } from "../../../../providers/summary-image.provider";
import type { TelegramProvider } from "../../../../providers/telegram.provider";
import type { SummaryRepository } from "../../repositories/summary.repository";
import type { SummaryResult, SummaryService } from "../summary.service";

export class SummaryServiceImpl implements SummaryService {
  constructor(private readonly repo: SummaryRepository, private readonly telegram: TelegramProvider,
              private readonly image: SummaryImageProvider | null) {}

  async run(opts: { topic: number; top: number }): Promise<SummaryResult> {
    const now = new Date();
    const since = await this.repo.since();
    const rows = await this.repo.rows(since, this.telegram.mode);
    const top = pickTop(rows, opts.top);
    let sent: number[] = [];
    let image: Uint8Array | null = null;
    if (top.length) {
      const t = imageTitles(top.length, rows.length, since, now);
      image = this.image ? await this.image.render(t.title, t.subtitle, top) : null;
      sent = await this.telegram.sendSummary(opts.topic, image, buildText(top, rows.length, since, now));
      if (this.telegram.mode === "telegram") await this.repo.markSummarized(top, now); // en dry-run no se marca nada
    }
    await this.repo.saveCut(now); // si el envío falla, se lanza antes y el próximo corte incluye este periodo
    return { offers: rows.length, top: top.length, image: image !== null,
             sent_messages: sent.length, crashes: 0 };
  }
}
