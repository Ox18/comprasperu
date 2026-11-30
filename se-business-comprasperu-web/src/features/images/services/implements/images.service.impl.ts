import type { ImagesService } from "../images.service";

/** Fotos que el navegador no puede pedir directo (Ripley pide su Referer) o que conviene cachear. Solo estos dominios. */
const ALLOWED = ["ripley.com.pe", "falabella.com.pe", "sodimac.com.pe", "tottus.com.pe", "vteximg.com.br", "vtexassets.com",
  "myshopify.com", "shopify.com", "thenorthface.com.pe", "guess.com.pe", "cloudfront.net", "puma.com", "nike.com.pe",
  "coliseum.com.pe", "converse.com.pe", "newbalance.com.pe", "efe.com.pe", "lacuracao.pe", "marathon.store",
  "implementos.com.pe", "plazavea.com.pe", "vivanda.com.pe"];
const REFERERS: Record<string, string> = { "ripley.com.pe": "https://simple.ripley.com.pe/" };
const CACHE_MAX = 500;

export class ImagesServiceImpl implements ImagesService {
  private cache = new Map<string, { body: ArrayBuffer; type: string }>();

  async get(url: string): Promise<{ body: ArrayBuffer; type: string } | null> {
    let host = "";
    try { host = new URL(url).hostname; } catch { return null; }
    const site = ALLOWED.find((h) => host === h || host.endsWith("." + h));
    if (!url.startsWith("https://") || !site) return null;
    const hit = this.cache.get(url);
    if (hit) { this.cache.delete(url); this.cache.set(url, hit); return hit; }
    const headers: Record<string, string> = { "user-agent": "Mozilla/5.0", accept: "image/avif,image/webp,image/*,*/*;q=0.8" };
    if (REFERERS[site]) headers.referer = REFERERS[site];
    const r = await fetch(url, { headers, signal: AbortSignal.timeout(15_000) }).catch(() => null);
    const type = r?.headers.get("content-type") ?? "";
    if (!r || !r.ok || !type.startsWith("image/")) return null;
    const out = { body: await r.arrayBuffer(), type };
    this.cache.set(url, out);
    if (this.cache.size > CACHE_MAX) this.cache.delete(this.cache.keys().next().value!);
    return out;
  }
}
