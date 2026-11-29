import type { CaptureResult } from "../../../shared/types";

export interface WatchResult {
  targets: number;
  results: CaptureResult[];
  offers_not_seen_48h: number;
}

export interface WatchService {
  run(targetsPerRun: number): Promise<WatchResult>;
}
