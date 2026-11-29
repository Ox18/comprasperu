import type { CaptureResult } from "../../../shared/types";

export interface IngressResult {
  targets: number;
  results: CaptureResult[];
}

export interface IngressService {
  run(targetsPerRun: number): Promise<IngressResult>;
}
