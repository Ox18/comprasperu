import type { JobName } from "../../../shared/types";

export interface JobStateRepository {
  saveResult(job: JobName, result: unknown): Promise<void>;
}
