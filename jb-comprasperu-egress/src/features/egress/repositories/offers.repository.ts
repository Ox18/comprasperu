export interface OffersRepository {
  /** Idempotencia: marca el aviso en UNA sentencia. false = no corresponde avisar:
   *  ya se avisó y el precio no bajó al menos 5 %, o el mismo producto ya se avisó en otra tienda a igual o menor precio. */
  claimNotification(offerId: number): Promise<boolean>;
  /** Modo prueba: dice si se avisaría, sin marcar la oferta (así el envío real de después no la da por avisada). */
  wouldNotify(offerId: number): Promise<boolean>;
}
