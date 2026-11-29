export interface OffersRepository {
  /** Idempotencia: marca el aviso en UNA sentencia. false = no corresponde avisar:
   *  ya se avisó y el precio no bajó al menos 5 %, o el mismo producto ya se avisó en otra tienda a igual o menor precio. */
  claimNotification(offerId: number): Promise<boolean>;
}
