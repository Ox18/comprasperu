import type { SummaryRow } from "../types";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const soles = (v: number) => `S/ ${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const hhmm = (d: Date) => d.toLocaleTimeString("es-PE", { timeZone: "America/Lima", hour: "2-digit", minute: "2-digit", hour12: false });

/** Los mejores, sin repetir producto: un mismo producto en varias tiendas cuenta una vez. */
export function pickTop(rows: SummaryRow[], n: number): SummaryRow[] {
  const seen = new Set<number>();
  const out: SummaryRow[] = [];
  for (const r of [...rows].sort((a, b) => (b.real_pct ?? b.pct) - (a.real_pct ?? a.pct) || b.pct - a.pct)) {
    if (seen.has(r.product_id)) continue;
    seen.add(r.product_id);
    out.push(r);
    if (out.length >= n) break;
  }
  return out;
}

export function buildText(top: SummaryRow[], total: number, since: Date, now: Date): string {
  const lines = top.map((r, i) => {
    const card = r.card_price ? ` · 💳 ${esc(r.card_name ?? "tarjeta")} ${soles(Number(r.card_price))}` : "";
    return `${i + 1}. <a href="${esc(r.url)}">${esc(r.title.slice(0, 70))}</a>\n` +
           `   <b>${soles(Number(r.price))}</b> (-${r.pct}%) · ${esc(r.store_name)}${card}`;
  });
  return [`🏆 <b>Top ${top.length} de ${hhmm(since)} a ${hhmm(now)}</b> (${total} ofertas)`, "", ...lines].join("\n");
}
