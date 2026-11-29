import type { Candidate } from "../types";

/** Mismas reglas que el bot de la Mac (aviso_local.judge): solo cuenta el descuento de la tienda (≥ 30 %),
 *  «antes» de al menos S/ 30 (S/ 50 en tecnología), sin comida, accesorios ni reacondicionados. */
export const MIN_NORMAL_LIST_PRICE = 30;
export const MIN_TECH_LIST_PRICE = 50;
export const ERROR_RATIO = 0.1; // precio ≤ 10 % del «antes» = posible error de precio
const SKIP_FAMILIES = new Set(["comida", "supermercado"]);
const TECH = new Set(["tecnologia", "electrodomesticos"]);
const ACCESSORY_WORDS = new Set([
  "funda", "case", "carcasa", "mica", "protector", "vidrio", "cargador", "cable", "adaptador", "correa", "holder",
  "soporte", "estuche", "lamina", "skin", "repuesto", "bateria", "control", "mando", "rack", "pedestal", "stand",
  "estacion", "base", "dock", "organizador", "kit",
]);
const FOR_DEVICE = /\bpara (mando|control|joystick|iphone|samsung|galaxy|xiaomi|redmi|motorola|moto|huawei|honor|apple|ipad|macbook|laptop|celular|playstation|ps5|ps4|nintendo|switch|tv|televisor)\b/;
const REFURBISHED = /\b(reacondicionad[oa]s?|seminuev[oa]s?|refurbished|open box|grado [abc]|usad[oa])\b/;

export function normalize(text: string): string {
  return text.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

export function isAccessory(title: string): boolean {
  const text = normalize(title);
  const first = (text.match(/[a-z0-9]+/) ?? [""])[0];
  const variants = [first, first.replace(/s$/, ""), first.replace(/es$/, "")];
  return variants.some((v) => ACCESSORY_WORDS.has(v)) || FOR_DEVICE.test(text);
}

export type Skip = "comida" | "accesorio" | "reacondicionado" | "antes_bajo" | null;

export function skipReason(c: Candidate): Skip {
  if (c.family && SKIP_FAMILIES.has(c.family)) return "comida";
  if (isAccessory(c.title)) return "accesorio";
  if (REFURBISHED.test(normalize(c.title))) return "reacondicionado";
  const min = c.category && TECH.has(c.category) ? MIN_TECH_LIST_PRICE : MIN_NORMAL_LIST_PRICE;
  if (Number(c.list_price) < min) return "antes_bajo";
  return null;
}

export function isPriceError(c: Candidate): boolean {
  return Number(c.price) <= Number(c.list_price) * ERROR_RATIO;
}
