/**
 * se-business-comprasperu-web — API de la web (compras-peru.pages.dev). Lee sch_core (la misma base de los jobs).
 *
 *   GET  /api/products?q&stores&brands&categories&sort&top&bajaron&discount&card&multi&errores&ids&min_price&max_price&page&size
 *        Con q: pregunta en vivo a las tiendas (API Offers → API de tiendas /buscar), guarda y responde desde la base.
 *        Si la base está caída o no tiene precios vigentes del texto, responde lo que trajeron las tiendas (source: "tiendas").
 *   GET  /api/products/:id   precios por tienda, historial diario (por tramos), nivel del precio y «comprar o esperar»
 *   GET  /api/no-enviadas?motivo&page&size   ofertas de 70 % o más (24 h) que no llegaron al grupo de Telegram y por qué
 *   GET  /api/stores · GET /api/categories · GET /api/img?u= · POST /api/alerts · GET /health
 * Mismo contrato que la API vieja del comparador: la web solo cambia VITE_API_URL.
 */
import { AlertsController } from "./features/alerts/controller";
import { AlertsRepositoryImpl } from "./features/alerts/repositories/implements/alerts.repository.impl";
import { alertsRoutes } from "./features/alerts/route";
import { AlertsServiceImpl } from "./features/alerts/services/implements/alerts.service.impl";
import { CatalogController } from "./features/catalog/controller";
import { CatalogRepositoryImpl } from "./features/catalog/repositories/implements/catalog.repository.impl";
import { catalogRoutes } from "./features/catalog/route";
import { CatalogServiceImpl } from "./features/catalog/services/implements/catalog.service.impl";
import { ImagesController } from "./features/images/controller";
import { imagesRoutes } from "./features/images/route";
import { ImagesServiceImpl } from "./features/images/services/implements/images.service.impl";
import { ProductsController } from "./features/products/controller";
import { ProductsRepositoryImpl } from "./features/products/repositories/implements/products.repository.impl";
import { productsRoutes } from "./features/products/route";
import { ProductsServiceImpl } from "./features/products/services/implements/products.service.impl";
import { CaptureRepositoryImpl } from "./features/search/repositories/implements/capture.repository.impl";
import { LiveSearchServiceImpl } from "./features/search/services/implements/live-search.service.impl";
import { MissedController } from "./features/missed/controller";
import { MissedRepositoryImpl } from "./features/missed/repositories/implements/missed.repository.impl";
import { missedRoutes } from "./features/missed/route";
import { MissedServiceImpl } from "./features/missed/services/implements/missed.service.impl";
import { OffersProviderApi } from "./providers/api/offers.provider.api";
import { dispatch, type Route } from "./routes";
import { createDb, createGate } from "./shared/db/client";
import { toResponse } from "./shared/errors";
import { corsHeaders } from "./shared/utils/cors";
import { withTimeout } from "./shared/utils/timeout";

export interface Env {
  DATABASE_URL: string;
  OFFERS_API_URL: string;
  OFFERS_API_KEY?: string;
  /** Tiendas que se consultan en vivo al buscar (las que tienen buscador en la API de tiendas). */
  SEARCH_STORES: string;
  /** Orígenes permitidos (CORS), separados por coma. */
  WEB_ORIGINS: string;
}

export function createApp(env: Env) {
  // Pooler de Supabase en modo transacción (puerto 6543): el de sesión admite solo 15 clientes entre todas las piezas.
  const sql = createDb(env.DATABASE_URL, 10);
  const gate = createGate(8);
  const stores = env.SEARCH_STORES.split(",").map((s) => s.trim()).filter(Boolean);
  const live = env.OFFERS_API_URL
    ? new LiveSearchServiceImpl(new OffersProviderApi(env.OFFERS_API_URL, env.OFFERS_API_KEY), new CaptureRepositoryImpl(sql, gate), stores)
    : null;
  const routes: Route[] = [
    { method: "GET", path: "/health", handler: async () => {
      // Con la base caída el servicio sigue vivo (busca directo en las tiendas): se avisa en «base», no con un error.
      const base = await withTimeout(gate(() => sql`select 1`), 3_000, "la base").then(() => true, () => false);
      return Response.json({ ok: true, base, busqueda_en_vivo: stores.length });
    } },
    ...productsRoutes(new ProductsController(new ProductsServiceImpl(new ProductsRepositoryImpl(sql, gate), live))),
    ...catalogRoutes(new CatalogController(new CatalogServiceImpl(new CatalogRepositoryImpl(sql, gate)))),
    ...missedRoutes(new MissedController(new MissedServiceImpl(new MissedRepositoryImpl(sql, gate)))),
    ...alertsRoutes(new AlertsController(new AlertsServiceImpl(new AlertsRepositoryImpl(sql, gate)))),
    ...imagesRoutes(new ImagesController(new ImagesServiceImpl())),
  ];
  const origins = env.WEB_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean);

  return async function handle(request: Request): Promise<Response> {
    const cors = corsHeaders(request, origins);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    let res: Response;
    try {
      res = await dispatch(routes, request);
    } catch (e) {
      res = toResponse(e);
    }
    for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
    return res;
  };
}
