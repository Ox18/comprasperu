export interface TelegramMessage {
  text: string;        // HTML
  imageUrl: string;
  linkUrl: string;
  threads: number[];   // temas (message_thread_id)
}

/** Un mensaje enviado: se guarda para poder editarlo después («ya no está en oferta»). */
export interface SentMessage {
  topic: string;
  chat_id: number | string;
  message_id: number;
  kind: "photo" | "text";
}

export interface TelegramProvider {
  readonly mode: "dry-run" | "telegram";
  /** Envía a cada tema y devuelve los mensajes creados (vacío en dry-run). */
  send(message: TelegramMessage): Promise<SentMessage[]>;
  /** Cambia el texto de un mensaje ya enviado. */
  edit(message: SentMessage, text: string): Promise<void>;
}
