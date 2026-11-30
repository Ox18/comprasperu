import { HttpError } from "../../../shared/errors";

export interface AlertIn { product_id: number; target_price: number; channel: "telegram" | "email"; contact: string }

/** POST /api/alerts — «avísame cuando baje de S/ X». */
export function parseAlert(body: unknown): AlertIn {
  const b = (body ?? {}) as Record<string, unknown>;
  const product_id = Number(b.product_id), target_price = Number(b.target_price);
  const channel = String(b.channel ?? ""), contact = String(b.contact ?? "").trim();
  if (!Number.isInteger(product_id) || product_id <= 0) throw new HttpError(422, "product_id inválido");
  if (!Number.isFinite(target_price) || target_price <= 0) throw new HttpError(422, "target_price inválido");
  if (channel !== "telegram" && channel !== "email") throw new HttpError(422, "Canal no soportado");
  if (!contact || contact.length > 200) throw new HttpError(422, "contact inválido");
  return { product_id, target_price, channel, contact };
}
