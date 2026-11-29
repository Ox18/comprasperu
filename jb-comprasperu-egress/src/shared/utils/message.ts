import type { Candidate } from "../types";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const soles = (v: number) => `S/ ${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Mismo formato que el bot de la Mac (aviso_local.format_deal), más la referencia histórica si la hay. */
export function formatDeal(c: Candidate, error: boolean,
                           extra: { realPct: number | null; usual: string | null; previous?: string | null }): string {
  const price = Number(c.price), list = Number(c.list_price);
  const pct = Math.round((1 - price / list) * 100);
  const brand = c.brand && !c.title.toLowerCase().includes(c.brand.toLowerCase()) ? ` de la marca ${esc(c.brand)}` : "";
  const cards = Object.entries(c.card_prices ?? {}).sort((a, b) => a[1] - b[1])
    .map(([name, v]) => `💳 Con ${esc(name)}: <b>${soles(v)}</b>`);
  const history = extra.usual && extra.realPct !== null && extra.realPct > 0
    ? [`📉 Precio habitual ${soles(Number(extra.usual))}: ${extra.realPct}% menos`, ""] : [];
  // Si ese producto ya se avisó (más caro), se dice: no es un repetido, es una bajada.
  const prev = extra.previous ? Number(extra.previous) : 0;
  const drop = prev > price ? [`🔁 Ya avisado a ${soles(prev)} · ahora ${Math.round((1 - price / prev) * 100)}% más barato`, ""] : [];
  return [
    error ? `🚨 <b>Posible error de precio: -${pct}%</b>` : `🔥 <b>Ofertón: -${pct}%</b>`, "",
    ...drop,
    `🛒 ${esc(c.title)}${brand} a solo <b>${soles(price)}</b>.`, "",
    `🧨 ${pct}% de descuento (antes ${soles(list)})`, "",
    ...history,
    ...(cards.length ? [...cards, ""] : []),
    `🏬 ${esc(c.store_name)}`, "",
    "📦 Con stock", "",
    `🔗 Link: ${esc(c.url)}`,
  ].join("\n");
}

export function expiredText(original: string, price: string, inStock: boolean): string {
  const why = inStock ? `subió a ${soles(Number(price))}` : "sin stock";
  return `⚠️ <b>Ya no está en oferta (${why})</b>\n\n${original}`;
}
