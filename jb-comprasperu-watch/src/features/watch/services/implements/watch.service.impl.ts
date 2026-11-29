import { errorMessage } from "../../../../shared/errors";
import { classify, type CrashEntry } from "../../../../shared/errors/classify";
import { targetLabel, type CaptureResult, type CaptureTarget } from "../../../../shared/types";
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
    /** Guarda cada falla en t_crash_log (tienda caída, bloqueo, Mac apagada…). */
    private readonly report: (entry: CrashEntry) => Promise<void>,
  ) {}

  private crashes = 0;

  async run(targetsPerRun: number): Promise<WatchResult> {
    const taken = await this.targets.take(targetsPerRun, true);
    const results: CaptureResult[] = [];
    for (const t of taken) results.push(await this.capture(t));
    return {
      targets: taken.length, results, crashes: this.crashes,
      offers_without_price_today: await this.offers.countWithoutPriceToday(),
      purged_logs: await this.offers.purgeLogs(30),
    };
  }

  private async capture(t: CaptureTarget): Promise<CaptureResult> {
    const label = { target: `${t.store_slug}:${targetLabel(t)}`, runner: t.runner };
    try {
      const items = await this.stores.search(t);
      const summary = await this.offers.capture(t.store_slug, items);
      await this.targets.markOk(t.id, items.length);
      return { ...label, ...summary };
    } catch (e) {
      this.crashes++;
      await this.report(classify(e, { store: t.store_slug, target: `${targetLabel(t)} [${t.runner}]` }));
      await this.targets.markError(t.id, errorMessage(e, 500));
      return { ...label, error: errorMessage(e, 200) };
    }
  }
}
