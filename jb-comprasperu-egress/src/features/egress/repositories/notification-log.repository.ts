export interface NotificationLogEntry {
  offerId: number;
  price: string | number;
  listPrice: string | number;
  pct: number;
  topics: string[];
  mode: "dry-run" | "telegram";
  ok: boolean;
  error: string | null;
}

export interface NotificationLogRepository {
  insert(entry: NotificationLogEntry): Promise<void>;
}
