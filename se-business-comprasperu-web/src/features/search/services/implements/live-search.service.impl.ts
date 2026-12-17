import type { OffersProvider } from "../../../../providers/offers.provider";
import type { LiveItem, StoreReport } from "../../../../shared/types";
import { withTimeout } from "../../../../shared/utils/timeout";
import type { CaptureRepository } from "../../repositories/capture.repository";
import type { LiveSearchService } from "../live-search.service";

/** Minutos que una búsqueda se considera fresca (no se vuelve a preguntar a las tiendas). */
const FRESH_MINUTES = 30;
/** Pasado este tiempo ya no se muestra lo recordado en memoria, aunque no haya nada más nuevo. */
const MAX_AGE_MINUTES = 24 * 60;
const PER_STORE = 24;
/** Búsquedas que se recuerdan en memoria (cada una pesa unos 200 KB como mucho). */
const MAX_TERMS = 100;
const SAVE_TIMEOUT_MS = 6_000;
/** Guardados fallidos seguidos para dar la base por caída y no intentar con las demás tiendas. */
const MAX_SAVE_FAILURES = 2;

const normalize = (raw: string) => raw.toLowerCase().split(/\s+/).filter(Boolean).join(" ");

export class LiveSearchServiceImpl implements LiveSearchService {
  private readonly done = new Map<string, { at: number; items: LiveItem[] }>();
  private readonly running = new Map<string, Promise<StoreReport[]>>();
  private saving: Promise<unknown> = Promise.resolve(); // se guarda de a una tienda: dos con el mismo producto nuevo chocarían

  constructor(private readonly offers: OffersProvider, private readonly capture: CaptureRepository,
              private readonly stores: string[]) {}

  async search(raw: string): Promise<StoreReport[] | null> {
    const term = normalize(raw);
    if (!term || !this.stores.length) return null;
    if (Date.now() - (this.done.get(term)?.at ?? 0) < FRESH_MINUTES * 60_000) return null;
    let task = this.running.get(term); // la misma búsqueda en curso se espera, no se repite
    if (!task) {
      task = this.run(term).finally(() => this.running.delete(term));
      this.running.set(term, task);
    }
    return task;
  }

  found(raw: string): LiveItem[] {
    const hit = this.done.get(normalize(raw));
    return hit && Date.now() - hit.at < MAX_AGE_MINUTES * 60_000 ? hit.items : [];
  }

  private async run(term: string): Promise<StoreReport[]> {
    let { report, items } = await this.askAll(term);
    const answered = () => report.some((r) => !r.error);
    // Ninguna respondió: casi siempre es que los servicios de Render estaban dormidos (tardan 30-50 s). Ya despertaron: otra vez.
    if (report.length && !answered()) ({ report, items } = await this.askAll(term));
    // Solo cuenta como «ya buscado» si alguna tienda respondió; si no, la siguiente búsqueda vuelve a preguntar.
    if (answered()) {
      this.done.delete(term);
      this.done.set(term, { at: Date.now(), items });
      if (this.done.size > MAX_TERMS) this.done.delete(this.done.keys().next().value!);
    }
    return report;
  }

  private async askAll(term: string): Promise<{ report: StoreReport[]; items: LiveItem[] }> {
    const items: LiveItem[] = [];
    const save = { failures: 0 };
    const report = await Promise.all(this.stores.map((s) => this.one(s, term, items, save)));
    return { report: report.filter((r): r is StoreReport => r !== null), items };
  }

  /** Una tienda caída o lenta no frena al resto. Las tiendas sin buscador no salen en el reporte. */
  private async one(store: string, term: string, items: LiveItem[], save: { failures: number }): Promise<StoreReport | null> {
    try {
      const r = await this.offers.search(store, term, PER_STORE);
      if (!r.supported) return null;
      for (const i of r.items) items.push({ ...i, store });
      this.saving = this.saving.then(() => this.save(store, r.items, save));
      await this.saving;
      return { store, products: r.items.length, error: "" };
    } catch (e) {
      return { store, products: 0, error: (e instanceof Error ? e.message : String(e)).slice(0, 200) };
    }
  }

  /** Guardar nunca hace fallar la búsqueda: con la base caída igual se muestra lo que trajeron las tiendas. */
  private async save(store: string, items: Parameters<CaptureRepository["save"]>[1], state: { failures: number }): Promise<void> {
    if (state.failures >= MAX_SAVE_FAILURES) return;
    try {
      await withTimeout(this.capture.save(store, items), SAVE_TIMEOUT_MS, "la base");
      state.failures = 0;
    } catch (e) {
      state.failures++;
      console.error(`no se guardó ${store}:`, e instanceof Error ? e.message : e);
    }
  }
}
