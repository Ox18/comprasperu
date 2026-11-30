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
