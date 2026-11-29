import type { Runner } from "../shared/types";
import type { StoresProvider } from "./stores.provider";

/** Decide a qué API de tiendas va cada tienda: las que bloquean servidores van a la Mac. */
export class StoresRouter {
  private readonly macStores: Set<string>;

  constructor(private readonly render: StoresProvider, private readonly mac: StoresProvider, macStores: string) {
    this.macStores = new Set(macStores.split(",").map((s) => s.trim()).filter(Boolean));
  }

  pick(store: string): { runner: Runner; provider: StoresProvider } {
    return this.macStores.has(store) ? { runner: "mac", provider: this.mac } : { runner: "render", provider: this.render };
  }
}
