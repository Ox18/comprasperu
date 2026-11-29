import { errorMessage } from "../../../../shared/errors";
import type { CaptureResult, CaptureTarget } from "../../../../shared/types";
import type { StoresProvider } from "../../../../providers/stores.provider";
import type { CaptureTargetsRepository } from "../../repositories/capture-targets.repository";
import type { OffersRepository } from "../../repositories/offers.repository";
import type { WatchResult, WatchService } from "../watch.service";

/** Vuelve a leer lo que no se leyó bien en 20 h (ej.: la Mac estuvo apagada).
 *  Paso 4 del plan: pedirá cada producto sin precio de hoy por su id (offers.external_id). */
export class WatchServiceImpl implements WatchService {
  constructor(
    private readonly targets: CaptureTargetsRepository,
    private readonly offers: OffersRepository,
    private readonly stores: StoresProvider,
  ) {}

  async run(targetsPerRun: number): Promise<WatchResult> {
    const taken = await this.targets.take(targetsPerRun, true);
    const results: CaptureResult[] = [];
    for (const t of taken) results.push(await this.capture(t));
    return { targets: taken.length, results, offers_not_seen_48h: await this.offers.countNotSeenSince(48) };
  }

  private async capture(t: CaptureTarget): Promise<CaptureResult> {
    const label = { target: `${t.store_slug}:${t.term}`, runner: t.runner };
    try {
      const items = await this.stores.search(t);
      const summary = await this.offers.capture(t.store_slug, items);
      await this.targets.markOk(t.id, items.length);
      return { ...label, ...summary };
    } catch (e) {
      await this.targets.markError(t.id, errorMessage(e, 500));
      return { ...label, error: errorMessage(e, 200) };
    }
  }
}
