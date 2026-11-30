"""Diagrama de contenedores (estilo C4) de Compras Perú, horizontal.

Uso: python3 docs/diagrama.py /tmp/a.svg  y luego captura con Chrome headless (ver CLAUDE.md).
Las tablas que usa cada pieza van como insignias (A = tablas, B = registro de fallas, C = temas de Telegram,
D = conexión Hyperdrive) para no cruzar el dibujo con líneas hacia la base.
"""
import html
import sys

W, H = 3000, 1780
BLUE, BLUE_D = "#4f9fd6", "#3b7fb4"
GREY, GREY_D = "#8c8597", "#6f6879"
PERSON = "#2b5fa8"
BADGE = {"A": "#c13bd4", "B": "#d6336c", "C": "#7a9a2e", "D": "#7c4dff"}
out: list[str] = []
e = html.escape


def group(x, y, w, h, title, fill, stroke, dashed=False, plain=True):
    if plain and fill != "#f6e3fb":  # sin fondos de color: solo un borde gris, como el C4 de referencia
        fill, stroke, dashed = "none", "#9ca3af", True
    dash = 'stroke-dasharray="10 7"' if dashed else ""
    out.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" fill="{fill}" stroke="{stroke}" stroke-width="2.5" {dash}/>')
    if title:
        out.append(f'<text x="{x + 14}" y="{y + 26}" font-size="17" font-weight="700" fill="#4b5563">{e(title)}</text>')


def badges(x_right, y, codes, r=17):
    for i, c in enumerate(reversed(codes)):
        cx = x_right - r - i * (2 * r + 3)
        out.append(f'<circle cx="{cx}" cy="{y}" r="{r}" fill="{BADGE[c[0]]}" stroke="#fff" stroke-width="2"/>')
        out.append(f'<text x="{cx}" y="{y + r * .36}" font-size="{r * .95:.0f}" font-weight="800" fill="#fff" text-anchor="middle">{c}</text>')


def badge_rows(x, y, h, codes):
    """Como en el C4 de referencia: una fila por tipo (A, B, C, D) a la derecha, con su flecha de color."""
    rows = [[c for c in codes if c[0] == k] for k in "ABCD"]
    rows = [r for r in rows if r]
    y0 = y + h / 2 - (len(rows) - 1) * 18
    for i, row in enumerate(rows):
        ry = y0 + i * 36
        col = BADGE[row[0][0]]
        out.append(f'<line x1="{x}" y1="{ry}" x2="{x + 44}" y2="{ry}" stroke="{col}" stroke-width="2" marker-end="url(#m{row[0][0]})"/>')
        badges(x + 50 + len(row) * 37, ry, row)


def badge_up(cx, y_top, codes):
    """Insignias en fila encima de la caja, con flecha hacia arriba."""
    col = BADGE[codes[0][0]]
    out.append(f'<line x1="{cx}" y1="{y_top}" x2="{cx}" y2="{y_top - 26}" stroke="{col}" stroke-width="2" marker-end="url(#m{codes[0][0]})"/>')
    badges(cx + len(codes) * 37 / 2, y_top - 46, codes)


def box(x, y, name, tech, desc, w=320, h=124, color=BLUE, stroke=BLUE_D, dashed=False, codes=()):
    dash = 'stroke-dasharray="9 6"' if dashed else ""
    out.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" fill="{color}" stroke="{stroke}" stroke-width="2" {dash}/>')
    out.append(f'<text x="{x + w / 2}" y="{y + 36}" font-size="21" font-weight="700" fill="#fff" text-anchor="middle">{e(name)}</text>')
    out.append(f'<text x="{x + w / 2}" y="{y + 60}" font-size="14" fill="#e8f2fb" text-anchor="middle">[{e(tech)}]</text>')
    for i, line in enumerate(desc):
        out.append(f'<text x="{x + w / 2}" y="{y + 88 + i * 20}" font-size="15.5" fill="#fff" text-anchor="middle">{e(line)}</text>')
    if codes == "up":
        pass
    elif codes:
        badge_rows(x + w, y, h, codes)


def db(x, y, code, name, tech, desc, w=300, h=118):
    out.append(f'<path d="M{x},{y + 14} a{w / 2},14 0 0,0 {w},0 a{w / 2},14 0 0,0 {-w},0 v{h - 28} a{w / 2},14 0 0,0 {w},0 v{-(h - 28)}" '
               f'fill="{BLUE}" stroke="{BLUE_D}" stroke-width="2"/>')
    out.append(f'<text x="{x + w / 2}" y="{y + 52}" font-size="19" font-weight="700" fill="#fff" text-anchor="middle">{e(name)}</text>')
    out.append(f'<text x="{x + w / 2}" y="{y + 74}" font-size="13.5" fill="#e8f2fb" text-anchor="middle">[{e(tech)}]</text>')
    out.append(f'<text x="{x + w / 2}" y="{y + 96}" font-size="14.5" fill="#fff" text-anchor="middle">{e(desc)}</text>')
    cx, cy = x - 44, y + h / 2
    out.append(f'<line x1="{cx + 17}" y1="{cy}" x2="{x - 4}" y2="{cy}" stroke="{BADGE[code[0]]}" stroke-width="2" marker-end="url(#m{code[0]})"/>')
    badges(cx + 17, cy, [code])


def person(cx, cy, name, desc):
    out.append(f'<rect x="{cx - 105}" y="{cy - 40}" width="210" height="120" rx="40" fill="{PERSON}" stroke="#1f4a86" stroke-width="2"/>')
    out.append(f'<circle cx="{cx}" cy="{cy - 62}" r="46" fill="{PERSON}" stroke="#1f4a86" stroke-width="2"/>')
    out.append(f'<text x="{cx}" y="{cy + 8}" font-size="21" font-weight="700" fill="#fff" text-anchor="middle">{e(name)}</text>')
    out.append(f'<text x="{cx}" y="{cy + 30}" font-size="14" fill="#dbe7f7" text-anchor="middle">[Persona]</text>')
    out.append(f'<text x="{cx}" y="{cy + 54}" font-size="15" fill="#fff" text-anchor="middle">{e(desc)}</text>')


def external(x, y, name, tech, desc, w=280, h=124):
    group(x - 15, y - 15, w + 30, h + 30, None, "#f6e3fb", "#d38ae6")
    box(x, y, name, tech, desc, w, h, GREY, GREY_D)


def arrow(pts, label=(), at=None, dashed=False, color="#27272a"):
    d = "M" + " L".join(f"{a},{b}" for a, b in pts)
    dash = 'stroke-dasharray="9 6"' if dashed else ""
    out.append(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="2" {dash} stroke-linejoin="round" marker-end="url(#mk)"/>')
    if label:
        if at is None:
            (x1, y1), (x2, y2) = pts[0], pts[1]
            at = ((x1 + x2) / 2, (y1 + y2) / 2)
        lx, ly = at
        n = len(label)
        wmax = max(len(t) for t in label) * 8.4 + 14
        top = ly - n * 19 / 2 - 4
        out.append(f'<rect x="{lx - wmax / 2}" y="{top}" width="{wmax}" height="{n * 19 + 8}" fill="#fff"/>')
        for i, t in enumerate(label):
            out.append(f'<text x="{lx}" y="{top + 18 + i * 19}" font-size="14.5" font-weight="700" fill="#18181b" text-anchor="middle">{e(t)}</text>')


# ── títulos ─────────────────────────────────────────────────────────────────────────────────────────────────────
out.append('<text x="60" y="62" font-size="34" font-weight="800" fill="#18181b">Compras Perú · diagrama de contenedores</text>')
out.append('<text x="60" y="96" font-size="18" fill="#52525b">Se lee de izquierda a derecha: personas → web → APIs → tiendas. Abajo, los jobs y la base.</text>')

# ── límites ─────────────────────────────────────────────────────────────────────────────────────────────────────
out.append(f'<line x1="420" y1="130" x2="420" y2="{H - 30}" stroke="#3b82f6" stroke-width="6"/>')
out.append(f'<line x1="474" y1="130" x2="474" y2="{H - 30}" stroke="#71717a" stroke-width="2" stroke-dasharray="14 10"/>')
out.append(f'<line x1="2330" y1="130" x2="2330" y2="{H - 30}" stroke="#71717a" stroke-width="2" stroke-dasharray="14 10"/>')

# ── personas y sistemas externos ───────────────────────────────────────────────────────────────────────────────
person(210, 340, "Usuario", "busca y compara precios")
external(70, 860, "Telegram", "Software System", ["grupo: temas de descuento,", "de precio y «Resumen del día»"])
external(2400, 280, "36 tiendas", "Software System", ["VTEX, Falabella, Ripley,", "Shopify, Magento…"])

# ── web (Cloudflare, cuenta wdelgadoalama) ─────────────────────────────────────────────────────────────────────
group(520, 130, 380, 370, "Cloudflare · wdelgadoalama", "#fdf6e3", "#e0b43c")
box(550, 175, "compras-peru", "Worker: TypeScript", ["redirige *.workers.dev", "a la web"])
box(550, 345, "st-comprasperu-web", "Pages: React, Vite", ["inicio, buscar, detalle"])

# ── Render ─────────────────────────────────────────────────────────────────────────────────────────────────────
group(970, 240, 1290, 280, "Render", "#eef6fd", "#3b82f6")
box(1000, 345, "se-business-…-web", "Container: Node, TypeScript", ["API de la web: productos,", "detalle, tiendas, fotos"], codes="up")
badge_up(1160, 345, ["A1", "A2", "A7"])
box(1450, 345, "se-business-…-offers", "Container: Node, TypeScript", ["API Offers: elige", "Render o la Mac"], codes="up")
badge_up(1610, 345, ["A5"])
box(1900, 345, "se-external-…-stores", "Container: Python, FastAPI", ["rol render: /ofertas, /buscar,", "/foto, /resumen/imagen"])

group(1880, 570, 380, 180, "MacBook (apagada)", "#fafafa", "#a1a1aa", dashed=True)
box(1900, 610, "se-external-…-stores", "rol mac: Python, FastAPI", ["Ripley, Falabella, EFE…"], color="#9fb8cc", stroke="#7d97ab", dashed=True)

# ── jobs (Cloudflare Workers, cuenta parulitotv) ───────────────────────────────────────────────────────────────
group(520, 790, 1440, 470, "Cloudflare Workers (cron) · parulitotv", "#fff4e8", "#ea7a26")
box(550, 840, "jb-…-egress", "Worker cron: cada minuto", ["avisa ofertas nuevas", "y bajas de precio"], h=150, codes=["A1", "A3", "B1", "C1", "C2", "D1"])
box(550, 1065, "jb-…-summary", "Worker cron: cada hora", ["top de la hora en una", "imagen, sin repetir"], h=150, codes=["A1", "A3", "A6", "B1", "C3", "D1"])
box(1450, 840, "jb-…-ingress", "Worker cron: cada minuto", ["captura por tienda,", "filtro y página"], h=150, codes=["A1", "A2", "A4", "B1", "D1"])
box(1450, 1065, "jb-…-watch", "Worker cron: cada 30 min", ["vuelve a mirar productos", "sin precio de hoy"], h=150, codes=["A1", "A2", "B1", "D1"])

# ── base (Supabase) ────────────────────────────────────────────────────────────────────────────────────────────
group(520, 1300, 1740, 400, "Supabase · db-core-comprasperu (sch_core)", "#ecfbea", "#4caf50")
db(600, 1350, "A1", "t_products · t_offers", "PostgreSQL", "productos, ofertas, tiendas")
db(1010, 1350, "A2", "t_price_points", "PostgreSQL", "historial, solo si cambia")
db(1420, 1350, "A3", "t_notification_log", "PostgreSQL", "avisos + id de Telegram")
db(1830, 1350, "A4", "t_capture_targets", "PostgreSQL", "qué lee ingress")
db(600, 1530, "A5", "t_settings", "PostgreSQL", "dirección de la Mac")
db(1010, 1530, "A6", "t_job_state", "PostgreSQL", "cortes de cada job")
db(1420, 1530, "A7", "t_alerts", "PostgreSQL", "alertas de la web")
db(1830, 1530, "B1", "t_job_runs · t_crash_log", "PostgreSQL", "vueltas y fallas")

# ── leyenda ────────────────────────────────────────────────────────────────────────────────────────────────────
group(60, 1300, 330, 400, "Insignias", "#fff", "#a1a1aa", plain=False)
legend = [("A1", "tabla de Supabase (abajo)"), ("B1", "registro de fallas"), ("C1", "tema «X% a Y% Descuento»"),
          ("C2", "tema «S/ X a S/ Y Precio»"), ("C3", "tema «Resumen del día»"), ("D1", "Hyperdrive a Supabase")]
for i, (c, t) in enumerate(legend):
    y = 1360 + i * 52
    badges(110, y, [c])
    out.append(f'<text x="122" y="{y + 6}" font-size="16" fill="#3f3f46">{e(t)}</text>')
out.append('<text x="80" y="1680" font-size="14" fill="#71717a">línea punteada = opcional o apagado</text>')

# ── relaciones ─────────────────────────────────────────────────────────────────────────────────────────────────
arrow([(315, 237), (550, 237)], ["Entra por la", "dirección vieja", "[HTTPS]"], at=(370, 237))
arrow([(315, 407), (550, 407)], ["Ingresa a la web", "[HTTPS]"], at=(370, 407))
arrow([(710, 299), (710, 345)])
out.append('<text x="722" y="330" font-size="14.5" font-weight="700" fill="#18181b">Redirige [302]</text>')
arrow([(870, 407), (1000, 407)], ["Invoca a", "las APIs", "[HTTPS]"], at=(935, 407))
arrow([(1320, 407), (1450, 407)], ["Búsqueda", "en vivo", "[HTTPS]"], at=(1385, 407))
arrow([(1770, 407), (1900, 407)], ["Pide ofertas", "[HTTPS]"], at=(1835, 407))
arrow([(2220, 407), (2400, 407)], ["Lee listados y", "productos [HTTPS]"], at=(2310, 407))
arrow([(1770, 450), (1835, 450), (1835, 672), (1900, 672)], ["Cloudflare", "Tunnel [HTTPS]"], at=(1835, 560), dashed=True, color="#71717a")
arrow([(2220, 672), (2540, 672), (2540, 419)], ["Lee Ripley,", "Falabella… [HTTPS]"], at=(2540, 560), dashed=True, color="#71717a")
arrow([(1560, 840), (1560, 469)], ["Pide ofertas por tienda,", "filtro y página [HTTPS]"], at=(1560, 640))
arrow([(1450, 1140), (1410, 1140), (1410, 520), (1500, 520), (1500, 469)], ["Pide productos", "por id [HTTPS]"], at=(1410, 900))
arrow([(550, 915), (350, 915)], ["sendPhoto ·", "editMessage", "[Bot API]"], at=(455, 915))
arrow([(550, 1140), (455, 1140), (455, 960), (350, 960)], ["Imagen del top", "+ links [Bot API]"], at=(455, 1060))
arrow([(210, 465), (210, 845)], ["Lee avisos", "y resúmenes"], at=(210, 650))
arrow([(710, 840), (710, 765), (2290, 765), (2290, 450), (2220, 450)], ["Pide fotos que la tienda bloquea (/foto) [HTTPS]"], at=(1000, 765))
arrow([(710, 1215), (710, 1275), (2290, 1275), (2290, 770)], ["Pide la imagen del resumen (/resumen/imagen) [HTTPS]"], at=(1100, 1275))

marker = ('<marker id="mk" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">'
          '<path d="M0,0 L10,5 L0,10 z" fill="#27272a"/></marker>')
marker += "".join(f'<marker id="m{k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">'
                  f'<path d="M0,0 L10,5 L0,10 z" fill="{v}"/></marker>' for k, v in BADGE.items())
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" '
       f'font-family="-apple-system, Helvetica, Arial, sans-serif"><defs>{marker}</defs>'
       f'<rect width="{W}" height="{H}" fill="#fff"/>{"".join(out)}</svg>')
open(sys.argv[1] if len(sys.argv) > 1 else "arquitectura.svg", "w").write(svg)
