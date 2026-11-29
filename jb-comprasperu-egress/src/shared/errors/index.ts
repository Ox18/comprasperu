/** Error de un servicio externo (API de tiendas, Telegram). Se anota y el job sigue. */
export class ProviderError extends Error {
  constructor(public readonly provider: string, message: string, public readonly status?: number) {
    super(`${provider}: ${message}`);
    this.name = "ProviderError";
  }
}

export function errorMessage(e: unknown, max = 300): string {
  return (e instanceof Error ? e.message : String(e)).slice(0, max);
}
