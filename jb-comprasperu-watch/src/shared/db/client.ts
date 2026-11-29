import postgres from "postgres";

export type Sql = ReturnType<typeof postgres>;

/** Una conexión por ejecución: Hyperdrive hace el pool. */
export function createDb(hyperdrive: Hyperdrive): Sql {
  return postgres(hyperdrive.connectionString, { max: 1, fetch_types: false, prepare: false });
}
