# jb-comprasperu-ingress

Worker con cron. Lee `t_capture_targets` (tienda + filtro + página + categoría), pide `/ofertas` a la API Offers y guarda
con `sch_core.capture_offers`. Probar: `npx tsc --noEmit`; local con `npm run dev` y `/__scheduled` (skill `probar-local`).
- Todo error va a `t_crash_log` con su tipo; la vuelta siempre se cierra en `t_job_runs` (`runJob`).
- `INGRESS_RUNNER` (`render` en `wrangler.jsonc`): solo toma targets con ese `runner`; vacío = todos. Al prender la Mac,
  vaciarlo (o correr otro ingress con `mac`) para que se lean también sus tiendas.
- Los targets se siembran con `scripts/sembrar-targets`. Despliegue manual (Actions → `deploy-workers`).
