import postgres from "postgres";

export type Sql = ReturnType<typeof postgres>;

/** Una sola conexión, que se cierra sola si no se usa. En Render viene de DATABASE_URL; en Cloudflare, de Hyperdrive. */
export function createDb(connectionString: string): Sql {
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(connectionString);
  return postgres(connectionString, {
    max: 1, idle_timeout: 20, connect_timeout: 10, fetch_types: false, prepare: false,
    ssl: local ? false : "require",
  });
}
