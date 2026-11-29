"""Carga una sola vez en sch_core los avisos que el bot ya mandó a Telegram (avisos-enviados.jsonl).

Por cada aviso: producto, oferta, su precio en el historial (con la fecha del aviso) y la marca de «ya avisado»
(t_offers.notified_*) más su fila en t_notification_log. Así egress no los vuelve a avisar salvo que el precio baje.

Los avisos no traen el id de la tienda, solo el link:
  - si la oferta ya existe en sch_core con ese link, se usa su id real;
  - si no, queda con un id provisional 'url:<md5 del link>' y capture_offers le pone el real cuando ingress la vea.

Se puede correr varias veces: no duplica (capture_offers es idempotente y el log se salta lo ya cargado).

    python cargar.py --archivo avisos-enviados.jsonl --dry-run         # solo cuenta
    python cargar.py --archivo avisos-enviados.jsonl                   # base local (db_comprasperu)
    COMPRAS_DB_URL=... python cargar.py --archivo avisos-enviados.jsonl
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from collections import defaultdict
from datetime import datetime
from zoneinfo import ZoneInfo

import psycopg
from psycopg.types.json import Jsonb

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from normalizacion.categorize import classify  # noqa: E402
from normalizacion.matching import product_key  # noqa: E402

LIMA = ZoneInfo("America/Lima")
LOCAL = "postgresql://pgadmin:pgadmin@localhost:5432/db_comprasperu"
STORE_DEFAULT = {
    "plazavea": "alimentos", "wong": "alimentos", "metro": "alimentos", "tottus": "alimentos",
    "promart": "construccion", "sodimac": "construccion", "platanitos": "calzado", "footloose": "calzado",
    "hushpuppies": "calzado", "viale": "calzado", "nike": "calzado", "coliseum": "calzado",
    "newbalance": "calzado", "converse": "calzado", "underarmour": "deportes", "reebok": "calzado",
    "levis": "moda", "calvinklein": "moda", "vans": "calzado", "columbia": "moda",
}
PCT_TOPICS = [90, 70, 50, 30]
PRICE_TOPICS = [(0, 50), (50, 100), (100, 500), (500, 1000), (1000, 2000), (2000, None)]


def topics_for(price: float, pct: int) -> list[str]:
    out = []
    low = next((p for p in PCT_TOPICS if pct >= p), None)
    if low is not None:
        out.append(f"🔥 {low}% a {100 if low == 90 else PCT_TOPICS[PCT_TOPICS.index(low) - 1]}% Descuento")
    if pct >= 70:
        a, b = next((a, b) for a, b in PRICE_TOPICS if price > a and (b is None or price <= b))
        out.append(f"💰 Más de S/ {a} Precio" if b is None else f"💰 S/ {a} a S/ {b} Precio")
    return out


def item_of(r: dict) -> dict:
    category, _ = classify(r["title"], brand=r.get("brand") or "", store_default=STORE_DEFAULT.get(r["store"], "otros"))
    cards = {p["name"]: float(p["price"]) for p in r.get("payments") or [] if p.get("price")}
    card_name, card_price = (min(cards.items(), key=lambda kv: kv[1]) if cards else (None, None))
    return {
        "title": r["title"][:300], "url": r["url"], "price": float(r["price"]),
        "list_price": float(r["list_price"]) if r.get("list_price") else None,
        "card_price": card_price, "card_name": card_name, "card_prices": cards or None,
        "in_stock": True, "brand": (r.get("brand") or "")[:80], "category": category,
        "key": product_key(r["title"], r.get("brand") or "", category),
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--archivo", required=True)
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()

    rows = [json.loads(line) for line in open(a.archivo, encoding="utf-8") if line.strip()]
    rows = [r for r in rows if r.get("kind") == "oferton" and r.get("url") and r.get("price")]
    rows.sort(key=lambda r: r["at"])
    st = {"avisos": len(rows), "con_oferta_existente": 0, "provisionales": 0, "guardados": 0,
          "omitidos": 0, "historial_nuevo": 0, "marcados_avisados": 0, "log_nuevo": 0}

    with psycopg.connect(os.environ.get("COMPRAS_DB_URL", LOCAL)) as conn:
        existing = {(s, u): e for s, u, e in conn.execute(
            "select store_slug, sch_core.norm_url(url), external_id from sch_core.t_offers")}
        stores = {s for (s,) in conn.execute("select slug from sch_core.t_stores")}
        by_batch: dict[tuple[str, str], list[tuple[dict, dict]]] = defaultdict(list)
        for r in rows:
            if r["store"] not in stores:
                st["omitidos"] += 1
                continue
            norm = conn.execute("select sch_core.norm_url(%s), sch_core.url_external_id(%s)", (r["url"], r["url"])).fetchone()
            ext = existing.get((r["store"], norm[0]))
            st["con_oferta_existente" if ext else "provisionales"] += 1
            it = item_of(r) | {"external_id": ext or norm[1]}
            day = datetime.fromisoformat(r["at"]).replace(tzinfo=LIMA).date().isoformat()
            by_batch[(r["store"], day)].append((r, it))
        if a.dry_run:
            print(json.dumps(st, ensure_ascii=False, indent=1))
            return

        for n, ((store, day), pairs) in enumerate(sorted(by_batch.items(), key=lambda kv: kv[0][1]), 1):
            res = conn.execute("select sch_core.capture_offers(%s, %s, %s)",
                               (store, Jsonb([it for _, it in pairs]), day)).fetchone()[0]
            st["guardados"] += res["saved"]; st["omitidos"] += res["skipped"]; st["historial_nuevo"] += res["new_points"]
            for r, it in pairs:
                at = datetime.fromisoformat(r["at"]).replace(tzinfo=LIMA)
                oid = conn.execute("select id from sch_core.t_offers where store_slug = %s and external_id = %s",
                                   (store, it["external_id"])).fetchone()
                if not oid:
                    continue
                cur = conn.execute("""update sch_core.t_offers set notified_at = %s, notified_price = %s
                                       where id = %s and (notified_at is null or notified_at < %s)""",
                                   (at, it["price"], oid[0], at))
                st["marcados_avisados"] += cur.rowcount
                cur = conn.execute("""insert into sch_core.t_notification_log
                                        (offer_id, price, list_price, pct, topic, mode, ok, reason, created_at)
                                      select %s, %s, %s, %s, %s, 'telegram', true, 'importado', %s
                                       where not exists (select 1 from sch_core.t_notification_log
                                                          where offer_id = %s and created_at = %s)""",
                                   (oid[0], it["price"], it["list_price"], r.get("pct"),
                                    " | ".join(topics_for(it["price"], int(r.get("pct") or 0))), at, oid[0], at))
                st["log_nuevo"] += cur.rowcount
            conn.commit()
            if n % 50 == 0:
                print(f"  {n}/{len(by_batch)} tandas…", flush=True)
    print(json.dumps(st, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
