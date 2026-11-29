# jb-comprasperu-watch

Worker con cron. Vuelve a pedir por id (`/producto`) las ofertas en stock sin precio de hoy y las guarda con
`capture_offers`; si la tienda ya no la tiene, la marca sin stock. También borra logs de más de 30 días (`purge_job_logs`).
- `WATCH_SKIP_STORES`: tiendas sin lectura por producto. `WATCH_URL_STORES`: se piden por URL.
- Todo error a `t_crash_log`; la vuelta siempre cierra `t_job_runs`.
