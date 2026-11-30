import { HttpError } from "./shared/errors";

export interface Route {
  method: string;
  /** Ruta con parámetros, p. ej. «/api/products/:id». */
  path: string;
  handler: (request: Request, params: Record<string, string>) => Promise<Response>;
}

export function dispatch(routes: Route[], request: Request): Promise<Response> {
  const { pathname } = new URL(request.url);
  for (const r of routes) {
    if (r.method !== request.method) continue;
    const names: string[] = [];
    const re = new RegExp("^" + r.path.replace(/:([a-z]+)/g, (_, n) => { names.push(n); return "([^/]+)"; }) + "$");
    const m = pathname.match(re);
    if (m) return r.handler(request, Object.fromEntries(names.map((n, i) => [n, decodeURIComponent(m[i + 1])])));
  }
  throw new HttpError(404, `no existe ${request.method} ${pathname}`);
}
