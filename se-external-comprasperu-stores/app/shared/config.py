import os

ROLE = os.environ.get("CAPTURE_ROLE", "render")  # render | mac
ALLOWED_STORES = {s.strip() for s in os.environ.get("CAPTURE_STORES", "").split(",") if s.strip()}
API_KEY = os.environ.get("CAPTURE_KEY", "")
# Fotos que Telegram no puede bajar directo (la tienda le cierra la puerta): /foto las baja y entrega en JPEG.
# Solo estos dominios, para que /foto no sirva de proxy abierto.
PHOTO_HOSTS = {h.strip() for h in os.environ.get(
    "PHOTO_HOSTS", "media.sodimac.com.pe,media.tottus.com.pe,www.thenorthface.com.pe,www.guess.com.pe").split(",") if h.strip()}
