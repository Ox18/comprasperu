import postgres from "postgres";

export type Sql = ReturnType<typeof postgres>;

/** Conexiones que se cierran solas si no se usan. En Render viene de DATABASE_URL. */
export function createDb(connectionString: string, max = 1): Sql {
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(connectionString);
  return postgres(connectionString, {
    max, idle_timeout: 20, connect_timeout: 10, fetch_types: false, prepare: false,
    ssl: local ? false : "require",
  });
}

/** Turnos para la base: con el pooler de Supabase en modo transacción, si postgres.js tiene que encolar una consulta
 *  (más consultas a la vez que conexiones) se queda colgada. Así nunca se piden más de `n` a la vez. */
export function createGate(n: number) {
  let busy = 0;
  const waiting: (() => void)[] = [];
  return async function run<T>(fn: () => Promise<T>): Promise<T> {
    if (busy >= n) await new Promise<void>((r) => waiting.push(r));
    busy++;
    try {
      return await fn();
    } finally {
      busy--;
      waiting.shift()?.();
    }
  };
}
export type Gate = ReturnType<typeof createGate>;
