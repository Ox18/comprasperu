import { buildText, pickTop } from "../../../../shared/utils/summary-text";
import type { TelegramProvider } from "../../../../providers/telegram.provider";
import type { SummaryRepository } from "../../repositories/summary.repository";
import type { SummaryResult, SummaryService } from "../summary.service";

export class SummaryServiceImpl implements SummaryService {
  constructor(private readonly repo: SummaryRepository, private readonly telegram: TelegramProvider) {}

  async run(opts: { topic: number; top: number }): Promise<SummaryResult> {
    const now = new Date();
    const since = await this.repo.since();
    const rows = await this.repo.rows(since, this.telegram.mode);
    const top = pickTop(rows, opts.top);
    let sent: number[] = [];
    if (top.length) {
      const photos = top.map((r) => r.image_url).filter((u) => u && /^https:\/\//.test(u));
      sent = await this.telegram.sendSummary(opts.topic, photos, buildText(top, rows.length, since, now));
    }
    await this.repo.saveCut(now); // si el envío falla, se lanza antes y el próximo corte incluye este periodo
    return { offers: rows.length, top: top.length, photos: Math.min(10, top.filter((r) => r.image_url).length),
             sent_messages: sent.length, crashes: 0 };
  }
}
