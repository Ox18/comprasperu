/** Temas (message_thread_id) del grupo, los mismos que usa hoy el bot de la Mac (2026-11-26).
 *  % : 90–99, 70–89 y de 10 en 10 hasta 30. Desde 70 % se copia al 💎 de su rango de precio.
 *  Además va a UN solo tema de precio: S/ 10 o menos → «barato» (con cualquier %); más de S/ 10 → el 💎 de
 *  su rango (solo desde 70 %). Antes lo de S/ 10 o menos caía en «barato» y en el 💎 de S/ 50 a la vez.
 *  Nunca a General. */
export const PCT_TOPICS: [number, number][] = [[90, 2], [70, 3], [60, 19180], [50, 4], [40, 19183], [30, 5]];
export const CHEAP_TOPIC = 6;
export const CHEAP_PRICE = 10;
export const VIP_MIN_PCT = 70;

export function vipTopic(price: number): number {
  return price <= 50 ? 10742 /* de S/ 10.01 a S/ 50 */ : price <= 100 ? 7557 : price <= 500 ? 7558 : price <= 1000 ? 7559 : price <= 2000 ? 7609 : 7610;
}

/** Ids de los temas a los que va un aviso. */
export function topicsFor(price: number, listPrice: number): number[] {
  const pct = Math.round((1 - price / listPrice) * 1000) / 10; // como el bot: 29.99… cuenta como 30
  const out = [(PCT_TOPICS.find(([p]) => pct >= p) ?? PCT_TOPICS[PCT_TOPICS.length - 1])[1]];
  if (price <= CHEAP_PRICE) out.push(CHEAP_TOPIC);
  else if (pct >= VIP_MIN_PCT) out.push(vipTopic(price));
  return out;
}
