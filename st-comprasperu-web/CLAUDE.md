# st-comprasperu-web

Web del comparador (React + Vite + Tailwind/shadcn), publicada en https://compras-peru.pages.dev (Cloudflare Pages,
proyecto `compras-peru`, cuenta distinta a la de los Workers).

- Lee todo de `se-business-comprasperu-web` (`VITE_API_URL` en `.env.production`). No habla con la base ni con tiendas.
- Contrato de la API: `src/api.ts` (tipos iguales a `se-business-comprasperu-web/shared/types`). Si cambia uno, cambiar el otro.
- Local: levantar la API (`se-business-comprasperu-web`, puerto 8790) y `npm run dev` (puerto 5174; `/api` va al 8790).
- Publicar: Actions → `deploy-web` (a mano), o `npm run build` y `npx wrangler@4.137.0 pages deploy dist --project-name compras-peru --branch main`.
- Antes vivía en `compras-comparador/frontend`; desde 2026-11-30 todo cambio va aquí, por PR.
- Redirección: `redirect/` es el Worker `compras-peru` de la cuenta wdelgadoalama; manda la dirección vieja (compras-peru.wdelgadoalama.workers.dev) a la web. Desplegar desde `redirect/` con `XDG_CONFIG_HOME=~/.config/wrangler-wdelgado npx wrangler@4.137.0 deploy`.
