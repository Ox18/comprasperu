import type { Route } from "../../routes";
import type { ProductController } from "./controller";

export const productRoutes = (c: ProductController): Route[] => [
  { method: "GET", path: "/producto", handler: (req) => c.get(req) },
];
