import type { SettingsRepository } from "../../repositories/settings.repository";
import type { RoutingSettings, SettingsService } from "../settings.service";

const TTL_MS = 60_000;
let cache: { at: number; value: RoutingSettings } | null = null; // vive mientras viva el proceso (o el isolate)

export class SettingsServiceImpl implements SettingsService {
  constructor(
    private readonly repo: SettingsRepository | null,
    private readonly fallback: { macUrl: string; macStores: string },
  ) {}

  async routing(): Promise<RoutingSettings> {
    if (cache && Date.now() - cache.at < TTL_MS) return cache.value;
    let value: RoutingSettings = { ...this.fallback, source: "variables" };
    if (this.repo) {
      try {
        const s = await this.repo.all();
        const macUrl = s.stores_mac_url?.trim().replace(/\/+$/, "");
        const macStores = s.mac_stores?.trim();
        if (macUrl || macStores) {
          value = { macUrl: macUrl || this.fallback.macUrl, macStores: macStores || this.fallback.macStores, source: "bd" };
        }
      } catch (e) {
        // La base no responde: seguimos con las variables y se reintenta en el próximo minuto.
        console.error("t_settings no disponible:", e instanceof Error ? e.message : e);
        cache = { at: Date.now() - TTL_MS + 10_000, value };
        return value;
      }
    }
    cache = { at: Date.now(), value };
    return value;
  }
}
