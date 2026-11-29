import { HttpError } from "../shared/errors";

/** Comparación en tiempo constante que funciona igual en Cloudflare Workers y en Node (Render). */
function sameKey(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

/** Solo los jobs llaman a esta API: exigen la clave en x-api-key (si está configurada). */
export function requireApiKey(request: Request, expected?: string): void {
  if (!expected) return;
  if (!sameKey(request.headers.get("x-api-key") ?? "", expected)) {
    throw new HttpError(401, "clave inválida");
  }
}
