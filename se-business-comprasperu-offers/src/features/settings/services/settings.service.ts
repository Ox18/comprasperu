export interface RoutingSettings {
  macUrl: string;
  macStores: string;
  source: "bd" | "variables";
}

/** A dónde va cada tienda. La base manda; si no hay ajuste o la base no responde, quedan las variables del servicio. */
export interface SettingsService {
  routing(): Promise<RoutingSettings>;
}
