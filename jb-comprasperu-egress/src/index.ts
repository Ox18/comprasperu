/**
 * jb-comprasperu-egress (cada 2 min): toma las ofertas vistas desde su última vuelta, «reserva» el aviso
 * con UPDATE ... RETURNING (idempotencia en offers.notified_*) y lo registra en notification_log.
 * Todavía NO llama a Telegram (SEND_MODE=dry-run).
 */
import postgres from "postgres";

export interface Env {
  HYPERDRIVE: Hyperdrive;
  SEND_MODE: string;
  MIN_DISCOUNT_PCT: string;
}

type Sql = ReturnType<typeof postgres>;

function db(env: Env): Sql {
  // max 1 conexión por ejecución: Hyperdrive hace el pool.
  return postgres(env.HYPERDRIVE.connectionString, { max: 1, fetch_types: false, prepare: false });
}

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

async function run(env: Env) {
  const sql = db(env);
  try {
    const started = Date.now();
    const result = await egress(env, sql);
    const summary = { job: "egress", ms: Date.now() - started, ...result };
    await sql`insert into job_state (job, last_run_at, last_result) values (${summary.job}, now(), ${sql.json(summary as never)})
              on conflict (job) do update set last_run_at = now(), last_result = excluded.last_result`;
    console.log(JSON.stringify(summary));
    return summary;
  } finally {
    await sql.end({ timeout: 5 });
  }
}

export default {
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(run(env));
  },
  async fetch() {
    return new Response("jb-comprasperu-egress: solo corre por cron\n", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
