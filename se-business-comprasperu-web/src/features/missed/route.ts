import type { Route } from "../../routes";
import type { MissedController } from "./controller";

export const missedRoutes = (c: MissedController): Route[] => [
  { method: "GET", path: "/api/no-enviadas", handler: (req) => c.list(req) },
];
