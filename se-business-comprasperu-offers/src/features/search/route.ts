import type { Route } from "../../routes";
import type { SearchController } from "./controller";

export const searchRoutes = (c: SearchController): Route[] => [
  { method: "GET", path: "/buscar", handler: (req) => c.search(req) },
];
