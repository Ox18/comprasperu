import { errorMessage } from "../../../../shared/errors";
import { classify, type CrashEntry } from "../../../../shared/errors/classify";
import { targetLabel, type CaptureResult, type CaptureTarget } from "../../../../shared/types";
import type { OffersProvider } from "../../../../providers/offers.provider";
import type { CaptureTargetsRepository, TakeOptions } from "../../repositories/capture-targets.repository";
import type { OffersRepository } from "../../repositories/offers.repository";
import type { IngressResult, IngressService } from "../ingress.service";

export class IngressServiceImpl implements IngressService {
  constructor(
    private readonly targets: CaptureTargetsRepository,
    private readonly offers: OffersRepository,
    private readonly offersApi: OffersProvider,
    /** Guarda cada falla en t_crash_log (tienda caída, bloqueo, Mac apagada…). */
    private readonly report: (entry: CrashEntry) => Promise<void>,
  ) {}

  private crashes = 0;

  /** Toma hasta perStore lecturas de cada tienda y las pide a la vez (de a `parallel`), así todas avanzan juntas. */
  async run(o: TakeOptions & { parallel: number }): Promise<IngressResult> {
    const taken = await this.targets.take(o);
    const results: CaptureResult[] = new Array(taken.length);
    let next = 0;
    const worker = async () => {
      while (next < taken.length) {
        const i = next++;
        results[i] = await this.capture(taken[i]);
      }
    };
    await Promise.all(Array.from({ length: Math.max(1, Math.min(o.parallel, taken.length)) }, worker));
    return { targets: taken.length, stores: new Set(taken.map((t) => t.store_slug)).size, results, crashes: this.crashes };
  }

  /** Lee la tienda y guarda. Si falla (Mac apagada, tienda caída), se anota y se sigue con la siguiente. */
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
