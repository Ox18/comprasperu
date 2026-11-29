import type { StoreItem } from "../../shared/types";

/** Deja solo los productos válidos (con id, título, precio y clave). */
export function toStoreItems(raw: unknown): StoreItem[] {
  const list = (raw as { items?: unknown[] })?.items ?? [];
  return list.filter((x): x is StoreItem => {
    const i = x as StoreItem;
    return !!i && typeof i.external_id === "string" && !!i.title && typeof i.price === "number" && i.price > 0 && !!i.key;
  });
}
