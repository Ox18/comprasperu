/**
 * jb-comprasperu-watch (varias veces al día): vuelve a leer lo que no tiene precio reciente
 * (ej.: la Mac estuvo apagada) para que todo producto tenga su precio del día.
 * Paso 4 del plan: pedirá cada producto por su id (offers.external_id) a se-business-comprasperu-offers.
 */
import postgres from "postgres";

export interface Env {
  HYPERDRIVE: Hyperdrive;
  RENDER_API_URL: string;
  MAC_API_URL: string;
  MAC_API_KEY?: string;
  WATCHER_TARGETS_PER_RUN: string;
}

type Sql = ReturnType<typeof postgres>;
type Target = { id: number; store_slug: string; term: string; runner: "render" | "mac" };

function db(env: Env): Sql {
  // max 1 conexión por ejecución: Hyperdrive hace el pool.
  return postgres(env.HYPERDRIVE.connectionString, { max: 1, fetch_types: false, prepare: false });
}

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

async function watcher(env: Env, sql: Sql) {
  const targets = await takeTargets(sql, Number(env.WATCHER_TARGETS_PER_RUN), true);
  const results = [];
  for (const t of targets) results.push(await capture(env, sql, t));
  const [{ stale }] = await sql`select count(*)::int as stale from offers
                                where last_seen < now() - interval '48 hours'`;
  return { targets: targets.length, results, offers_not_seen_48h: stale };
}

async function run(env: Env) {
  const sql = db(env);
  try {
    const started = Date.now();
    const result = await watcher(env, sql);
    const summary = { job: "watch", ms: Date.now() - started, ...result };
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
    return new Response("jb-comprasperu-watch: solo corre por cron\n", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
