const PCT_TOPICS = [90, 70, 50, 30];
const PRICE_TOPICS: [number, number | null][] = [[0, 50], [50, 100], [100, 500], [500, 1000], [1000, 2000], [2000, null]];

/** Temas de Telegram: «X% a Y% Descuento» 🔥 y, solo desde 70 %, «S/ X a S/ Y Precio» 💰. */
export function topicsFor(price: number, pct: number): string[] {
  const out: string[] = [];
  const low = PCT_TOPICS.find((p) => pct >= p);
  if (low !== undefined) out.push(`🔥 ${low}% a ${low === 90 ? 100 : PCT_TOPICS[PCT_TOPICS.indexOf(low) - 1]}% Descuento`);
  if (pct >= 70) {
    const [a, b] = PRICE_TOPICS.find(([a, b]) => price > a && (b === null || price <= b))!;
    out.push(b === null ? `💰 Más de S/ ${a} Precio` : `💰 S/ ${a} a S/ ${b} Precio`);
  }
  return out;
}
