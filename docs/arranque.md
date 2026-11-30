# Arranque («arranca»)

El arranque se hizo el 2026-11-29 (PR #23 y #24), salvo la Mac (paso 2), que sigue apagada. Esta guía queda como
registro y para rehacer una pieza, en este orden. Cada paso se puede verificar antes de seguir y tiene vuelta atrás.

## 0. Antes de empezar
- **Cambiar la contraseña de la base en Supabase** (Project Settings → Database). Después actualizar:
  `~/.config/compras-peru/supabase.env`, el secreto `SUPABASE_POOLER_URL` de GitHub y la variable de la API del
  comparador en Render.
- Cuenta de Cloudflare de los jobs (y del Worker alternativo de API Offers): `parulitotv`, no `wdelgadoalama`
  (decisión del 2026-11-29, ver `arquitectura.md`). La web (Pages) y `redirect/` van en otra cuenta
  (ver `st-comprasperu-web/CLAUDE.md`). Revisar con `npx wrangler whoami` antes de desplegar.
- Generar 3 claves y guardarlas solo en `~/.config/compras-peru/comprasperu-claves.env` (chmod 600):
  `STORES_RENDER_KEY`, `STORES_MAC_KEY`, `OFFERS_API_KEY` (por ejemplo `openssl rand -hex 32`).

## 1. API de tiendas en Render (`se-external-comprasperu-stores`, rol render)
**Hecho el 2026-11-29**: servicio `srv-dc645717lnhs73dv2ga0`, creado con la API de Render y `CAPTURE_KEY` ya puesta.
1. Render → New → Blueprint → este repo (`render.yaml`). En el panel, `CAPTURE_KEY` = `STORES_RENDER_KEY`.
2. Manual Deploy. Verificar: `curl https://se-external-comprasperu-stores.onrender.com/health`.

## 1b. API Offers en Render (`se-business-comprasperu-offers`)
**Hecho el 2026-11-29** a pedido de Wilmer: el mismo código del Worker arrancado con Node (`node/server.ts`).
Los jobs usan su dirección en `OFFERS_API_URL`. El Worker de Cloudflare queda como alternativa.

## 2. API de tiendas en la Mac (rol mac: Ripley, Falabella, EFE, La Curacao y Marathon)
**Pendiente:** la Mac sigue apagada (ver «Mac apagada» en `arquitectura.md`).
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
**Hecho el 2026-11-29** (PR #23): Hyperdrive `comprasperu` creado, su id ya está en los 4 `jb-comprasperu-*/wrangler.jsonc`,
e ingress y watch apuntan a la API Offers de Render (https://se-business-comprasperu-offers.onrender.com).
1. Hyperdrive hacia Supabase (pooler, modo sesión):
   `npx wrangler hyperdrive create comprasperu --connection-string="$SUPABASE_POOLER_URL"`.
   Poner su id en los 4 `jb-comprasperu-*/wrangler.jsonc` **por PR**.
2. En el mismo PR: `STORES_RENDER_URL` y `STORES_MAC_URL` reales en `se-business-comprasperu-offers/wrangler.jsonc`
   (solo si se usa el Worker alternativo), y `OFFERS_API_URL` en ingress y watch (hoy, la API Offers de Render).
3. Secretos (`npx wrangler secret put …` en cada carpeta):
   - API Offers: `STORES_RENDER_KEY`, `STORES_MAC_KEY`, `OFFERS_API_KEY`.
   - ingress y watch: `OFFERS_API_KEY`.
   - egress y summary: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` (los de `~/.config/compras-peru/vigilante.env`).
4. GitHub → Settings → Secrets: `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID` (para `deploy-workers`).

## 4. Datos
**Hecho el 2026-11-29**: avisos del bot cargados y targets sembrados con `--sin-mac` (la Mac está apagada).
1. Últimos avisos del bot: `scripts/cargar-avisos-telegram` (solo agrega los nuevos).
2. Qué leer: `scripts/sembrar-targets` (≈3,200 targets; idempotente).

## 5. Desplegar en dry-run (sin Telegram)
**Hecho el 2026-11-29** (PR #23).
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
**Hecho el 2026-11-29** (PR #24): egress y summary mandan al grupo; el bot y el resumen de la Mac están apagados.
1. Apagar el bot y el resumen de la Mac:
   `launchctl bootout gui/$(id -u)/com.wilmer.compras-vigilante` y `…/com.wilmer.compras-resumen`.
2. Cargar por última vez sus avisos (`scripts/cargar-avisos-telegram`) para que no se repitan.
3. PR con `SEND_MODE: "telegram"` en egress y summary → deploy-workers de esos dos.
4. Mirar el grupo y `t_notification_log` la primera hora.

## Vuelta atrás
- Telegram: PR con `SEND_MODE: "dry-run"` y deploy de egress/summary; volver a cargar el bot de la Mac con
  `launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.wilmer.compras-vigilante.plist`.
- Jobs: `npx wrangler delete` en la carpeta del job, o quitar sus crons.
- Base: casi todos los cambios de Liquibase tienen su `--rollback`, con estas excepciones:
  - `001` y `002` no tienen.
  - Los dos de `013` son `SELECT 1`: no devuelven la `refresh_product_summary` anterior ni quitan el pg_cron.
  - El de `006` vacía con `TRUNCATE … CASCADE` todos los datos de negocio (incluido `t_notification_log`).

  El pipeline no prueba ningún rollback. `public` sigue intacto como respaldo.
