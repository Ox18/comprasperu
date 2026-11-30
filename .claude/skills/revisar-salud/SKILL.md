---
name: revisar-salud
description: Revisar si el sistema está sano - APIs arriba, jobs corriendo, fallas recientes y avisos enviados.
---

# Revisar salud

**APIs:**
```bash
curl -s https://se-external-comprasperu-stores.onrender.com/health
curl -s https://se-business-comprasperu-offers.onrender.com/health
curl -s https://se-business-comprasperu-web.onrender.com/health
```

**Base** (conexión desde `~/.config/compras-peru/supabase.env`, sin imprimirla):
```bash
set -a; . ~/.config/compras-peru/supabase.env; set +a; psql "$SUPABASE_POOLER_URL" -c "<consulta>"
```
```sql
-- Vueltas de jobs en las últimas 3 horas
select job, status, count(*) from sch_core.t_job_runs where started_at > now() - interval '3 hours' group by 1, 2;
-- Fallas por tienda y tipo
select job, store_slug, kind, count(*) from sch_core.t_crash_log where created_at > now() - interval '3 hours'
 group by 1, 2, 3 order by 4 desc;
-- Avisos por motivo
select reason, count(*) from sch_core.t_notification_log where created_at > now() - interval '1 day' group by 1;
-- Ofertas en stock sin precio de hoy (lo que falta que watch revise)
select count(*) from sch_core.t_offers where in_stock and last_seen::date < (now() at time zone 'America/Lima')::date;
```

Tipos de falla: `tienda_caida`, `bloqueo` (403/429: no evadir), `mac_apagada`, `timeout`, `datos_invalidos`, `bd`,
`telegram`, `crash`, `otro`. Informar en corto: qué anda, qué falla y desde cuándo.
