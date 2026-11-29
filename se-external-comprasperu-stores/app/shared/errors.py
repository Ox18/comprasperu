from fastapi import HTTPException


class StoreNotAllowed(HTTPException):
    def __init__(self, store: str, role: str):
        super().__init__(status_code=400, detail=f"{store} no se lee desde {role}")


class StoreNotSupported(HTTPException):
    def __init__(self, store: str):
        super().__init__(status_code=501, detail=f"{store}: aún no tiene proveedor en esta API")


class StoreFailed(HTTPException):
    """La tienda falló o bloqueó: el job lo anota y sigue con la siguiente.
    Un 400 propio (falta un dato) se devuelve como 400; lo demás como 502 con el detalle."""
    def __init__(self, store: str, exc: Exception):
        status = 400 if getattr(exc, "status", None) == 400 else 502
        super().__init__(status_code=status, detail=f"{store}: {type(exc).__name__}: {str(exc)[:300]}")
