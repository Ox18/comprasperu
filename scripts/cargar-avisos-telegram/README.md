# cargar-avisos-telegram

Carga **una sola vez** en `sch_core` los avisos que el bot de la Mac ya mandó a Telegram
(`www-compras/backend/data/avisos-enviados.jsonl`, desde el 2026-11-25).

Por cada aviso guarda el producto, la oferta, su precio en el historial (con la fecha del aviso), la marca
«ya avisado» (`t_offers.notified_*`) y su fila en `t_notification_log` (`reason = importado`). Así egress no los
vuelve a avisar, salvo que el precio baje.

Los avisos solo traen el link, no el id de la tienda. Si la oferta ya existe se usa su id real; si no, queda con
un id provisional (`url:<md5 del link>`) y `capture_offers` le pone el real cuando ingress la vea (sin duplicar).

```
pip install -r requirements.txt
python cargar.py --archivo avisos-enviados.jsonl --dry-run      # solo cuenta
COMPRAS_DB_URL=postgresql://... python cargar.py --archivo avisos-enviados.jsonl
```

Se puede correr varias veces: solo agrega lo nuevo. `normalizacion/` es una copia de `categorize.py` y
`matching.py` del comparador (misma clave de producto que usará la API de tiendas).

## `cargar_vistos.py` (lista de «ya vistos» del bot)

El bot también guardaba `avisados-local.json` (claves `tienda:id` y `t:<título>`, 30 días). Algunos avisos solo están
ahí (p. ej. los del 25/11 por la noche). `cargar_vistos.py` marca esas ofertas como avisadas (por id o por título sin
tildes, signos ni colores) para que egress no las repita. Corrido el 2026-11-29: 1,364 ofertas.

```
COMPRAS_DB_URL=postgresql://... python cargar_vistos.py --archivo avisados-local.json [--dry-run]
```
