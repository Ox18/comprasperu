/**
 * se-business-comprasperu-offers — API Offers.
 * Adaptador que usan los jobs: recibe tienda, filtro, límite y página, y llama a se-external-comprasperu-stores
 * en Render o, para las tiendas que bloquean servidores, en la Mac por Cloudflare Tunnel.
 *
 *   GET /ofertas?tienda=tottus&filtro=descuento&limite=50&page=1
 *   GET /producto?tienda=tottus&id=113712230
 *   GET /buscar?tienda=plazavea&q=iphone&limite=24   (búsqueda de la web)
 *   GET /health
 * La dirección de la Mac y sus tiendas se leen de sch_core.t_settings (cada minuto); si no hay, de las variables.
 */
import { OffersController } from "./features/offers/controller";
import { offersRoutes } from "./features/offers/route";
import { OffersServiceImpl } from "./features/offers/services/implements/offers.service.impl";
import { ProductController } from "./features/product/controller";
import { productRoutes } from "./features/product/route";
import { ProductServiceImpl } from "./features/product/services/implements/product.service.impl";
import { SearchController } from "./features/search/controller";
import { searchRoutes } from "./features/search/route";
import { SearchServiceImpl } from "./features/search/services/implements/search.service.impl";
import { SettingsRepositoryImpl } from "./features/settings/repositories/implements/settings.repository.impl";
import { SettingsServiceImpl } from "./features/settings/services/implements/settings.service.impl";
import { requireApiKey } from "./middlewares/auth.middleware";
import { StoresProviderApi } from "./providers/api/stores.provider.api";
import { StoresRouter } from "./providers/stores-router";
import { dispatch, type Route } from "./routes";
import { createDb, type Sql } from "./shared/db/client";
import { toResponse } from "./shared/errors";

export interface Env {
  STORES_RENDER_URL: string;
  STORES_MAC_URL: string;
  STORES_MAC_KEY?: string;
  STORES_RENDER_KEY?: string;
  MAC_STORES: string;
  OFFERS_API_KEY?: string;
  /** Base para leer sch_core.t_settings: en Render DATABASE_URL, en Cloudflare el binding HYPERDRIVE. Opcional. */
  DATABASE_URL?: string;
  HYPERDRIVE?: { connectionString: string };
}

let db: Sql | null = null; // una conexión por proceso, reutilizada

function settingsFor(env: Env): SettingsServiceImpl {
  const url = env.HYPERDRIVE?.connectionString ?? env.DATABASE_URL;
  if (url && !db) db = createDb(url);
  return new SettingsServiceImpl(url && db ? new SettingsRepositoryImpl(db) : null,
    { macUrl: env.STORES_MAC_URL, macStores: env.MAC_STORES });
}

function buildRoutes(env: Env): Route[] {
  const settings = settingsFor(env);
  const router = new StoresRouter(
    new StoresProviderApi("stores-render", env.STORES_RENDER_URL, env.STORES_RENDER_KEY),
    settings,
    env.STORES_MAC_KEY,
  );
  return [
    // Dice de dónde sale el ruteo (bd o variables) y qué tiendas van a la Mac; nunca muestra la dirección.
    { method: "GET", path: "/health", handler: async () => {
      const r = await settings.routing();
      return Response.json({ ok: true, ruteo: r.source, mac_stores: r.macStores });
    } },
    ...offersRoutes(new OffersController(new OffersServiceImpl(router))),
    ...productRoutes(new ProductController(new ProductServiceImpl(router))),
    ...searchRoutes(new SearchController(new SearchServiceImpl(router))),
  ];
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      if (new URL(request.url).pathname !== "/health") requireApiKey(request, env.OFFERS_API_KEY);
      return await dispatch(buildRoutes(env), request);
    } catch (e) {
      return toResponse(e);
    }
  },
} satisfies ExportedHandler<Env>;
