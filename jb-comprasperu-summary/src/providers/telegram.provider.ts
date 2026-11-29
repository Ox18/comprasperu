export interface TelegramProvider {
  readonly mode: "dry-run" | "telegram";
  /** Álbum de fotos (hasta 10) seguido del texto del resumen, en un tema. */
  sendSummary(thread: number, photos: string[], text: string): Promise<number[]>;
}
