import os

ROLE = os.environ.get("CAPTURE_ROLE", "render")  # render | mac
ALLOWED_STORES = {s.strip() for s in os.environ.get("CAPTURE_STORES", "").split(",") if s.strip()}
API_KEY = os.environ.get("CAPTURE_KEY", "")
