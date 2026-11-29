export interface TelegramMessage {
  text: string;
  topics: string[];
}

/** Un mensaje enviado: se guarda para poder editarlo después («ya no está en oferta», «bajó a S/ X»). */
export interface SentMessage {
  topic: string;
  chat_id: number | string;
  message_id: number;
}

export interface TelegramProvider {
  readonly mode: "dry-run" | "telegram";
  /** Envía a cada tema y devuelve los mensajes creados (vacío en dry-run). */
  send(message: TelegramMessage): Promise<SentMessage[]>;
}
