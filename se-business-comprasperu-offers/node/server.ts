/**
 * Arranque en Node para Render: el mismo código del Worker (src/index.ts), con las variables de entorno
 * en lugar de los vars/secrets de wrangler.
 *
 *   npm run build:node && PORT=8788 node dist/server.mjs
 */
import { createServer } from "node:http";
import worker, { type Env } from "../src/index";

const env: Env = {
  STORES_RENDER_URL: process.env.STORES_RENDER_URL ?? "",
  STORES_MAC_URL: process.env.STORES_MAC_URL ?? "",
  STORES_RENDER_KEY: process.env.STORES_RENDER_KEY,
  STORES_MAC_KEY: process.env.STORES_MAC_KEY,
  MAC_STORES: process.env.MAC_STORES ?? "ripley,falabella,efe,curacao,marathon",
  OFFERS_API_KEY: process.env.OFFERS_API_KEY,
  DATABASE_URL: process.env.DATABASE_URL,
};

const port = Number(process.env.PORT ?? 8788);

createServer(async (req, res) => {
  try {
    const url = `http://${req.headers.host ?? "localhost"}${req.url ?? "/"}`;
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) {
      if (typeof v === "string") headers.set(k, v);
      else if (Array.isArray(v)) headers.set(k, v.join(", "));
    }
    const response = await worker.fetch(new Request(url, { method: req.method, headers }), env);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (e) {
    console.error(e);
    res.writeHead(500, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "error interno" }));
  }
}).listen(port, () => console.log(`se-business-comprasperu-offers en :${port}`));
