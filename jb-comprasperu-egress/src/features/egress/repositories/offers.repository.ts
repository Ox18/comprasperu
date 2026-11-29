export interface Claim {
  ok: boolean;
  /** Precio del aviso anterior más barato de ese producto (misma oferta, otra tienda o mismo título), si lo hubo. */
  previous: string | null;
  /** Cómo estaba la oferta antes de reservar el aviso (para devolverla si el envío falla). */
  undo?: { at: Date | null; price: string | null };
}

export interface OffersRepository {
  /** Idempotencia: marca el aviso en UNA sentencia. ok=false = no corresponde avisar: ese producto (misma oferta, otra
   *  tienda o mismo título) ya se avisó y el precio no bajó al menos 5 %. */
  claimNotification(offerId: number): Promise<Claim>;
  /** Modo prueba: dice si se avisaría, sin marcar la oferta (así el envío real de después no la da por avisada). */
  wouldNotify(offerId: number): Promise<Claim>;
  /** Devuelve la reserva si el aviso no llegó a salir. */
  releaseClaim(offerId: number, undo: { at: Date | null; price: string | null }): Promise<void>;
}
