import { HttpError } from "./shared/errors";

export interface Route {
  method: string;
  path: string;
  handler: (request: Request) => Promise<Response>;
}

export function dispatch(routes: Route[], request: Request): Promise<Response> {
  const { pathname } = new URL(request.url);
  const route = routes.find((r) => r.method === request.method && r.path === pathname);
  if (!route) throw new HttpError(404, `no existe ${request.method} ${pathname}`);
  return route.handler(request);
}
