import type { SettingsService } from "../features/settings/services/settings.service";
import type { Runner } from "../shared/types";
import { StoresProviderApi } from "./api/stores.provider.api";
import type { StoresProvider } from "./stores.provider";

/**
 * Decide a qué API de tiendas va cada tienda: las que bloquean servidores van a la Mac.
 * La dirección de la Mac y la lista de sus tiendas se leen de sch_core.t_settings (con las variables de respaldo),
 * así un cambio de túnel no necesita desplegar.
 */
export class StoresRouter {
  constructor(
    private readonly render: StoresProvider,
    private readonly settings: SettingsService,
    private readonly macKey?: string,
  ) {}

  async pick(store: string): Promise<{ runner: Runner; provider: StoresProvider }> {
    const r = await this.settings.routing();
    const macStores = new Set(r.macStores.split(",").map((s) => s.trim()).filter(Boolean));
    if (!macStores.has(store)) return { runner: "render", provider: this.render };
    return { runner: "mac", provider: new StoresProviderApi("stores-mac", r.macUrl, this.macKey) };
  }
}
