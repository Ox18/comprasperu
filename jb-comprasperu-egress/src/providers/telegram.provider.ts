export interface TelegramMessage {
  text: string;
  topics: string[];
}

export interface TelegramProvider {
  readonly mode: "dry-run" | "telegram";
  /** Devuelve el message_id (null en dry-run), para poder editar el aviso después. */
  send(message: TelegramMessage): Promise<number | null>;
}
