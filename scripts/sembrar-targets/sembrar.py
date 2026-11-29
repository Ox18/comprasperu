"""Llena sch_core.t_capture_targets: qué lee jb-comprasperu-ingress, con la estrategia por filtros.

  - VTEX (11 tiendas): mayor descuento p1–p5, nuevos p1–p2, menor precio p1.
  - Shopify (6): mayor descuento p1–p7 (catálogo completo, 250 por página).
  - HTML: sus listados por páginas (Platanitos y Nike ya vienen por mayor descuento).
  - Falabella, Tottus, Sodimac, Ripley y Vivanda: una fila por categoría (mayor descuento, p1). Inkafarma y Mifarma:
    una por departamento. Las categorías se piden a la API de tiendas (GET /categorias): Ripley y Falabella a la de
    la Mac, el resto a la de Render.
  - Inkafarma y Mifarma p1–p10, Puma (sale, hombre, mujer, niños) e Implementos (catálogo completo, sin descuento).
Se puede correr varias veces: no duplica (índice único tienda + término + filtro + página).

    COMPRAS_DB_URL=... STORES_RENDER_URL=http://127.0.0.1:8031 STORES_RENDER_KEY=... STORES_MAC_URL=http://127.0.0.1:8032 \\
      STORES_MAC_KEY=... python sembrar.py [--dry-run] [--sin-categorias] [--sin-mac]
Con la Mac apagada: --sin-mac (no siembra Ripley, Falabella, EFE, La Curacao ni Marathon). Al prenderla, correr sin él.
"""
from __future__ import annotations

import argparse
import os

import httpx
import psycopg

LOCAL = "postgresql://pgadmin:pgadmin@localhost:5432/db_comprasperu"
VTEX = ["plazavea", "wong", "metro", "promart", "oechsle", "footloose", "renzocosta", "underarmour", "reebok",
        "levis", "calvinklein"]
SHOPIFY = ["vans", "columbia", "hushpuppies", "viale", "dunkelvolk", "oakley"]
HTML_PAGES = {"platanitos": 40, "nike": 15, "coliseum": 85, "newbalance": 19, "converse": 15,
              # Magento recuperadas el 2026-11-29 (sale por mayor descuento; EFE y La Curacao, su página de ofertas).
              "thenorthface": 17, "guess": 15, "efe": 78, "curacao": 78}
MAC_HTML = {"efe", "curacao"}                  # responden 426 a los servidores de Render: van a la Mac
ALGOLIA = {"inkafarma": 10, "mifarma": 10}       # descuento ≥ 30 %, 100 por página (más, por departamento)
PUMA = {"/sale": 5, "/hombre": 2, "/mujer": 2, "/ninos": 1}
MARATHON_PAGES = 110                             # catálogo completo de Perú (incluye Adidas), 32 por página
IMPLEMENTOS_PAGES = 60                           # sin precio tachado: catálogo completo, para el historial
BY_CATEGORY = {"falabella": "mac", "ripley": "mac", "tottus": "render", "sodimac": "render", "vivanda": "render",
               "inkafarma": "render", "mifarma": "render"}


def static_targets() -> list[tuple]:
    rows = []
    for s in VTEX:
        rows += [(s, None, "descuento", p, "render") for p in range(1, 6)]
        rows += [(s, None, "nuevos", p, "render") for p in range(1, 3)]
        rows.append((s, None, "menor-precio", 1, "render"))
    for s in SHOPIFY:
        rows += [(s, None, "descuento", p, "render") for p in range(1, 8)]
    for s, pages in HTML_PAGES.items():
        runner = "mac" if s in MAC_HTML else "render"
        rows += [(s, None, "descuento", p, runner) for p in range(1, pages + 1)]
    for s, pages in ALGOLIA.items():
        rows += [(s, None, "descuento", p, "render") for p in range(1, pages + 1)]
    for path, pages in PUMA.items():
        rows += [("puma", path, "descuento", p, "render") for p in range(1, pages + 1)]
    rows += [("implementos", None, "recomendados", p, "render") for p in range(1, IMPLEMENTOS_PAGES + 1)]
    rows += [("marathon", None, "descuento", p, "mac") for p in range(1, MARATHON_PAGES + 1)]
    return rows


def category_targets(skip_mac: bool = False) -> list[tuple]:
    urls = {"render": os.environ.get("STORES_RENDER_URL", "http://127.0.0.1:8031"),
            "mac": os.environ.get("STORES_MAC_URL", "http://127.0.0.1:8032")}
    keys = {"render": os.environ.get("STORES_RENDER_KEY"), "mac": os.environ.get("STORES_MAC_KEY")}
    rows = []
    for store, runner in BY_CATEGORY.items():
        if skip_mac and runner == "mac":
            continue
        headers = {"x-capture-key": keys[runner]} if keys[runner] else {}
        r = httpx.get(f"{urls[runner]}/categorias", params={"tienda": store}, headers=headers, timeout=300)
        r.raise_for_status()
        cats = r.json()["categories"]
        print(f"  {store}: {len(cats)} categorías")
        rows += [(store, c, "descuento", 1, runner) for c in cats]
    return rows


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--sin-categorias", action="store_true", help="solo VTEX, Shopify y HTML")
    ap.add_argument("--sin-mac", action="store_true", help="sin las tiendas de la Mac (mientras esté apagada)")
    a = ap.parse_args()
    rows = static_targets() + ([] if a.sin_categorias else category_targets(skip_mac=a.sin_mac))
    if a.sin_mac:
        rows = [r for r in rows if r[4] != "mac"]
    print(f"{len(rows)} targets")
    if a.dry_run:
        return
    with psycopg.connect(os.environ.get("COMPRAS_DB_URL", LOCAL)) as conn:
        with conn.cursor() as cur:
            cur.executemany("""insert into sch_core.t_capture_targets (store_slug, term, filter, page, runner)
                               values (%s, %s, %s, %s, %s)
                               on conflict (store_slug, coalesce(term, ''), coalesce(filter, ''), page) do nothing""", rows)
        conn.commit()
        n = conn.execute("select count(*) from sch_core.t_capture_targets where active").fetchone()[0]
    print(f"listo: {n} targets activos")


if __name__ == "__main__":
    main()
