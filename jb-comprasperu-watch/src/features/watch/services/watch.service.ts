import type { CaptureResult } from "../../../shared/types";

export interface WatchResult {
  targets: number;
  results: CaptureResult[];
  crashes: number;
  offers_without_price_today: number;
  purged_logs: number;
}

export interface WatchService {
  run(targetsPerRun: number): Promise<WatchResult>;
}
