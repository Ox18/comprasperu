import httpx

USER_AGENT = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
              "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")


def client_for(base_url: str, timeout: float = 20.0) -> httpx.AsyncClient:
    return httpx.AsyncClient(base_url=base_url, timeout=timeout, follow_redirects=True, headers={
        "User-Agent": USER_AGENT,
        "Accept": "application/json, text/html;q=0.9, */*;q=0.8",
        "Accept-Language": "es-PE,es;q=0.9,en;q=0.8",
    })


def to_float(value) -> float | None:
    if value is None or value == "":
        return None
    try:
        f = float(str(value).replace("S/", "").replace(",", "").strip())
    except ValueError:
        return None
    return f if f == f and f not in (float("inf"), float("-inf")) else None
