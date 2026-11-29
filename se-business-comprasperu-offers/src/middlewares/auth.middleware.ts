import { HttpError } from "../shared/errors";

/** Solo los jobs llaman a esta API: exigen la clave en x-api-key (si está configurada). */
export function requireApiKey(request: Request, expected?: string): void {
  if (!expected) return;
  const given = request.headers.get("x-api-key") ?? "";
  if (given.length !== expected.length || !crypto.subtle.timingSafeEqual(
      new TextEncoder().encode(given), new TextEncoder().encode(expected))) {
    throw new HttpError(401, "clave inválida");
  }
}
