"""Diagrama horizontal: los datos van de izquierda (tiendas) a derecha (usuarios)."""
import html
W, H = 2900, 1130
C = {  # fondo, borde, texto
 "render": ("#f3efff", "#7c3aed", "#2e1065"), "job": ("#fff3e6", "#ea580c", "#431407"),
 "db": ("#e8f0ff", "#2563eb", "#172554"), "web": ("#f0fbd9", "#65a30d", "#1a2e05"),
 "ext": ("#f4f4f5", "#52525b", "#18181b"), "mac": ("#fafafa", "#a1a1aa", "#52525b")}
out = []
def group(x, y, w, h, title, kind, dashed=False):
    bg, bd, tx = C[kind]
    out.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="22" fill="{bg}" fill-opacity=".55" stroke="{bd}" stroke-width="2" {"stroke-dasharray=\"10 8\"" if dashed else ""}/>')
    out.append(f'<text x="{x+20}" y="{y+34}" font-size="19" font-weight="700" fill="{bd}">{html.escape(title)}</text>')
def box(x, y, w, h, title, lines, kind, shape="rect"):
    bg, bd, tx = C[kind]
    if shape == "db":
        out.append(f'<path d="M{x},{y+14} a{w/2},14 0 0,0 {w},0 a{w/2},14 0 0,0 {-w},0 v{h-28} a{w/2},14 0 0,0 {w},0 v{-(h-28)}" fill="#fff" stroke="{bd}" stroke-width="2.5"/>')
        ty = y + 46
    else:
        out.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="14" fill="#fff" stroke="{bd}" stroke-width="2.5"/>')
        ty = y + 34 if lines else y + h / 2 + 8
    out.append(f'<text x="{x+w/2}" y="{ty}" font-size="21" font-weight="700" fill="{tx}" text-anchor="middle">{html.escape(title)}</text>')
    for i, l in enumerate(lines):
        out.append(f'<text x="{x+w/2}" y="{ty+28+i*25}" font-size="17.5" fill="#3f3f46" text-anchor="middle">{html.escape(l)}</text>')
def arrow(pts, label=None, lx=None, ly=None, color="#52525b", dashed=False):
    d = "M" + " L".join(f"{a},{b}" for a, b in pts)
    out.append(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="2.6" {"stroke-dasharray=\"9 7\"" if dashed else ""} stroke-linejoin="round" marker-end="url(#a{color[1:]})"/>')
    if label:
        if lx is None:
            (x1, y1), (x2, y2) = pts[-2], pts[-1]; lx, ly = (x1 + x2) / 2, (y1 + y2) / 2 - 12
        tw = len(label) * 9.2 + 18
        out.append(f'<rect x="{lx-tw/2}" y="{ly-17}" width="{tw}" height="26" rx="13" fill="#fff" stroke="#e4e4e7"/>')
        out.append(f'<text x="{lx}" y="{ly+2}" font-size="16" fill="{color}" text-anchor="middle" font-weight="600">{html.escape(label)}</text>')

# título y leyenda
out.append('<text x="40" y="58" font-size="34" font-weight="800" fill="#18181b">Compras Perú · cómo viajan los datos</text>')
out.append('<text x="40" y="92" font-size="19" fill="#52525b">De izquierda a derecha: las tiendas → se capturan → se guardan → se muestran en la web y se avisan por Telegram.</text>')
lx = 1700
for k, t in [("render", "Render"), ("job", "Cloudflare · jobs (parulitotv)"), ("db", "Supabase"), ("web", "Cloudflare · web (wdelgadoalama)")]:
    out.append(f'<rect x="{lx}" y="44" width="22" height="22" rx="5" fill="{C[k][0]}" stroke="{C[k][1]}" stroke-width="2"/><text x="{lx+30}" y="62" font-size="18" fill="#3f3f46">{t}</text>')
    lx += len(t) * 10 + 70

# 1 · tiendas
box(40, 440, 230, 120, "36 tiendas", ["VTEX, Falabella, Ripley,", "Shopify, Magento…"], "ext")
# 2 · API de tiendas
group(330, 200, 370, 620, "① API de tiendas", "render")
box(360, 260, 310, 175, "se-external-…-stores", ["rol render (Render)", "/ofertas · /producto", "/buscar · /categorias", "/foto · /resumen/imagen"], "render")
box(360, 600, 310, 150, "…-stores · rol mac", ["MacBook (apagada)", "Ripley, Falabella, EFE,", "La Curacao, Marathon"], "mac")
arrow([(270, 480), (315, 480), (315, 350), (360, 350)])
arrow([(270, 520), (315, 520), (315, 675), (360, 675)], color="#a1a1aa", dashed=True)
# 3 · API Offers
group(760, 200, 330, 620, "② Adaptador", "render")
box(785, 420, 280, 160, "API Offers", ["se-business-…-offers", "elige Render o Mac", "/ofertas · /producto", "/buscar"], "render")
arrow([(670, 350), (725, 350), (725, 470), (785, 470)])
arrow([(670, 675), (725, 675), (725, 535), (785, 535)], "túnel", 725, 610, color="#a1a1aa", dashed=True)
# 4 · jobs
group(1150, 200, 380, 900, "③ Jobs (cron)", "job")
box(1180, 250, 320, 110, "jb-…-ingress", ["cada minuto", "tienda + filtro + página"], "job")
box(1180, 390, 320, 110, "jb-…-watch", ["cada 30 min", "productos sin precio de hoy"], "job")
box(1180, 700, 320, 110, "jb-…-egress", ["cada minuto", "ofertas nuevas y bajas"], "job")
box(1180, 850, 320, 110, "jb-…-summary", ["cada hora", "top sin repetir"], "job")
arrow([(1065, 470), (1120, 470), (1120, 305), (1180, 305)], "capturas", 1120, 390)
arrow([(1120, 445), (1180, 445)])
# 5 · base
group(1590, 200, 400, 620, "④ Supabase · db-core (sch_core)", "db")
box(1625, 250, 330, 100, "t_products · t_offers", ["capture_offers"], "db", "db")
box(1625, 375, 330, 100, "t_price_points", ["historial, solo si cambia"], "db", "db")
box(1625, 500, 330, 100, "t_notification_log", ["avisos + id de Telegram"], "db", "db")
box(1625, 625, 330, 170, "control", ["t_capture_targets · t_settings", "t_job_state · t_job_runs", "t_crash_log", "pg_cron 30 min: precios al día"], "db")
arrow([(1500, 305), (1625, 305)], "guarda", 1562, 293)
arrow([(1500, 445), (1560, 445), (1560, 320), (1625, 320)])
arrow([(1500, 740), (1565, 740), (1565, 550), (1625, 550)], "registra", 1565, 640)
arrow([(1500, 760), (1565, 760), (1565, 1020), (1340, 1020), (1340, 960)], None, color="#ea580c")  # placeholder removed below
out.pop()
# 6 · API web
group(2050, 200, 330, 620, "⑤ API de la web", "render")
box(2075, 330, 280, 200, "se-business-…-web", ["Render", "/api/products", "/api/products/:id", "/api/stores · /categories", "/api/img · /api/alerts"], "render")
arrow([(1955, 300), (2010, 300), (2010, 400), (2075, 400)], "lee", 2010, 350)
arrow([(2215, 330), (2215, 160), (925, 160), (925, 420)], "búsqueda en vivo", 1570, 160, color="#7c3aed", dashed=True)
# 7 · web y usuarios
group(2440, 200, 420, 400, "⑥ Web", "web")
box(2465, 250, 370, 130, "st-comprasperu-web", ["Pages · compras-peru.pages.dev", "inicio · buscar · detalle"], "web")
box(2465, 430, 370, 130, "redirect (Worker)", ["…wdelgadoalama.workers.dev", "→ compras-peru.pages.dev"], "web")
arrow([(2355, 400), (2400, 400), (2400, 315), (2465, 315)])
arrow([(2650, 430), (2650, 380)])
box(2520, 680, 260, 90, "👤 Usuarios", [], "ext")
arrow([(2650, 680), (2650, 560)])
# Telegram
box(2075, 900, 360, 150, "Telegram", ["temas 🔥 % y 💰 precio", "«Resumen del día»"], "ext")
arrow([(1500, 780), (1570, 780), (1570, 940), (2075, 940)], "aviso con foto", 1800, 928, color="#ea580c")
arrow([(1500, 905), (1540, 905), (1540, 1000), (2075, 1000)], "imagen del top + links", 1800, 988, color="#ea580c")
arrow([(2520, 740), (2470, 740), (2470, 975), (2435, 975)], "lee", 2470, 860)
arrow([(1180, 905), (690, 905), (690, 400), (670, 400)], "pide la imagen del resumen", 935, 893, color="#ea580c", dashed=True)

markers = "".join(f'<marker id="a{c[1:]}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="{c}"/></marker>' for c in ["#52525b", "#a1a1aa", "#7c3aed", "#ea580c"])
svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="-apple-system, Helvetica, Arial, sans-serif"><defs>{markers}</defs><rect width="{W}" height="{H}" fill="#fff"/>{"".join(out)}</svg>'
import sys; open(sys.argv[1], "w").write(svg)
