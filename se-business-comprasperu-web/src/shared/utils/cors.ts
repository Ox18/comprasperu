/** La web (compras-peru.pages.dev) llama a esta API desde el navegador: se permite solo su origen. */
export function corsHeaders(request: Request, allowed: string[]): Record<string, string> {
  const origin = request.headers.get("origin") ?? "";
  if (!origin || !allowed.some((a) => a === origin || (a.startsWith("*.") && origin.endsWith(a.slice(1))))) return {};
  return { "access-control-allow-origin": origin, "access-control-allow-methods": "GET, POST, OPTIONS",
           "access-control-allow-headers": "content-type", "access-control-max-age": "86400", vary: "origin" };
}
