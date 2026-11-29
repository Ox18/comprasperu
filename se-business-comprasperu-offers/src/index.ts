/**
 * se-business-comprasperu-offers — API Offers.
 * Adaptador que usan los jobs: recibe tienda, filtro, límite y página, y llama a se-external-comprasperu-stores
 * en Render o, para las tiendas que bloquean servidores, en la Mac por Cloudflare Tunnel.
 *
 *   GET /ofertas?tienda=tottus&filtro=descuento&limite=50&page=1
 *   GET /producto?tienda=tottus&id=113712230
 *   GET /health
 */
import { OffersController } from "./features/offers/controller";
import { offersRoutes } from "./features/offers/route";
import { OffersServiceImpl } from "./features/offers/services/implements/offers.service.impl";
import { ProductController } from "./features/product/controller";
import { productRoutes } from "./features/product/route";
import { ProductServiceImpl } from "./features/product/services/implements/product.service.impl";
import { requireApiKey } from "./middlewares/auth.middleware";
import { StoresProviderApi } from "./providers/api/stores.provider.api";
import { StoresRouter } from "./providers/stores-router";
import { dispatch, type Route } from "./routes";
import { toResponse } from "./shared/errors";

export interface Env {
  STORES_RENDER_URL: string;
  STORES_MAC_URL: string;
  STORES_MAC_KEY?: string;
  STORES_RENDER_KEY?: string;
  MAC_STORES: string;
  OFFERS_API_KEY?: string;
}

function buildRoutes(env: Env): Route[] {
  const router = new StoresRouter(
    new StoresProviderApi("stores-render", env.STORES_RENDER_URL, env.STORES_RENDER_KEY),
    new StoresProviderApi("stores-mac", env.STORES_MAC_URL, env.STORES_MAC_KEY),
    env.MAC_STORES,
  );
  return [
    { method: "GET", path: "/health", handler: async () => Response.json({ ok: true }) },
    ...offersRoutes(new OffersController(new OffersServiceImpl(router))),
    ...productRoutes(new ProductController(new ProductServiceImpl(router))),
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
