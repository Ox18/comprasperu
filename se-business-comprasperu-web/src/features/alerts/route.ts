import type { Route } from "../../routes";
import type { AlertsController } from "./controller";

export const alertsRoutes = (c: AlertsController): Route[] => [
  { method: "POST", path: "/api/alerts", handler: (req) => c.create(req) },
];
