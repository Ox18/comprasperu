export interface SummaryResult {
  offers: number;
  top: number;
  photos: number;
  sent_messages: number;
  crashes: number;
}

export interface SummaryService {
  run(opts: { topic: number; top: number }): Promise<SummaryResult>;
}
