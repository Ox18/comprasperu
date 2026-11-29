"""se-external-comprasperu-stores — API de tiendas. No guarda nada: lee la tienda y devuelve productos.

Plataformas migradas: VTEX (Plaza Vea, Wong, Metro, Promart, Oechsle, Footloose, Renzo Costa, Under Armour,
Reebok, Levi's, Calvin Klein) Falabella / Tottus (por categoría o búsqueda) Ripley (página 1 de cada categoría), Shopify (Vans, Columbia, Hush Puppies, Viale,
Dunkelvolk, Oakley) y HTML (Platanitos, Nike, Coliseum, New Balance, Converse).

Un código, dos roles:
    CAPTURE_ROLE=render CAPTURE_STORES=tottus,metro,plazavea uvicorn app.main:app --port 8031
    CAPTURE_ROLE=mac CAPTURE_STORES=ripley,falabella,efe,curacao,marathon CAPTURE_KEY=... uvicorn app.main:app --port 8032
"""
from fastapi import FastAPI

from app.routes import router
from app.shared.config import ALLOWED_STORES, ROLE

app = FastAPI(title=f"se-external-comprasperu-stores ({ROLE})", version="0.1.0")
app.include_router(router)


@app.get("/health")
def health():
    return {"ok": True, "role": ROLE, "stores": sorted(ALLOWED_STORES)}
