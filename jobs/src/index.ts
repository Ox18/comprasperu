/**
 * jb-compras — POC de los 3 jobs (ver diagrama en proyectos/compras):
 *
 *  ingress  (cada minuto)   pide a api-compras unas pocas búsquedas (Render o Mac según la tienda)
 *                           y las guarda con capture_offers(): producto, oferta e historial si cambió.
 *  watcher  (diario 6:00)   vuelve a leer lo que ingress no pudo leer en 20 h (ej.: la Mac estuvo
 *                           apagada) para que todo producto tenga su precio del día.
 *  egress   (cada 2 min)    toma las ofertas vistas desde su última vuelta, «reserva» el aviso con un
 *                           UPDATE ... RETURNING (idempotencia en la columna offers.notified_*) y lo
 *                           registra. En este POC NO llama a Telegram: solo escribe notification_log.
 */
import postgres from "postgres";

export interface Env {
  HYPERDRIVE: Hyperdrive;
  SEND_MODE: string;
  RENDER_API_URL: string;
  MAC_API_URL: string;
  MAC_API_KEY?: string;
  INGRESS_TARGETS_PER_RUN: string;
  WATCHER_TARGETS_PER_RUN: string;
  MIN_DISCOUNT_PCT: string;
}

type Sql = ReturnType<typeof postgres>;
type Target = { id: number; store_slug: string; term: string; runner: "render" | "mac" };

const CRON_JOB: Record<string, "ingress" | "egress" | "watcher"> = {
  "* * * * *": "ingress",
  "*/2 * * * *": "egress",
  "0 11 * * *": "watcher",
};

function db(env: Env): Sql {
  // max 1 conexión por ejecución: Hyperdrive hace el pool.
  return postgres(env.HYPERDRIVE.connectionString, { max: 1, fetch_types: false, prepare: false });
}

// ---------------------------------------------------------------- ingress / watcher

async function capture(env: Env, sql: Sql, t: Target): Promise<Record<string, unknown>> {
  const base = t.runner === "mac" ? env.MAC_API_URL : env.RENDER_API_URL;
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (t.runner === "mac" && env.MAC_API_KEY) headers["x-capture-key"] = env.MAC_API_KEY;
  try {
    const r = await fetch(`${base}/capture`, {
      method: "POST",
      headers,
      body: JSON.stringify({ store: t.store_slug, term: t.term, limit: 40 }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}: ${(await r.text()).slice(0, 300)}`);
    const data = (await r.json()) as { items: unknown[] };
    const [{ res }] = await sql`select capture_offers(${t.store_slug}, ${sql.json(data.items as never)}) as res`;
    await sql`update capture_targets set last_ok_at = now(), last_count = ${data.items.length}, last_error = null
              where id = ${t.id}`;
    return { target: `${t.store_slug}:${t.term}`, runner: t.runner, ...res };
  } catch (e) {
    // Mac apagada, tienda caída o bloqueo: se anota y se sigue con la siguiente.
    const msg = e instanceof Error ? e.message : String(e);
    await sql`update capture_targets set last_error = ${msg.slice(0, 500)} where id = ${t.id}`;
    return { target: `${t.store_slug}:${t.term}`, runner: t.runner, error: msg.slice(0, 200) };
  }
}

/** Reserva N objetivos marcando last_run_at, para que dos ejecuciones no tomen el mismo. */
async function takeTargets(sql: Sql, n: number, onlyStale: boolean): Promise<Target[]> {
  return sql<Target[]>`
    update capture_targets t set last_run_at = now()
     where t.id in (
       select id from capture_targets
        where active
          and (${!onlyStale} or last_ok_at is null or last_ok_at < now() - interval '20 hours')
        order by last_run_at nulls first, id
        limit ${n}
        for update skip locked)
    returning t.id, t.store_slug, t.term, t.runner`;
}

async function ingress(env: Env, sql: Sql) {
  const targets = await takeTargets(sql, Number(env.INGRESS_TARGETS_PER_RUN), false);
  const results = [];
  for (const t of targets) results.push(await capture(env, sql, t));
  return { targets: targets.length, results };
}

async function watcher(env: Env, sql: Sql) {
  const targets = await takeTargets(sql, Number(env.WATCHER_TARGETS_PER_RUN), true);
  const results = [];
  for (const t of targets) results.push(await capture(env, sql, t));
  const [{ stale }] = await sql`select count(*)::int as stale from offers
                                where last_seen < now() - interval '48 hours'`;
  return { targets: targets.length, results, offers_not_seen_48h: stale };
}

// ---------------------------------------------------------------- egress

const PCT_TOPICS = [90, 70, 50, 30];
const PRICE_TOPICS: [number, number | null][] = [[0, 50], [50, 100], [100, 500], [500, 1000], [1000, 2000], [2000, null]];

export function topicsFor(price: number, pct: number): string[] {
  const out: string[] = [];
  const low = PCT_TOPICS.find((p) => pct >= p);
  if (low !== undefined) out.push(`🔥 ${low}% a ${low === 90 ? 100 : PCT_TOPICS[PCT_TOPICS.indexOf(low) - 1]}% Descuento`);
  // Copias a los temas de precio solo desde 70 % de descuento.
  if (pct >= 70) {
    const [a, b] = PRICE_TOPICS.find(([a, b]) => price > a && (b === null || price <= b))!;
    out.push(b === null ? `💰 Más de S/ ${a} Precio` : `💰 S/ ${a} a S/ ${b} Precio`);
  }
  return out;
}

async function send(env: Env, _text: string): Promise<void> {
  if (env.SEND_MODE !== "dry-run") {
    // Candado del POC: aquí no existe el envío real. Se agrega cuando se apruebe pasar a producción.
    throw new Error(`SEND_MODE=${env.SEND_MODE} no soportado en el POC`);
  }
}

async function egress(env: Env, sql: Sql) {
  // El cursor nunca pasa por JavaScript: el driver redondea las horas a milisegundos y Postgres guarda
  // microsegundos, así que se repetirían filas. La base lo lee y lo avanza sola.
  await sql`insert into job_state (job, cursor_at) values ('egress', '-infinity') on conflict (job) do nothing`;
  const minPct = Number(env.MIN_DISCOUNT_PCT);

  const candidates = await sql<{ id: number; price: string; list_price: string; pct: number; title: string;
                                 store_slug: string }[]>`
    select o.id, o.price, o.list_price, o.title, o.store_slug,
           round((1 - o.price / o.list_price) * 100)::int as pct
      from offers o
     where o.last_seen > (select cursor_at from job_state where job = 'egress') and o.in_stock and o.price > 0 and o.list_price > o.price
     order by o.last_seen
     fetch first 300 rows with ties`; // with ties: no corta a la mitad un lote con la misma hora

  let claimed = 0, skipped = 0, below = 0;
  for (const c of candidates) {
    if (c.pct < minPct) { below++; continue; }

    // Idempotencia: verificar y marcar en UNA sentencia. Si no devuelve fila, ya se avisó.
    const won = await sql`
      update offers o set notified_at = now(), notified_price = o.price
       where o.id = ${c.id}
         and (o.notified_at is null
              or o.notified_at < now() - interval '30 days'
              or o.price <= o.notified_price * 0.95)
         and not exists (            -- el mismo producto ya avisado en otra tienda a igual o menor precio
              select 1 from offers s
               where s.product_id = o.product_id and s.id <> o.id
                 and s.notified_at > now() - interval '30 days' and s.notified_price <= o.price)
      returning o.id`;
    if (won.length === 0) { skipped++; continue; }

    const topics = topicsFor(Number(c.price), c.pct);
    let ok = true, error: string | null = null;
    try {
      await send(env, `${c.title} — S/ ${c.price} (-${c.pct}%)`);
    } catch (e) {
      ok = false; error = e instanceof Error ? e.message : String(e);
    }
    await sql`insert into notification_log (offer_id, price, list_price, pct, topic, mode, ok, error)
              values (${c.id}, ${c.price}, ${c.list_price}, ${c.pct}, ${topics.join(" | ")},
                      ${env.SEND_MODE === "dry-run" ? "dry-run" : "telegram"}, ${ok}, ${error})`;
    claimed++;
  }

  if (candidates.length > 0) {
    const ids = candidates.map((c) => c.id);
    await sql`update job_state set cursor_at = (select max(last_seen) from offers where id = any(string_to_array(${ids.join(",")}, ',')::int[]))
              where job = 'egress'`;
  }
  return { candidates: candidates.length, notified: claimed, already_notified: skipped, below_min_pct: below };
}

// ---------------------------------------------------------------- entrada

async function run(job: "ingress" | "egress" | "watcher", env: Env) {
  const sql = db(env);
  try {
    const started = Date.now();
    const result = job === "ingress" ? await ingress(env, sql)
                 : job === "watcher" ? await watcher(env, sql)
                 : await egress(env, sql);
    const summary = { job, ms: Date.now() - started, ...result };
    await sql`insert into job_state (job, last_run_at, last_result) values (${job}, now(), ${sql.json(summary as never)})
              on conflict (job) do update set last_run_at = now(), last_result = excluded.last_result`;
    console.log(JSON.stringify(summary));
    return summary;
  } finally {
    await sql.end({ timeout: 5 });
  }
}

export default {
  async scheduled(event: ScheduledController, env: Env, ctx: ExecutionContext) {
    const job = CRON_JOB[event.cron];
    if (!job) throw new Error(`cron sin job: ${event.cron}`);
    ctx.waitUntil(run(job, env));
  },
  async fetch() {
    return new Response("jb-compras: solo corre por cron\n", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
