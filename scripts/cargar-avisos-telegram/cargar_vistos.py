"""Marca como avisadas las ofertas que el bot de la Mac ya había mandado según su lista de «ya vistos».

El bot guardaba sus avisos en dos lugares: avisos-enviados.jsonl (lo carga cargar.py) y avisados-local.json, con
claves «tienda:id» y «t:<título>» y la hora del aviso (30 días). Algunos avisos (p. ej. los del 25/11 por la noche)
solo están en el segundo. Este script los pasa a la base para que egress no los repita:
  - «tienda:id»  → la oferta con ese id en esa tienda.
  - «t:<título>» → toda oferta cuyo título, comparado como lo hacía el bot (sin tildes, signos ni colores), coincida.
A cada una se le pone notified_at = hora del aviso y notified_price = su precio actual (el del aviso no se guardaba):
egress solo la vuelve a avisar si baja ≥ 5 %. Solo toca ofertas que no estaban marcadas. Se puede correr varias veces.

    COMPRAS_DB_URL=... python cargar_vistos.py --archivo avisados-local.json [--dry-run]
"""
from __future__ import annotations

import argparse
import json
import os
import re
import unicodedata
from datetime import datetime, timezone

import psycopg

# Igual que aviso_local._title_key del bot de la Mac.
COLORS = re.compile(
    r"\b(negro|blanco|azul|rojo|verde|gris|plata|dorado|rosado|morado|amarillo|naranja|"
    r"celeste|beige|marron|plateado|grafito|black|white|blue|silver|gold|gray|grey)\b"
)


def normalize(text: str) -> str:
    text = unicodedata.normalize("NFKD", text or "")
    text = "".join(c for c in text if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", text.lower()).strip()


def title_key(title: str) -> str:
    return " ".join(re.findall(r"[a-z0-9]+", COLORS.sub(" ", normalize(title))))


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--archivo", required=True)
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    seen: dict[str, float] = json.load(open(a.archivo))
    by_id: dict[tuple[str, str], float] = {}
    by_title: dict[str, float] = {}
    for k, ts in seen.items():
        if k.startswith("t:"):
            by_title[k[2:]] = max(ts, by_title.get(k[2:], 0))
        elif ":" in k:
            store, ext = k.split(":", 1)
            by_id[(store, ext)] = max(ts, by_id.get((store, ext), 0))
    print(f"{len(seen)} claves: {len(by_id)} por id, {len(by_title)} por título")

    with psycopg.connect(os.environ["COMPRAS_DB_URL"]) as conn:
        rows = conn.execute("""select id, store_slug, external_id, title from sch_core.t_offers
                                where notified_at is null and price > 0""").fetchall()
        marks: list[tuple[datetime, int]] = []
        hits_id = hits_title = 0
        for oid, store, ext, title in rows:
            ts = by_id.get((store, ext))
            if ts:
                hits_id += 1
            else:
                ts = by_title.get(title_key(title))
                if ts:
                    hits_title += 1
            if ts:
                marks.append((datetime.fromtimestamp(ts, tz=timezone.utc), oid))
        print(f"{len(rows)} ofertas sin marcar; se marcan {len(marks)} ({hits_id} por id, {hits_title} por título)")
        if a.dry_run or not marks:
            return
        with conn.cursor() as cur:
            cur.executemany("""update sch_core.t_offers set notified_at = %s, notified_price = price
                                where id = %s and notified_at is null""", marks)
        conn.commit()
        n = conn.execute("select count(*) from sch_core.t_offers where notified_at is not null").fetchone()[0]
        print(f"listo: {n} ofertas marcadas como avisadas")


if __name__ == "__main__":
    main()
