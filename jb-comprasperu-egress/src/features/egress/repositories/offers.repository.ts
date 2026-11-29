
export interface OffersRepository {
  /** Idempotencia: marca el aviso en UNA sentencia. false = ya se avisó (o se avisó más barato en otra tienda). */
  claimNotification(offerId: number): Promise<boolean>;
}
