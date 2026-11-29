import type { Route } from "../../routes";
import type { OffersController } from "./controller";

export const offersRoutes = (c: OffersController): Route[] => [
  { method: "GET", path: "/ofertas", handler: (req) => c.list(req) },
];
