import { errorMessage } from "../../../../shared/errors";
import { classify, type CrashEntry } from "../../../../shared/errors/classify";
import { targetLabel, type CaptureResult, type CaptureTarget } from "../../../../shared/types";
import type { OffersProvider } from "../../../../providers/offers.provider";
import type { CaptureTargetsRepository } from "../../repositories/capture-targets.repository";
import type { OffersRepository } from "../../repositories/offers.repository";
import type { WatchOptions, WatchResult, WatchService } from "../watch.service";

/** Para que todo producto capturado tenga su precio del día:
 *  1) vuelve a leer los listados que no se leyeron bien en 20 h (ej.: la Mac estuvo apagada);
 *  2) pide una por una (/producto) las ofertas sin precio confirmado hoy, por prioridad (avisadas en Telegram,
 *     con descuento, vistas hace poco) y, dentro de cada una, las más atrasadas.
 *  El historial lo guarda capture_offers(): mismo precio = se alarga el tramo; precio distinto = tramo nuevo.
 *  Si una tienda falla (caída, bloqueo, Mac apagada), no se insiste con ella en esta vuelta. */
export class WatchServiceImpl implements WatchService {
  private crashes = 0;

  constructor(
    private readonly targets: CaptureTargetsRepository,
    private readonly offers: OffersRepository,
    private readonly offersApi: OffersProvider,
    /** Guarda cada falla en t_crash_log (tienda caída, bloqueo, Mac apagada…). */
    private readonly report: (entry: CrashEntry) => Promise<void>,
  ) {}

  async run(o: WatchOptions): Promise<WatchResult> {
    const taken = await this.targets.take(o.targetsPerRun, true);
    const results: CaptureResult[] = [];
    for (const t of taken) results.push(await this.capture(t));

    let checked = 0, updated = 0, gone = 0, skipped = 0;
    const byPriority: Record<string, number> = {};
    const failedStores = new Set<string>();
    for (const s of await this.offers.staleOffers(o.productsPerRun, o.skipStores, o.urlStores)) {
      if (failedStores.has(s.store_slug)) { skipped++; continue; }
      checked++;
      byPriority[s.priority] = (byPriority[s.priority] ?? 0) + 1;
      try {
        const item = await this.offersApi.product(s.store_slug, s.external_id, s.url);
        if (!item) { await this.offers.markUnavailable(s.id); gone++; continue; }
        await this.offers.capture(s.store_slug, [item]);
        updated++;
      } catch (e) {
        this.crashes++;
        failedStores.add(s.store_slug);
        await this.report(classify(e, { store: s.store_slug, target: `producto ${s.external_id}` }));
      }
    }
    return {
      targets: taken.length, results, products_checked: checked, products_updated: updated, products_gone: gone,
      products_skipped: skipped, products_by_priority: byPriority, stores_failed: [...failedStores],
      crashes: this.crashes,
      offers_without_price_today: await this.offers.countWithoutPriceToday(),
      purged_logs: await this.offers.purgeLogs(30),
    };
  }

  private async capture(t: CaptureTarget): Promise<CaptureResult> {
    const label = { target: `${t.store_slug}:${targetLabel(t)}`, runner: t.runner };
    try {
      const items = await this.offersApi.list(t);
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
