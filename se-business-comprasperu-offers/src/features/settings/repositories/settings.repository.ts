/** Ajustes guardados en sch_core.t_settings (clave → valor; null = sin ajuste). */
export interface SettingsRepository {
  all(): Promise<Record<string, string | null>>;
}
