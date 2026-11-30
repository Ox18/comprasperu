# Arquitectura

Colores: verde = web (Cloudflare Pages, cuenta wdelgadoalama) · morado = Render · naranja = jobs (Cloudflare, cuenta
parulitotv) · azul = Supabase. La imagen del README (`arquitectura.png`) se genera de `arquitectura.mmd` con
`npx @mermaid-js/mermaid-cli` (con el Chrome del sistema).

| Pieza | Dónde | Cada cuánto / cómo se publica |
|---|---|---|
| `st-comprasperu-web` | Cloudflare Pages `compras-peru` (wdelgadoalama) | a mano: Actions `deploy-web` o wrangler |
| `st-comprasperu-web/redirect` | Worker `compras-peru` (wdelgadoalama): workers.dev → pages.dev | a mano con wrangler |
| `se-business-comprasperu-web` | Render | solo al mergear si cambia su carpeta |
| `se-business-comprasperu-offers` | Render | solo al mergear si cambia su carpeta |
| `se-external-comprasperu-stores` | Render (rol render) y Mac (rol mac, apagada) | Render: al mergear si cambia su carpeta |
| `jb-comprasperu-ingress` | Cloudflare (parulitotv) | cada minuto · Actions `deploy-workers` |
| `jb-comprasperu-watch` | Cloudflare (parulitotv) | cada 30 min · `deploy-workers` |
| `jb-comprasperu-egress` | Cloudflare (parulitotv) | cada minuto · `deploy-workers` |
| `jb-comprasperu-summary` | Cloudflare (parulitotv) | cada hora · `deploy-workers` |
| `db-core-comprasperu` | Supabase (`sch_core`) + pg_cron cada 30 min | Liquibase al mergear a `master` |

```mermaid
flowchart TB
  USER(["👤 Usuarios"])

  subgraph WEBCF["Cloudflare · cuenta wdelgadoalama"]
    direction TB
    REDIR["compras-peru (Worker)<br/>st-comprasperu-web/redirect<br/>workers.dev → pages.dev"]
    WEBSITE[["st-comprasperu-web<br/>Pages · compras-peru.pages.dev<br/>inicio · buscar · detalle"]]
    REDIR --> WEBSITE
  end

  subgraph RENDER["Render (se redespliega solo la carpeta que cambia)"]
    direction TB
    WEBAPI["se-business-comprasperu-web<br/>API de la web<br/>/api/products · /api/products/:id<br/>/api/stores · /api/categories<br/>/api/img · /api/alerts"]
    OFF["se-business-comprasperu-offers<br/>API Offers (adaptador)<br/>/ofertas · /producto · /buscar"]
    API["se-external-comprasperu-stores · rol render<br/>/ofertas · /producto · /categorias · /buscar<br/>/foto · /resumen/imagen"]
  end

  subgraph MAC["MacBook (apagada por ahora)"]
    APIMAC["se-external-comprasperu-stores · rol mac<br/>Ripley, Falabella, EFE,<br/>La Curacao, Marathon"]
  end

  STORES(["36 tiendas peruanas"])

  subgraph JOBS["Cloudflare Workers (cron) · cuenta parulitotv · Hyperdrive"]
    direction TB
    ING["jb-comprasperu-ingress<br/>cada minuto · tienda + filtro + página"]
    WAT["jb-comprasperu-watch<br/>cada 30 min · productos sin precio de hoy"]
    EGR["jb-comprasperu-egress<br/>cada minuto · histórico + aviso"]
    RES["jb-comprasperu-summary<br/>cada hora · top sin repetir"]
  end

  subgraph DB["db-core-comprasperu · Supabase (sch_core)"]
    direction TB
    P[("t_products · t_offers")]
    H[("t_price_points<br/>solo si cambia")]
    N[("t_notification_log")]
    CFG[("t_capture_targets · t_settings · t_job_state<br/>t_job_runs · t_crash_log")]
    CRON["pg_cron 30 min<br/>refresh_stale_products()"]
    P --> H
    CRON --> P
  end

  TG[["Telegram<br/>temas 🔥 % · 💰 precio<br/>«Resumen del día»"]]

  USER --> REDIR
  USER --> WEBSITE
  WEBSITE --> WEBAPI
  WEBAPI -->|buscar en vivo| OFF
  WEBAPI -->|precios e historial| P
  OFF --> API --> STORES
  OFF -->|Cloudflare Tunnel| APIMAC --> STORES

  ING --> OFF
  WAT --> OFF
  ING -->|capture_offers| P
  WAT -->|capture_offers| P
  RES -.->|corte · summarized_*| CFG
  EGR --> N
  EGR -->|aviso con foto| TG
  RES -->|"pide la imagen"| API
  RES -->|imagen + links| TG
  USER -.->|lee| TG

  classDef web fill:#ecfccb,stroke:#65a30d,color:#1a2e05
  classDef render fill:#ede9fe,stroke:#7c3aed,color:#2e1065
  classDef job fill:#ffedd5,stroke:#ea580c,color:#431407
  classDef db fill:#dbeafe,stroke:#2563eb,color:#172554
  classDef ext fill:#f4f4f5,stroke:#71717a,color:#18181b
  class REDIR,WEBSITE web
  class WEBAPI,OFF,API,APIMAC render
  class ING,WAT,EGR,RES job
  class P,H,N,CFG,CRON db
  class USER,STORES,TG ext
```

## Decisiones

Cada decisión con su fecha. Las del 2026-11-28/29 las tomó Wilmer.

### Captura
- **Filtros en vez de recorrido completo (2026-11-28).** Tottus tiene 1,152 categorías: leerla entera toma más
  de una hora. Se leen solo los listados que la tienda ya ordena: mayor descuento, menor precio, mayor precio,
  nuevos, recomendados, por páginas. `t_capture_targets` guarda tienda + filtro + página (+ categoría en el
  campo `term` para Falabella y Tottus, cuyos listados van siempre por categoría; no ordenan por descuento:
  se usa su evento de ofertas y se ordena por descuento dentro de la página).
- **Un solo código de API de tiendas, dos lugares.** `se-external-comprasperu-stores` en Render (tiendas que
  aceptan servidores) y en la Mac (Ripley, Falabella: Cloudflare devuelve 403 a servidores).
- **El túnel va entre API Offers y la API de la Mac.** Los jobs siempre llaman a `se-business-comprasperu-offers`;
  si la Mac está apagada queda en `t_crash_log` (`mac_apagada`) y `jb-comprasperu-watch` lo recupera después.
- **Dirección de la Mac en la base (2026-11-29).** `sch_core.t_settings` guarda `stores_mac_url` y `mac_stores`; la API
  Offers los lee cada minuto. Si el túnel cambia, se actualiza la fila y no se despliega nada. Sin ajuste o sin base,
  usa sus variables.
- **`jb-comprasperu-watch`** vuelve a pedir, por su id en la tienda (`t_offers.external_id`), las ofertas sin
  precio confirmado hoy. Varias veces al día.

- **Tiendas recuperadas (2026-11-29).** Antes de darlas por perdidas se revisaron las 15 que nadie leía
  (evidencia en `proyectos/compras/evidencias/2026-11-29-examen-tiendas/`). Se suman 10, todas sin saltar protecciones:
  Sodimac (misma plataforma que Falabella), Vivanda (plataforma «cord», 24 por dirección), The North Face y Guess
  (Magento, sale por mayor descuento), EFE y La Curacao (Magento, página de ofertas; su robots.txt prohíbe ordenar; responden 426 a Render, así que
  van por la Mac),
  Inkafarma y Mifarma (el buscador Algolia de su web, con su clave pública), Puma (Salesforce PWA) e Implementos
  (API pública; sin precio tachado, solo historial). Examen profundo: Marathon sí se lee desde la Mac (su tienda /pe tiene
  JSON público por categoría; a los servidores como Render les pide el desafío de Cloudflare, así que va por la Mac) y cubre Adidas (520 productos de
  la marca). Quedan fuera: la web de Adidas (anti-robot de Akamai), que no se evade; Mercado Libre, que necesita una app y su token en developers.mercadolibre.com.pe;
  Real Plaza, que ya no vende online, y Maestro, que redirige a Sodimac.

- **Jobs en la cuenta Cloudflare «parulitotv» (2026-11-29, decisión de Wilmer).** No en wdelgadoalama, para que nada
  lleve su nombre. Cloudflare agrega a cada llamada que sale de un Worker la cabecera `CF-Worker: parulitotv.workers.dev`;
  solo llega a nuestra API en Render (la API de tiendas arma peticiones nuevas, sin reenviar cabeceras). Los jobs no
  tienen dirección pública (`workers_dev: false`). Hyperdrive `comprasperu`. El plan gratis permite 5 crons por cuenta:
  parulitotv usa 1 y los jobs 4.
- **watch cada 30 minutos con prioridades (2026-11-29).** 5 listados + 40 productos por vuelta (tope de 50 llamadas del
  plan gratis). Orden: avisadas en Telegram (7 días), descuento ≥ 30 %, vistas en 7 días, resto. Si una tienda falla, no
  se insiste con ella en esa vuelta. El historial lo arma `capture_offers` por tramos (la regla de siempre).
- **Mac apagada (2026-11-29).** Mientras no esté prendida: targets sembrados con `--sin-mac` y las 5 tiendas de la Mac en
  `WATCH_SKIP_STORES`. Al prenderla: sembrar sin `--sin-mac` y quitarlas de esa variable.
- **Primero los errores de precio (2026-11-29).** ingress lee antes que nada, y cada 20 min, las páginas 1 a 3 de
  «mayor descuento» de cada tienda (sin categoría): ahí salen los errores de precio. El resto, cada hora.
- **egress en modo prueba no marca ofertas** (solo registra en `t_notification_log` con `mode = dry-run`), así el envío
  real de después no las da por avisadas.

### Web (`se-business-comprasperu-web`, 2026-11-30)
- **La web lee la base de los jobs.** compras-peru.pages.dev deja la API vieja del comparador (con su propia copia de
  datos) y usa `se-business-comprasperu-web` en Render, con el **mismo contrato**: la web solo cambia `VITE_API_URL`.
  Las secciones del inicio (Cyber, errores de precio, top, bajaron hoy, compara) son filtros de `/api/products`.
- **Buscar = tiendas en vivo + base.** Con texto, la API pregunta en ese momento a las tiendas con buscador (VTEX,
  Tottus, Sodimac, Shopify, Inkafarma, Mifarma, Implementos) por API Offers → API de tiendas `/buscar`, guarda con
  `capture_offers` (así también suma historial) y responde desde la base. Ripley, Falabella y las de la Mac, cuando la
  Mac esté prendida. Sin buscador público aún: Puma, Marathon, Magento (su robots.txt prohíbe buscar) y Vivanda.
- **Detalle = base.** Precios por tienda y el historial diario desde `t_price_points`; los días sin captura no se inventan.
- **Precio vigente (2026-11-30).** El mejor precio de un producto solo cuenta ofertas vistas en los últimos 3 días, y un
  «antes» de más de 20 veces el precio no cuenta como descuento. `sch_core.refresh_stale_products()` recalcula cada 30 min
  (pg_cron en Supabase) los productos que quedaron con un precio viejo. Antes la web mostraba precios de días atrás.

### Base de datos (`db-core-comprasperu`)
- **Schema `sch_core`, tablas con prefijo `t_` (2026-11-29).** `public` queda como respaldo del comparador.
- **Liquibase y pipeline.** Todo cambio de base es un archivo nuevo en `sql/`. PR → prueba en base vacía;
  merge a `master` → `validate`, `status` y `update` en Supabase. La clave nunca aparece en el log.
- **Sin duplicados.** Producto único por `key`; oferta única por tienda + id de la tienda; historial único por
  oferta + origen + inicio del intervalo. Las cargas usan `ON CONFLICT DO NOTHING`.
- **Historial por intervalos (2026-11-29).** Una fila por precio mientras no cambie (`valid_from` →
  `last_seen_on`). 30 días con el mismo precio = 1 fila. Varios precios el mismo día = queda el más bajo.
  Días sin captura = huecos, no se inventan.
- **Origen del precio (`source`).** `captura` (lo leímos en la tienda) o `compy` (importado). Compy da el mejor
  precio entre todas las tiendas, así que su «tienda» no es exacta: por eso no se mezcla con lo capturado.
- **Migración de `public` (2026-11-29).** Una sola vez, con los mismos id y el historial convertido a intervalos.
- **Fallas en la base (2026-11-29).** `t_job_runs`: una fila por vuelta, que siempre se cierra aunque el job se
  caiga. `t_crash_log`: cada falla con su tipo (`tienda_caida`, `bloqueo`, `mac_apagada`, `timeout`,
  `datos_invalidos`, `bd`, `telegram`, `crash`, `otro`). Si la base no responde, queda en los logs del Worker.
  Se borra lo de más de 30 días.

### Avisos a Telegram (`jb-comprasperu-egress`)
- **Cuándo se avisa (2026-11-29):**
  1. La tienda muestra descuento ≥ 30 %.
  2. **Es una bajada real según el historial** (idea de Christian: 40 → 80 → 40 no es descuento). Con 7 días o
     más de historial en los últimos 60, el precio debe estar bajo el mínimo de esos 60 días o ≥ 5 % bajo el
     precio habitual (el que más días tuvo). Sin historial se avisa igual (`sin_historial`) y desde ahí se guarda.
  3. Primera vez, o **solo si el precio baja** ≥ 5 % respecto al último aviso. No hay re-aviso por tiempo.
  4. No se avisa si el mismo producto ya se avisó en otra tienda a igual o menor precio.
  Si la oferta tiene menos de 7 días de historial (p. ej. tienda nueva como Sodimac), se usa el del producto en todas
  las tiendas (`product_price_stats`: cada día, el precio más bajo entre tiendas). «🔁 Ya avisado a S/ X» solo sale
  cuando bajó ≥ 5 % desde ese aviso.
  Cada aviso guarda en `t_notification_log` el motivo (`minimo_60d`, `bajo_habitual`, `sin_historial`), el precio
  habitual, el mínimo, el descuento real y los ids de los mensajes de Telegram.
  La reserva del aviso es atómica en la base (`UPDATE … RETURNING` sobre `t_offers.notified_*`): nunca se
  manda dos veces aunque corran dos egress a la vez.
- **Sin foto no se avisa (2026-11-29, pedido de Wilmer).** Sodimac, Tottus, The North Face y Guess no dejan a Telegram
  (ni a servicios externos como wsrv.nl: 403) bajar sus fotos. Esas fotos van por `GET /foto?url=` de la API de tiendas
  en Render (solo esos dominios, entrega JPEG); el job no descarga nada. Si la foto igual falla, el aviso no se manda y
  la oferta no se reintenta hasta que cambie su precio.
- **Temas:** «X% a Y% Descuento» 🔥; copias a «S/ X a S/ Y Precio» 💰 solo desde 70 %.
- **Telegram sincronizado con la base:** se guarda el `message_id` de cada aviso en `t_notification_log` para
  editarlo después («ya no está en oferta», «bajó a S/ X»). Los avisos ya enviados se cargan una vez desde
  `avisos-enviados.jsonl` (22,267 desde el 25/11).
- **`jb-comprasperu-summary` (cada hora desde 2026-11-30):** **una sola imagen** con el top en una grilla de dos
  columnas con el marco de la marca (fondo oscuro con brillos lima y dibujitos de %, bolsas y flechas; cada producto con
  puesto, foto, sello de descuento, precio en lima, «antes» tachado y tienda; logo al pie) y el texto con los links.
  **No repite ofertas:** lo que sale queda en `t_offers.summarized_at/summarized_price` y solo vuelve si baja ≥ 5 %. La imagen la arma la API de tiendas (`POST /resumen/imagen`,
  Pillow), porque un Worker gratis no tiene CPU para dibujarla. Si falla, sale solo el texto.

### Forma de trabajo
- **Piezas independientes:** cada carpeta tiene su propio `shared/` y no importa archivos de otra.
- **Capas como `se-business-sales`:** features (route, controller, schemas, services, repositories) con
  interfaz + `implements/`, providers, middlewares, shared.
- **Todo cambio por Pull Request a `master`.** Nada directo.
- **Un pipeline por pieza (2026-11-29).** Cada carpeta tiene su workflow con filtro de rutas: solo corre el de las
  carpetas que cambian. Render vuelve a desplegar un servicio solo si cambia su carpeta (`buildFilter`).
- **Nada se despliega ni arranca** hasta que Wilmer diga «arranca».

## Plan

| # | Paso | Estado |
|---|---|---|
| 1 | Estructura del repo, nombres y capas | hecho (PR #1) |
| 2 | Base: `sch_core`, pipeline, intervalos, `t_crash_log` | hecho (PR #2, #3) |
| 3 | Migrar `public` → `sch_core`; filtros, ids de Telegram, aviso solo si baja, descuento real | hecho (PR #4, #5) |
| 4 | Cargar los avisos ya enviados a Telegram | hecho (PR #6, #9; 22,713 cargados en Supabase) |
| 5 | API de tiendas: VTEX, Falabella/Tottus, Ripley, Shopify, HTML (27 tiendas) | hecho (PR #7, #8, #10, #11) |
| 6 | egress con reglas del bot, envío real y edición; watch por producto; summary con fotos | hecho (PR #12) |
| 7 | Listo para arrancar: siembra de targets, Render, Mac + túnel, despliegue manual, guía | hecho (PR #13) |
| 8 | API de tiendas y API Offers publicadas en Render; un pipeline por pieza | hecho (PR #14, #15) |
| 9 | 11 tiendas recuperadas (36 en total, Marathon incluida) y dirección de la Mac desde la base | hecho (PR #18, #19) |
| 10 | Jobs desplegados en Cloudflare (parulitotv); Mac apagada | hecho (PR #23) |
| 11 | egress y summary mandan al grupo; bot y resumen de la Mac apagados (sus avisos cargados) | hecho (PR #24) |
| 12 | API de la web en el repo: búsqueda en vivo, detalle con historial, precio vigente (3 días) | hecho (PR #34, #35) |
| 13 | La web (`st-comprasperu-web`) vive en el repo y se publica con `deploy-web`; redirección del workers.dev | hecho (PR #36, #37) |
| 14 | Web: rendimiento, cargador con logo, secciones afinadas, filtros y scroll que persisten, celular | hecho (PR #38-#43) |
| 15 | Resumen cada hora, imagen con el marco de la marca, sin repetir ofertas | hecho (PR #44, #45) |
| — | **Arranque** (Render, Mac, Cloudflare, Telegram, apagar el bot de la Mac) | espera «arranca»: [arranque.md](arranque.md) |
