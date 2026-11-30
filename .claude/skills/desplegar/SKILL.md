---
name: desplegar
description: Cómo se despliega cada pieza (Render, Cloudflare, Supabase) y cómo forzar o revisar un despliegue.
---

# Desplegar

| Pieza | Cómo se despliega |
|---|---|
| `db-core-comprasperu` | Solo al mergear a `master` (pipeline con Liquibase). |
| `se-external-comprasperu-stores` | Render `srv-dc645717lnhs73dv2ga0`: automático al mergear, solo si cambia su carpeta. |
| `se-business-comprasperu-offers` | Render `srv-dc649kh7lnhs73dvdkag`: igual. (El Worker alternativo, con `deploy-workers`.) |
| `se-business-comprasperu-web` | Render (id en el panel): igual. |
| `st-comprasperu-web` | Manual: Actions → `deploy-web` (Cloudflare Pages, proyecto `compras-peru`). |
| `jb-comprasperu-*` | Manual: Actions → `deploy-workers` → elegir la pieza. |

**Forzar un despliegue en Render** (sin mostrar la clave):
```bash
RK=$(security find-generic-password -s render-api-key -w)
curl -s -X POST -H "Authorization: Bearer $RK" https://api.render.com/v1/services/<srv-id>/deploys
curl -s -H "Authorization: Bearer $RK" "https://api.render.com/v1/services/<srv-id>/deploys?limit=1"
```
Variables de Render: `PUT /v1/services/<srv-id>/env-vars/<KEY>` con `{"value": ...}` leyendo el valor de
`~/.config/compras-peru/comprasperu-claves.env`; luego forzar un despliegue.

**Cambiar la dirección de la Mac (túnel) o qué tiendas van a la Mac:** no se despliega, se cambia la base:
`update sch_core.t_settings set value = '<valor>', updated_at = now() where key in ('stores_mac_url' | 'mac_stores');`
En menos de un minuto `GET /health` de la API Offers muestra `"ruteo":"bd"`. `value = null` vuelve a las variables.

**Después de desplegar:** `curl <url>/health`, una llamada real con clave y revisar `t_crash_log`.

**Nunca** sin el OK de Wilmer: cambiar `SEND_MODE` de egress o summary (hoy en `telegram`, envío real al grupo),
volver a prender el bot de la Mac, borrar servicios.
Vuelta atrás: ver `docs/arranque.md`.
