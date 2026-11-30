import type { OffersProvider } from "../../../../providers/offers.provider";
import type { StoreReport } from "../../../../shared/types";
import type { CaptureRepository } from "../../repositories/capture.repository";
import type { LiveSearchService } from "../live-search.service";

/** Minutos que una búsqueda se considera fresca (no se vuelve a preguntar a las tiendas). */
const FRESH_MINUTES = 30;
const PER_STORE = 24;

export class LiveSearchServiceImpl implements LiveSearchService {
  private readonly last = new Map<string, number>();
  private readonly running = new Map<string, Promise<StoreReport[]>>();
  private saving: Promise<unknown> = Promise.resolve(); // se guarda de a una tienda: dos con el mismo producto nuevo chocarían

  constructor(private readonly offers: OffersProvider, private readonly capture: CaptureRepository,
              private readonly stores: string[]) {}

  async search(raw: string): Promise<StoreReport[] | null> {
    const term = raw.toLowerCase().split(/\s+/).filter(Boolean).join(" ");
    if (!term || !this.stores.length) return null;
    if (Date.now() - (this.last.get(term) ?? 0) < FRESH_MINUTES * 60_000) return null;
    let task = this.running.get(term); // la misma búsqueda en curso se espera, no se repite
    if (!task) {
      task = this.run(term).finally(() => this.running.delete(term));
      this.running.set(term, task);
    }
    return task;
  }

  private async run(term: string): Promise<StoreReport[]> {
    const report = await Promise.all(this.stores.map((s) => this.one(s, term)));
    this.last.set(term, Date.now());
    if (this.last.size > 5000) this.last.clear();
    return report.filter((r): r is StoreReport => r !== null);
  }

  /** Una tienda caída o lenta no frena al resto. Las tiendas sin buscador no salen en el reporte. */
  private async one(store: string, term: string): Promise<StoreReport | null> {
    try {
      const r = await this.offers.search(store, term, PER_STORE);
      if (!r.supported) return null;
      const save = this.saving.then(() => this.capture.save(store, r.items));
      this.saving = save.catch(() => undefined);
      return { store, products: await save, error: "" };
    } catch (e) {
      return { store, products: 0, error: (e instanceof Error ? e.message : String(e)).slice(0, 200) };
    }
  }
}
