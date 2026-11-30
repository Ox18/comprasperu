import type { Route } from "../../routes";
import type { CatalogController } from "./controller";

export const catalogRoutes = (c: CatalogController): Route[] => [
  { method: "GET", path: "/api/stores", handler: () => c.stores() },
  { method: "GET", path: "/api/categories", handler: () => c.categories() },
];
