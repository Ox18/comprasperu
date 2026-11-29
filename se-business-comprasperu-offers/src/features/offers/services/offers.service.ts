import type { OffersPage } from "../../../shared/types";
import type { OffersQuery } from "../schemas/offers.schema";

export interface OffersService {
  list(query: OffersQuery): Promise<OffersPage>;
}
