export interface TelegramProvider {
  readonly mode: "dry-run" | "telegram";
  /** Una sola imagen con el top (si la hay) seguida del texto del resumen, en un tema. */
  sendSummary(thread: number, image: Uint8Array | null, text: string): Promise<number[]>;
}
