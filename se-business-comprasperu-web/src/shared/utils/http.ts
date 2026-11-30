import { HttpError } from "../errors";

export function intParam(url: URL, name: string, fallback: number, min: number, max: number): number {
  const raw = url.searchParams.get(name);
  if (raw === null || raw === "") return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `${name} debe ser un entero entre ${min} y ${max}`);
  return n;
}

export function numParam(url: URL, name: string): number | null {
  const raw = url.searchParams.get(name);
  if (raw === null || raw === "") return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new HttpError(400, `${name} debe ser un número`);
  return n;
}

export function boolParam(url: URL, name: string, fallback = false): boolean {
  const raw = url.searchParams.get(name);
  return raw === null || raw === "" ? fallback : raw === "true" || raw === "1";
}

export function csvParam(url: URL, name: string): string[] {
  return (url.searchParams.get(name) ?? "").split(",").map((v) => v.trim()).filter(Boolean).slice(0, 200);
}
