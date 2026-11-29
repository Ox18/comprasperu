export interface EgressResult {
  candidates: number;
  notified: number;
  already_notified: number;
  below_min_pct: number;
}

export interface EgressService {
  run(minDiscountPct: number): Promise<EgressResult>;
}
