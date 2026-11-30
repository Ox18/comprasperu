export interface ImagesService {
  /** La foto de una tienda conocida (no es proxy abierto), o null. */
  get(url: string): Promise<{ body: ArrayBuffer; type: string } | null>;
}
