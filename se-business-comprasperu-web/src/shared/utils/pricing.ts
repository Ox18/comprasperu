import type { HistoryPoint, ProductCard, Verdict } from "../types";

/** Margen para decir que el precio está alto o bajo respecto a la mediana del periodo. */
const MARGIN = 0.05;

export function discountPct(price: number | null, list: number | null): number | null {
  if (!price || !list || list <= price) return null;
  return Math.round((1 - price / list) * 100);
}

/** «bajo» | «habitual» | «alto» frente a la mediana del historial (como el aviso de Compy). */
export function priceLevel(today: number | null, history: number[]): "bajo" | "habitual" | "alto" | null {
  if (today === null || history.length < 3) return null;
  const s = [...history].sort((a, b) => a - b);
  const m = s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
  if (today < m * (1 - MARGIN)) return "bajo";
  if (today > m * (1 + MARGIN)) return "alto";
  return "habitual";
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
const s0 = (v: number) => `S/ ${v.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
const ddmm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

/** «¿Comprar ahora o esperar?» con el historial del producto. */
export function buyOrWait(p: ProductCard, history: HistoryPoint[], otherPrices: number[], today: string): Verdict | null {
  const now = p.best_price;
  if (!now) return null;
  const pts = history.filter((h) => h.best_price !== null) as { day: string; best_price: number }[];
  const days = pts.length ? daysBetween(pts[0].day, today) + 1 : 0;
  const others = [...otherPrices].sort((a, b) => a - b);
  const plural = days !== 1 ? "s" : "";
  if (days < 7) {
    if (others.length && others[0] >= now * 1.15) {
      return { kind: "comprar", title: "Buen precio frente a otras tiendas",
               text: `Es ${Math.round((1 - now / others[0]) * 100)} % más barato que la siguiente tienda. ` +
                     `Lo seguimos hace ${days} día${plural}, así que aún no sabemos si suele bajar más.` };
    }
    return { kind: "pocos_datos", title: "Aún lo estamos siguiendo",
             text: `Tenemos ${days} día${plural} de historial. En una semana podremos decirte si conviene esperar.` };
  }
  const lowPt = pts.reduce((a, b) => (b.best_price < a.best_price ? b : a));
  const high = Math.max(...pts.map((x) => x.best_price));
  if (now <= lowPt.best_price * 1.02) {
    return { kind: "comprar", title: "Buen momento para comprar", text: `Es el precio más bajo de los últimos ${days} días.` };
  }
  if (now >= lowPt.best_price * 1.10 && daysBetween(lowPt.day, today) <= 45) {
    return { kind: "esperar", title: "Mejor espera",
             text: `El ${ddmm(lowPt.day)} estuvo a ${s0(lowPt.best_price)} (${Math.round((1 - lowPt.best_price / now) * 100)} % menos). Suele volver a bajar.` };
  }
  return { kind: "normal", title: "Precio normal", text: `En ${days} días estuvo entre ${s0(lowPt.best_price)} y ${s0(high)}.` };
}
