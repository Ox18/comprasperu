# Arquitectura

```mermaid
flowchart LR
  subgraph JOBS["Cloudflare Workers (cron)"]
    ING["jb-comprasperu-ingress<br/>tienda + filtro + página"]
    EGR["jb-comprasperu-egress<br/>histórico + aviso Telegram"]
    WAT["jb-comprasperu-watch<br/>productos sin precio de hoy"]
    RES["jb-comprasperu-summary<br/>texto + imagen, varias veces al día"]
  end

  OFF["se-business-comprasperu-offers<br/>API Offers (adaptador)<br/>/ofertas?tienda&filtro&limite&page<br/>/producto?tienda&id"]

  subgraph RENDER["Render"]
    API["se-external-comprasperu-stores<br/>rol render<br/>tiendas sin anti-robot"]
  end
  subgraph MAC["MacBook"]
    APIMAC["se-external-comprasperu-stores<br/>rol mac<br/>Ripley, Falabella"]
  end
  PROXY["Cloudflare Tunnel + clave"]

  ING --> OFF
  WAT --> OFF
  OFF -->|"tottus, metro, plazavea, oechsle…"| API
  OFF -->|"ripley, falabella"| PROXY --> APIMAC

  subgraph DB["db-core-comprasperu · Supabase (PostgreSQL)"]
    P[(products / offers<br/>external_id + url)]
    H[(price_points<br/>solo si cambia)]
    N[(notification_log<br/>+ telegram message_id)]
  end

  ING -->|capture_offers| P
  WAT -->|capture_offers| P
  P --> H
  EGR -->|nuevos y bajas| P
  EGR --> N
  EGR -->|sendPhoto| TG[[Telegram]]
  EGR -.->|editMessage si cambia| TG
  RES -->|mejores del día| P
  RES -->|collage| TG

  OLD["avisos ya enviados<br/>(avisos-enviados.jsonl, D1)"] -.->|carga única| P
```

## Decisiones

- **Filtros en vez de recorrido completo.** Tottus tiene 1,152 categorías: leerla entera toma más de una hora.
  Con «mayor descuento / menor precio / más nuevos» por páginas se lee en minutos.
- **Un solo código de API, dos roles.** Render no entra a Ripley ni Falabella (Cloudflare devuelve 403), la Mac sí.
- **El túnel va entre API Offers y la API de la Mac.** Los jobs siempre llaman a API Offers; si la Mac está
  apagada, el error queda anotado y `jb-comprasperu-watch` lo recupera después.
- **`jb-comprasperu-watch` usa el id de la tienda** (`offers.external_id` / `url`) para pedir solo ese producto.
- **Telegram sincronizado con la base:** desde ahora se guarda el `message_id` de cada aviso para poder editarlo
  («ya no está en oferta», «bajó a S/ X»). Los avisos antiguos se cargan una vez desde `avisos-enviados.jsonl`.

## Plan

1. Estructura del repo con la convención de nombres (esta rama).
2. Cargar a Supabase los avisos ya enviados (22,267 desde el 25/11; revisar D1 para los anteriores).
3. `se-external-comprasperu-stores` y `se-business-comprasperu-offers` con `/ofertas` (filtros por tienda) y `/producto`.
4. `jb-comprasperu-watch` y `jb-comprasperu-summary`; `jb-comprasperu-egress` con envío real y `message_id`.
5. Túnel de Cloudflare para la Mac y despliegue.
