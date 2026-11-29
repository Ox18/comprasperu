import type { NotifyReason } from "../../../shared/types";
import type { SentMessage } from "../../../providers/telegram.provider";

export interface NotificationLogEntry {
  offerId: number;
  price: string | number;
  listPrice: string | number;
  pct: number;
  topics: string[];
  mode: "dry-run" | "telegram";
  ok: boolean;
  error: string | null;
  messages: SentMessage[];
  usualPrice: string | null;
  minPrice: string | null;
  historyDays: number;
  realPct: number | null;
  reason: NotifyReason;
  message: string;
}

export interface NotificationLogRepository {
  insert(entry: NotificationLogEntry): Promise<void>;
}
