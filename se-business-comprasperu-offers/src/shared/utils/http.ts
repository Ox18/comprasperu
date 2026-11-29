import { HttpError } from "../errors";

export function intParam(url: URL, name: string, fallback: number, min: number, max: number): number {
  const raw = url.searchParams.get(name);
  if (raw === null || raw === "") return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `${name} debe ser un entero entre ${min} y ${max}`);
  return n;
}

export function requiredParam(url: URL, name: string): string {
  const v = (url.searchParams.get(name) ?? "").trim();
  if (!v) throw new HttpError(400, `falta ${name}`);
  return v;
}
