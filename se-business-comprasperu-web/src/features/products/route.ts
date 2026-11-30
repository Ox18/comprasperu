import type { Route } from "../../routes";
import type { ProductsController } from "./controller";

export const productsRoutes = (c: ProductsController): Route[] => [
  { method: "GET", path: "/api/products", handler: (req) => c.list(req) },
  { method: "GET", path: "/api/products/:id", handler: (req, p) => c.detail(req, p) },
];
