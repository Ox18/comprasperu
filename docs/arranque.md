# Arranque («arranca»)

Todo el código está listo y probado en local. Nada de esto se ha ejecutado: se hace cuando Wilmer diga **«arranca»**,
en este orden. Cada paso se puede verificar antes de seguir y tiene vuelta atrás.

## 0. Antes de empezar
- **Cambiar la contraseña de la base en Supabase** (Project Settings → Database). Después actualizar:
  `~/.config/compras-peru/supabase.env`, el secreto `SUPABASE_POOLER_URL` de GitHub y la variable de la API del
  comparador en Render.
- Cuenta de Cloudflare: la principal (`wdelgadoalama`). Revisar con `npx wrangler whoami`.
- Generar 3 claves y guardarlas solo en `~/.config/compras-peru/comprasperu-claves.env` (chmod 600):
  `STORES_RENDER_KEY`, `STORES_MAC_KEY`, `OFFERS_API_KEY` (por ejemplo `openssl rand -hex 32`).

## 1. API de tiendas en Render (`se-external-comprasperu-stores`, rol render)
**Hecho el 2026-11-29**: servicio `srv-dc645717lnhs73dv2ga0`, creado con la API de Render y `CAPTURE_KEY` ya puesta.
1. Render → New → Blueprint → este repo (`render.yaml`). En el panel, `CAPTURE_KEY` = `STORES_RENDER_KEY`.
2. Manual Deploy. Verificar: `curl https://se-external-comprasperu-stores.onrender.com/health`.

## 1b. API Offers en Render (`se-business-comprasperu-offers`)
**Hecho el 2026-11-29** a pedido de Wilmer: el mismo código del Worker arrancado con Node (`node/server.ts`).
Los jobs usan su dirección en `OFFERS_API_URL`. El Worker de Cloudflare queda como alternativa.

## 2. API de tiendas en la Mac (rol mac: Ripley y Falabella)
1. `cd se-external-comprasperu-stores && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt`
2. `~/.config/compras-peru/stores-mac.env` con `CAPTURE_KEY=<STORES_MAC_KEY>` (chmod 600).
3. `cp deploy/mac/com.comprasperu.stores-mac.plist ~/Library/LaunchAgents/ && launchctl load ~/Library/LaunchAgents/com.comprasperu.stores-mac.plist`
4. Túnel: `cloudflared tunnel create comprasperu-mac`, completar `deploy/mac/cloudflared-config.yml`,
   `cloudflared tunnel route dns comprasperu-mac stores-mac.<dominio>` y dejarlo como servicio (`cloudflared service install`).
5. Verificar desde fuera: `curl https://stores-mac.<dominio>/health`.
6. Poner la dirección en la base (sin desplegar nada; la API Offers la toma en menos de un minuto):
   `update sch_core.t_settings set value = 'https://stores-mac.<dominio>', updated_at = now() where key = 'stores_mac_url';`
   Si el túnel cambia de dirección, se repite solo este paso. Comprobar con `GET /health` de la API Offers (`"ruteo":"bd"`).

## 3. Cloudflare
1. Hyperdrive hacia Supabase (pooler, modo sesión):
   `npx wrangler hyperdrive create comprasperu --connection-string="$SUPABASE_POOLER_URL"`.
   Poner el id en los 4 `jb-comprasperu-*/wrangler.jsonc` (`REEMPLAZAR-AL-ARRANCAR`) **por PR**.
2. En el mismo PR: `STORES_RENDER_URL` y `STORES_MAC_URL` reales en `se-business-comprasperu-offers/wrangler.jsonc`, y
   `OFFERS_API_URL` (la del Worker de API Offers) en ingress y watch.
3. Secretos (`npx wrangler secret put …` en cada carpeta):
   - API Offers: `STORES_RENDER_KEY`, `STORES_MAC_KEY`, `OFFERS_API_KEY`.
   - ingress y watch: `OFFERS_API_KEY`.
   - egress y summary: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` (los de `~/.config/compras-peru/vigilante.env`).
4. GitHub → Settings → Secrets: `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID` (para `deploy-workers`).

## 4. Datos
1. Últimos avisos del bot: `scripts/cargar-avisos-telegram` (solo agrega los nuevos).
2. Qué leer: `scripts/sembrar-targets` (≈3,200 targets; idempotente).

## 5. Desplegar en dry-run (sin Telegram)
Actions → **deploy-workers** → en este orden: `se-business-comprasperu-offers`, `jb-comprasperu-ingress`,
`jb-comprasperu-watch`, `jb-comprasperu-egress`, `jb-comprasperu-summary` (egress y summary siguen en `dry-run`).
Dejarlo correr unas horas y revisar:

```sql
select job, status, count(*) from sch_core.t_job_runs where started_at > now() - interval '3 hours' group by 1, 2;
select job, store_slug, kind, count(*) from sch_core.t_crash_log where created_at > now() - interval '3 hours'
 group by 1, 2, 3 order by 4 desc;
select reason, count(*) from sch_core.t_notification_log where created_at > now() - interval '3 hours' group by 1;
```

## 6. Pasar a Telegram (reemplaza al bot de la Mac)
1. Apagar el bot y el resumen de la Mac:
   `launchctl bootout gui/$(id -u)/com.wilmer.compras-vigilante` y `…/com.wilmer.compras-resumen`.
2. Cargar por última vez sus avisos (`scripts/cargar-avisos-telegram`) para que no se repitan.
3. PR con `SEND_MODE: "telegram"` en egress y summary → deploy-workers de esos dos.
4. Mirar el grupo y `t_notification_log` la primera hora.

## Vuelta atrás
- Telegram: PR con `SEND_MODE: "dry-run"` y deploy de egress/summary; volver a cargar el bot de la Mac con
  `launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.wilmer.compras-vigilante.plist`.
- Jobs: `npx wrangler delete` en la carpeta del job, o quitar sus crons.
- Base: cada cambio de Liquibase tiene su `--rollback`. `public` sigue intacto como respaldo.
