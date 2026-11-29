import type { Sql } from "../../../../shared/db/client";
import type { Claim, OffersRepository } from "../offers.repository";

/** Título comparable, como aviso_local._title_key del bot de la Mac: sin tildes, mayúsculas, signos ni colores
 *  (las variantes de color cuentan como el mismo producto). */
const COLORS = "negro|blanco|azul|rojo|verde|gris|plata|dorado|rosado|morado|amarillo|naranja|celeste|beige|marron|" +
  "plateado|grafito|black|white|blue|silver|gold|gray|grey";
const TITLE_KEY = (col: string) =>
  `btrim(regexp_replace(regexp_replace(lower(translate(${col}, 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN')), ` +
  `'\\m(${COLORS})\\M', ' ', 'g'), '[^a-z0-9]+', ' ', 'g'))`;

/**
 * Se avisa solo si es la primera vez o si el precio BAJA ≥ 5 % respecto al aviso más barato de ese mismo producto:
 * la misma oferta, el mismo producto en otra tienda (product_id) o un producto con el mismo título en cualquier tienda
 * (así lo cuidaba el bot de la Mac, que no repetía títulos).
 */
const CONDITION = (offerId: number) => `
  o.id = ${Number(offerId)}
  and (o.notified_at is null or o.price <= o.notified_price * 0.95)
  and not exists (
       select 1 from sch_core.t_offers s
        where s.id <> o.id and s.notified_at is not null
          and (s.product_id = o.product_id or ${TITLE_KEY("s.title")} = ${TITLE_KEY("o.title")})
          and o.price > s.notified_price * 0.95)`;

const PREVIOUS = (offerId: number) => `
  select min(s.notified_price) from sch_core.t_offers s, sch_core.t_offers o
   where o.id = ${Number(offerId)} and s.notified_at is not null
     and (s.id = o.id or s.product_id = o.product_id or ${TITLE_KEY("s.title")} = ${TITLE_KEY("o.title")})`;

export class OffersRepositoryImpl implements OffersRepository {
  constructor(private readonly sql: Sql) {}

  async claimNotification(offerId: number): Promise<Claim> {
    // Una sola sentencia: el precio avisado antes se lee en el mismo instante en que se reserva el aviso.
    const rows = await this.sql.unsafe(`
      with prev as (${PREVIOUS(offerId)})
      update sch_core.t_offers o set notified_at = now(), notified_price = o.price
       where ${CONDITION(offerId)}
      returning o.id, (select min from prev) as previous`);
    return rows.length ? { ok: true, previous: (rows[0].previous as string | null) ?? null } : { ok: false, previous: null };
  }

  async wouldNotify(offerId: number): Promise<Claim> {
    const rows = await this.sql.unsafe(`
      select (${PREVIOUS(offerId)}) as previous from sch_core.t_offers o where ${CONDITION(offerId)}`);
    return rows.length ? { ok: true, previous: (rows[0].previous as string | null) ?? null } : { ok: false, previous: null };
  }
}
