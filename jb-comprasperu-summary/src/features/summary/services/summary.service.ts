export interface SummaryResult {
  offers: number;
  top: number;
  image: boolean; // se mandó la imagen única del top
  sent_messages: number;
  crashes: number;
}

export interface SummaryService {
  run(opts: { topic: number; top: number }): Promise<SummaryResult>;
}
