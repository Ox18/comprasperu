import { ProviderError, errorMessage } from "./index";

export type CrashKind =
  | "tienda_caida" | "bloqueo" | "mac_apagada" | "timeout" | "datos_invalidos" | "bd" | "telegram" | "crash" | "otro";

export interface CrashEntry {
  kind: CrashKind;
  message: string;
  store?: string;
  target?: string;
  httpStatus?: number;
}

/** Traduce cualquier error a un tipo legible para t_crash_log. */
export function classify(e: unknown, ctx: { store?: string; target?: string } = {}): CrashEntry {
  const message = errorMessage(e, 2000);
  const name = e instanceof Error ? e.name : "";
  const base = { message, ...ctx };
  if (e instanceof ProviderError) {
    const s = e.status;
    if (s === 401 || s === 403 || s === 429 || /HTTP (403|429)/.test(message)) return { ...base, kind: "bloqueo", httpStatus: s };
    if (s === 503 && (e.provider.includes("mac") || /stores-mac/.test(message))) return { ...base, kind: "mac_apagada", httpStatus: s };
    if (s !== undefined && s >= 500) return { ...base, kind: "tienda_caida", httpStatus: s };
    if (s !== undefined) return { ...base, kind: "datos_invalidos", httpStatus: s };
  }
  if (name === "TimeoutError" || name === "AbortError") return { ...base, kind: "timeout" };
  // fetch que ni siquiera conecta: con la Mac apagada o el túnel caído es lo típico.
  if (/network|connect|ECONNREFUSED|fetch failed/i.test(message)) {
    return { ...base, kind: ctx.target?.includes("mac") ? "mac_apagada" : "tienda_caida" };
  }
  // postgres.js: errores de la base traen código SQLSTATE.
  if (typeof (e as { code?: unknown })?.code === "string" && /^[0-9A-Z]{5}$/.test((e as { code: string }).code)) {
    return { ...base, kind: "bd" };
  }
  return { ...base, kind: "otro" };
}
