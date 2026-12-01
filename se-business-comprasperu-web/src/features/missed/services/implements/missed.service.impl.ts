import type { MissedReason, MissedRepository } from "../../repositories/missed.repository";
import type { MissedPage, MissedService } from "../missed.service";

const TTL = 5 * 60_000; // cambia con cada vuelta del bot; 5 minutos en memoria basta

export class MissedServiceImpl implements MissedService {
  private cache = new Map<string, { at: number; data: MissedPage }>();
  constructor(private readonly repo: MissedRepository) {}

  async list(reason: MissedReason | null, page: number, size: number): Promise<MissedPage> {
    const key = `${reason}|${page}|${size}`;
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < TTL) return hit.data;
    const { items, counts } = await this.repo.list(reason, size, (page - 1) * size);
    const total = reason ? counts[reason] ?? 0 : Object.values(counts).reduce((a, b) => a + b, 0);
    const data = { items, counts, total, page, size };
    if (this.cache.size > 100) this.cache.clear();
    this.cache.set(key, { at: Date.now(), data });
    return data;
  }
}
