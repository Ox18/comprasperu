import hmac

from fastapi import Header, HTTPException

from app.shared.config import API_KEY


def require_key(x_capture_key: str | None = Header(default=None)) -> None:
    """En la Mac (expuesta por el túnel) se exige la clave; en local sin CAPTURE_KEY no."""
    if API_KEY and not hmac.compare_digest(x_capture_key or "", API_KEY):
        raise HTTPException(status_code=401, detail="clave inválida")
