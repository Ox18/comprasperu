import type { StoreOut } from "./repositories/catalog.repository";

/** Tiendas con buscador (las de SEARCH_STORES): si la base está caída, la web igual muestra su nombre y logo. */
const ROWS: [slug: string, name: string, host: string, card?: string][] = [
  ["calvinklein", "Calvin Klein", "www.calvinklein.pe"], ["columbia", "Columbia", "columbia.pe"],
  ["dunkelvolk", "Dunkelvolk", "dunkelvolk.com"], ["footloose", "Footloose", "www.footloose.pe"],
  ["hushpuppies", "Hush Puppies", "hushpuppies.pe"], ["implementos", "Implementos", "www.implementos.com.pe"],
  ["inkafarma", "Inkafarma", "inkafarma.pe"], ["levis", "Levi's", "www.levi.pe"], ["metro", "Metro", "www.metro.pe"],
  ["mifarma", "Mifarma", "www.mifarma.com.pe"], ["oakley", "Oakley", "oakley.pe"],
  ["oechsle", "Oechsle", "www.oechsle.pe", "Tarjeta Oh!"], ["plazavea", "Plaza Vea", "www.plazavea.com.pe", "Tarjeta Oh!"],
  ["promart", "Promart", "www.promart.pe", "Tarjeta Oh!"], ["reebok", "Reebok", "www.reebok.pe"],
  ["renzocosta", "Renzo Costa", "www.renzocosta.com"], ["sodimac", "Sodimac", "www.sodimac.com.pe"],
  ["tottus", "Tottus", "www.tottus.com.pe", "CMR"], ["underarmour", "Under Armour", "www.underarmour.com.pe"],
  ["vans", "Vans", "vans.com.pe"], ["viale", "Viale", "viale.pe"], ["wong", "Wong", "www.wong.pe"],
];

export const STORES_FALLBACK: StoreOut[] = ROWS.map(([slug, name, host, card]) => ({ slug, name, host, card_name: card ?? null }));
