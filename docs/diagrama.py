"""Diagrama de contenedores (C4) de Compras Perú, horizontal y en grilla: todas las cajas del mismo tamaño.

Uso: python3 docs/diagrama.py /tmp/a.svg  y luego captura con Chrome headless (ver CLAUDE.md).
Leyenda: A = tabla de Supabase, B = registro de fallas, C = tema de Telegram, D = conexión Hyperdrive.
Así no se cruzan líneas hacia la base.
"""
import html
import sys

# ── grilla ───────────────────────────────────────────────────────────────────────────────────────────────────────
BW, BH = 320, 160                       # todas las cajas y cilindros miden igual
COL = {0: 80, 1: 640, 2: 1160, 3: 1680, 4: 2200, 5: 2760}
ROW = {0: 150, 1: 410, 2: 700, 3: 980, 4: 1250, 5: 1540, 6: 1770}
W, H = 3160, 1990

BLUE, BLUE_D = "#4b9fd8", "#3a7fb5"
GREY, GREY_D = "#8b8497", "#6e6779"
PERSON, PERSON_D = "#2b5ea8", "#1f4a86"
CODE = {"A": "#c13bd4", "B": "#d6336c", "C": "#7d9c32", "D": "#7b4dff"}
LINE = "#1f1f23"
out: list[str] = []
e = html.escape


def cx(c): return COL[c] + BW / 2
def cy(r): return ROW[r] + BH / 2


def wrap_name(name: str, max_chars: int = 24) -> list[str]:
    """Nombre completo; si no entra, se parte en un guion («se-business-comprasperu» / «-offers»), como en la referencia."""
    if len(name) <= max_chars:
        return [name]
    cut = name.rfind("-", 0, max_chars)
    return [name[:cut], name[cut:]]


def code_dot(x, y, code, r=21):
    out.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{CODE[code[0]]}"/>')
    out.append(f'<text x="{x}" y="{y + 6.5}" font-size="18" font-weight="800" fill="#fff" text-anchor="middle">{code}</text>')


def code_rows(x, y, codes):
    """Una fila por tipo (A, B, C, D) a la derecha de la caja, cada una con su flecha de color."""
    rows = [r for r in ([c for c in codes if c[0] == k] for k in "ABCD") if r]
    y0 = y + BH / 2 - (len(rows) - 1) * 23
    for i, row in enumerate(rows):
        ry = y0 + i * 46
        k = row[0][0]
        out.append(f'<line x1="{x}" y1="{ry}" x2="{x + 46}" y2="{ry}" stroke="{CODE[k]}" stroke-width="2" marker-end="url(#m{k})"/>')
        for j, c in enumerate(row):
            code_dot(x + 74 + j * 45, ry, c)


def code_up(x, y, codes):
    k = codes[0][0]
    out.append(f'<line x1="{x}" y1="{y}" x2="{x}" y2="{y - 34}" stroke="{CODE[k]}" stroke-width="2" marker-end="url(#m{k})"/>')
    x0 = x - (len(codes) - 1) * 45 / 2
    for j, c in enumerate(codes):
        code_dot(x0 + j * 45, y - 58, c)


def texts(x, y, name, tech, desc, h=BH, light="#e3effa"):
    names = wrap_name(name)
    lines = [(n, 20, 700, "#fff") for n in names] + [(f"[{tech}]", 14, 400, light)] + [(d, 15, 400, light) for d in desc]
    gaps = [0] + [24 if i < len(names) else (24 if i == len(names) else 28) for i in range(1, len(lines))]
    total = sum(gaps)
    ty = y + (h - total) / 2 + 6
    for i, (t, size, weight, color) in enumerate(lines):
        ty += gaps[i]
        out.append(f'<text x="{x + BW / 2}" y="{ty}" font-size="{size}" font-weight="{weight}" fill="{color}" text-anchor="middle">{e(t)}</text>')


def box(c, r, name, tech, desc, codes=(), up=None, color=BLUE, stroke=BLUE_D, dashed=False):
    x, y = COL[c], ROW[r]
    dash = 'stroke-dasharray="9 6"' if dashed else ""
    out.append(f'<rect x="{x}" y="{y}" width="{BW}" height="{BH}" rx="7" fill="{color}" stroke="{stroke}" stroke-width="2" {dash}/>')
    texts(x, y, name, tech, desc)
    if codes:
        code_rows(x + BW, y, codes)
    if up:
        code_up(x + BW / 2, y, up)


def external(c, r, name, tech, desc):
    x, y = COL[c], ROW[r]
    out.append(f'<rect x="{x - 16}" y="{y - 16}" width="{BW + 32}" height="{BH + 32}" rx="4" fill="#f5e1fb" stroke="#d48ae6" stroke-width="2"/>')
    box(c, r, name, tech, desc, color=GREY, stroke=GREY_D)


def person(c, r, name, desc):
    x, y = COL[c], ROW[r]
    m = x + BW / 2
    out.append(f'<rect x="{x + 20}" y="{y + 20}" width="{BW - 40}" height="{BH - 10}" rx="44" fill="{PERSON}" stroke="{PERSON_D}" stroke-width="2"/>')
    out.append(f'<circle cx="{m}" cy="{y - 18}" r="52" fill="{PERSON}" stroke="{PERSON_D}" stroke-width="2"/>')
    out.append(f'<text x="{m}" y="{y + 80}" font-size="20" font-weight="700" fill="#fff" text-anchor="middle">{e(name)}</text>')
    out.append(f'<text x="{m}" y="{y + 104}" font-size="14" fill="#d6e3f5" text-anchor="middle">[Person]</text>')
    out.append(f'<text x="{m}" y="{y + 132}" font-size="15" fill="#d6e3f5" text-anchor="middle">{e(desc)}</text>')


def table(c, r, code, name, desc):
    x, y = COL[c], ROW[r]
    ry = 16
    out.append(f'<path d="M{x},{y + ry} a{BW / 2},{ry} 0 0,0 {BW},0 a{BW / 2},{ry} 0 0,0 {-BW},0 v{BH - 2 * ry} '
               f'a{BW / 2},{ry} 0 0,0 {BW},0 v{-(BH - 2 * ry)}" fill="{BLUE}" stroke="{BLUE_D}" stroke-width="2"/>')
    texts(x, y + 16, name, "Supabase: PostgreSQL", [desc], h=BH - 16)
    k = code[0]
    out.append(f'<line x1="{x - 56}" y1="{y + BH / 2}" x2="{x - 6}" y2="{y + BH / 2}" stroke="{CODE[k]}" stroke-width="2" marker-end="url(#m{k})"/>')
    code_dot(x - 78, y + BH / 2, code)


def arrow(pts, label=(), at=None, dashed=False, color=LINE):
    d = "M" + " L".join(f"{a},{b}" for a, b in pts)
    dash = 'stroke-dasharray="9 6"' if dashed else ""
    out.append(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="1.8" {dash} stroke-linejoin="round" marker-end="url(#mk)"/>')
    if label:
        if at is None:
            (x1, y1), (x2, y2) = pts[0], pts[1]
            at = ((x1 + x2) / 2, (y1 + y2) / 2)
        lx, ly = at
        wmax = max(len(t) for t in label) * 8.3 + 16
        top = ly - len(label) * 18 / 2 - 4
        out.append(f'<rect x="{lx - wmax / 2}" y="{top}" width="{wmax}" height="{len(label) * 18 + 8}" fill="#fff"/>')
        for i, t in enumerate(label):
            out.append(f'<text x="{lx}" y="{top + 17 + i * 18}" font-size="14" font-weight="700" fill="#111" text-anchor="middle">{e(t)}</text>')


# ── límites: azul = borde de nuestro sistema, punteadas = zonas ─────────────────────────────────────────────────
out.append('<text x="60" y="58" font-size="30" font-weight="800" fill="#111">Compras Perú · Diagrama de contenedores</text>')
out.append(f'<line x1="500" y1="90" x2="500" y2="{H - 20}" stroke="#3b82f6" stroke-width="6"/>')
out.append(f'<line x1="560" y1="90" x2="560" y2="{H - 20}" stroke="#71717a" stroke-width="2" stroke-dasharray="14 10"/>')
out.append(f'<line x1="2660" y1="90" x2="2660" y2="{H - 20}" stroke="#71717a" stroke-width="2" stroke-dasharray="14 10"/>')

# ── personas y sistemas externos ─────────────────────────────────────────────────────────────────────────────
person(0, 1, "Usuario", "Busca y compara precios")
external(0, 3, "Telegram", "Software System", ["Grupo de ofertas"])
external(5, 1, "Tiendas (36)", "Software System", ["VTEX, Falabella, Ripley…"])

# ── contenedores ─────────────────────────────────────────────────────────────────────────────────────────────
box(1, 0, "compras-peru", "Cloudflare Worker: TypeScript", ["Redirige el workers.dev"])
box(1, 1, "st-comprasperu-web", "Cloudflare Pages: React, Vite", ["Inicio, buscar, detalle"])
box(2, 1, "se-business-comprasperu-web", "Render: Node, TypeScript", ["API de la web"], up=["A1", "A2", "A7"])
box(3, 1, "se-business-comprasperu-offers", "Render: Node, TypeScript", ["Elige Render o la Mac"], up=["A5"])
box(4, 1, "se-external-comprasperu-stores", "Render: Python, FastAPI", ["Habla con cada tienda"])
box(4, 2, "se-external-comprasperu-stores", "MacBook: Python, FastAPI", ["Rol mac (apagada)"],
    color="#9cb6ca", stroke="#7d97ab", dashed=True)
box(1, 3, "jb-comprasperu-egress", "Cloudflare Worker: cada minuto", ["Avisa ofertas y bajas"], codes=["A1", "A3", "B1", "C1", "C2", "D1"])
box(1, 4, "jb-comprasperu-summary", "Cloudflare Worker: cada hora", ["Top de la hora, sin repetir"], codes=["A1", "A3", "A6", "B1", "C3", "D1"])
box(3, 3, "jb-comprasperu-ingress", "Cloudflare Worker: cada minuto", ["Captura por tienda y filtro"], codes=["A1", "A2", "A4", "B1", "D1"])
box(3, 4, "jb-comprasperu-watch", "Cloudflare Worker: cada 30 min", ["Productos sin precio de hoy"], codes=["A1", "A2", "B1", "D1"])

# ── base ─────────────────────────────────────────────────────────────────────────────────────────────────────
table(1, 5, "A1", "t_products · t_offers", "Productos y ofertas")
table(2, 5, "A2", "t_price_points", "Historial, solo si cambia")
table(3, 5, "A3", "t_notification_log", "Avisos + id de Telegram")
table(4, 5, "A4", "t_capture_targets", "Qué lee ingress")
table(1, 6, "A5", "t_settings", "Dirección de la Mac")
table(2, 6, "A6", "t_job_state", "Cortes de cada job")
table(3, 6, "A7", "t_alerts", "Alertas de la web")
table(4, 6, "B1", "t_job_runs · t_crash_log", "Vueltas y fallas")

# ── leyenda ──────────────────────────────────────────────────────────────────────────────────────────────────
out.append(f'<rect x="60" y="1520" width="400" height="420" rx="4" fill="#fff" stroke="#a1a1aa" stroke-width="1.5"/>')
out.append('<text x="84" y="1558" font-size="18" font-weight="700" fill="#27272a">Leyenda</text>')
for i, (c, t) in enumerate([("A1", "Tabla de Supabase"), ("B1", "Registro de fallas"), ("C1", "Tema «X% a Y% Descuento»"),
                            ("C2", "Tema «S/ X a S/ Y Precio»"), ("C3", "Tema «Resumen del día»"), ("D1", "Conexión Hyperdrive")]):
    y = 1604 + i * 48
    code_dot(110, y, c)
    out.append(f'<text x="146" y="{y + 6}" font-size="16" fill="#3f3f46">{e(t)}</text>')
out.append('<line x1="84" y1="1910" x2="134" y2="1910" stroke="#71717a" stroke-width="2" stroke-dasharray="9 6"/>')
out.append('<text x="146" y="1915" font-size="15" fill="#3f3f46">Apagado u opcional</text>')

# ── relaciones ───────────────────────────────────────────────────────────────────────────────────────────────
L, R = lambda c: COL[c], lambda c: COL[c] + BW
arrow([(cx(0), ROW[1] - 70), (cx(0), cy(0)), (L(1), cy(0))], ["Entra por la dirección vieja", "[HTTPS]"], at=(380, cy(0)))
arrow([(R(0) - 20, cy(1) + 20), (L(1), cy(1) + 20)], ["Ingresa a la web", "[HTTPS]"], at=(530, cy(1) + 20))
arrow([(cx(1), ROW[0] + BH), (cx(1), ROW[1])], ["Redirige", "[HTTP 302]"], at=(cx(1), ROW[0] + BH + 50))
arrow([(R(1), cy(1)), (L(2), cy(1))], ["Invoca a las APIs", "[HTTPS]"])
arrow([(R(2), cy(1)), (L(3), cy(1))], ["Búsqueda en vivo", "[HTTPS]"])
arrow([(R(3), cy(1)), (L(4), cy(1))], ["Pide ofertas", "[HTTPS]"])
arrow([(R(4), cy(1)), (L(5) - 16, cy(1))], ["Lee listados y productos", "[HTTPS]"])
arrow([(R(3) - 40, ROW[1] + BH), (R(3) - 40, cy(2)), (L(4), cy(2))], ["Invoca por Cloudflare Tunnel", "[HTTPS]"],
      at=(R(3) - 40, ROW[1] + BH + 60), dashed=True, color="#71717a")
arrow([(R(4), cy(2)), (cx(5), cy(2)), (cx(5), ROW[1] + BH + 16)], ["Lee Ripley, Falabella…", "[HTTPS]"], at=(cx(5), cy(2)), dashed=True, color="#71717a")
arrow([(cx(3), ROW[3]), (cx(3), ROW[1] + BH)], ["Pide ofertas por tienda,", "filtro y página [HTTPS]"], at=(cx(3), ROW[2] + 60))
arrow([(L(3), cy(4)), (L(3) - 50, cy(4)), (L(3) - 50, ROW[1] + BH + 40), (L(3) + 60, ROW[1] + BH + 40), (L(3) + 60, ROW[1] + BH)],
      ["Pide productos por id", "[HTTPS]"], at=(L(3) - 50, ROW[4] - 55))
arrow([(cx(0), ROW[1] + BH), (cx(0), ROW[3] - 16)], ["Lee avisos y resúmenes", "[Telegram]"], at=(cx(0), ROW[2] + 60))
arrow([(L(1), cy(3)), (R(0) + 16, cy(3))], ["sendPhoto · editMessage", "[Bot API]"], at=(530, cy(3)))
arrow([(L(1), cy(4)), (530, cy(4)), (530, cy(3) + 50), (R(0) + 16, cy(3) + 50)], ["Imagen del top + links", "[Bot API]"], at=(530, cy(4)))
lane1, lane2 = ROW[3] - 60, ROW[5] - 70
arrow([(cx(1), ROW[3]), (cx(1), lane1), (R(4) + 70, lane1), (R(4) + 70, cy(1) + 30), (R(4), cy(1) + 30)],
      ["Pide fotos que la tienda bloquea (/foto)", "[HTTPS]"], at=(cx(2), lane1))
arrow([(cx(1), ROW[4] + BH), (cx(1), lane2), (R(4) + 70, lane2), (R(4) + 70, lane1)],
      ["Pide la imagen del resumen (/resumen/imagen)", "[HTTPS]"], at=(cx(2), lane2))

marker = ('<marker id="mk" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse">'
          f'<path d="M0,1 L10,5 L0,9 z" fill="{LINE}"/></marker>')
marker += "".join(f'<marker id="m{k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto">'
                  f'<path d="M0,1 L10,5 L0,9 z" fill="{v}"/></marker>' for k, v in CODE.items())
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" '
       f'font-family="Helvetica Neue, Helvetica, Arial, sans-serif"><defs>{marker}</defs>'
       f'<rect width="{W}" height="{H}" fill="#fff"/>{"".join(out)}</svg>')
open(sys.argv[1] if len(sys.argv) > 1 else "arquitectura.svg", "w").write(svg)
