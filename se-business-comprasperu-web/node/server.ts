/**
 * Arranque en Node para Render.   npm run build:node && PORT=8790 node dist/server.mjs
 */
import { createServer } from "node:http";
import { createApp } from "../src/index";

const DEFAULT_SEARCH_STORES = [
  "plazavea", "wong", "metro", "promart", "oechsle", "footloose", "renzocosta", "underarmour", "reebok", "levis",
  "calvinklein", "tottus", "sodimac", "inkafarma", "mifarma", "vans", "columbia", "hushpuppies", "viale", "dunkelvolk",
  "oakley", "implementos",
].join(",");

const handle = createApp({
  DATABASE_URL: process.env.DATABASE_URL ?? "",
  OFFERS_API_URL: process.env.OFFERS_API_URL ?? "",
  OFFERS_API_KEY: process.env.OFFERS_API_KEY,
  SEARCH_STORES: process.env.SEARCH_STORES ?? DEFAULT_SEARCH_STORES,
  WEB_ORIGINS: process.env.WEB_ORIGINS ?? "https://compras-peru.pages.dev,*.compras-peru.pages.dev,http://localhost:5174",
});

const port = Number(process.env.PORT ?? 8790);

createServer(async (req, res) => {
  try {
    const url = `http://${req.headers.host ?? "localhost"}${req.url ?? "/"}`;
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) {
      if (typeof v === "string") headers.set(k, v);
      else if (Array.isArray(v)) headers.set(k, v.join(", "));
    }
    const chunks: Buffer[] = [];
    if (req.method === "POST") for await (const c of req) chunks.push(c as Buffer);
    const body = chunks.length ? Buffer.concat(chunks) : undefined;
    const response = await handle(new Request(url, { method: req.method, headers, body }));
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (e) {
    console.error(e);
    res.writeHead(500, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "error interno" }));
  }
}).listen(port, () => console.log(`se-business-comprasperu-web en :${port}`));
