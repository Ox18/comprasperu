import type { Route } from "../../routes";
import type { ImagesController } from "./controller";

export const imagesRoutes = (c: ImagesController): Route[] => [
  { method: "GET", path: "/api/img", handler: (req) => c.get(req) },
];
