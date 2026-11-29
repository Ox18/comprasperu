import asyncio
import re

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
    if isinstance(value, (int, float)):
        f = float(value)
        return f if f == f and f not in (float("inf"), float("-inf")) else None
    text = str(value).strip().replace("\xa0", " ")
    # Rango por variantes («4,899 4,949» o «S/ 4,899 - S/ 4,949»): se toma el primero, que es el más bajo.
    numbers = re.findall(r"\d[\d.,]*", text)
    if len(numbers) > 1:
        text = numbers[0]
    try:
        f = float(text.replace("S/", "").replace(",", "").strip())
    except ValueError:
        return None
    return f if f == f and f not in (float("inf"), float("-inf")) else None


class StoreHttpError(Exception):
    def __init__(self, status: int, detail: str = ""):
        super().__init__(f"HTTP {status} {detail}".strip())
        self.status = status


async def curl_get(url: str, timeout: int = 40) -> str:
    """HTML con el curl del sistema. Falabella y Tottus responden 403 a httpx (huella TLS) pero no a curl."""
    proc = await asyncio.create_subprocess_exec(
        "curl", "-sSL", "--compressed", "-m", str(timeout), "-A", USER_AGENT, "-H", "Accept-Language: es-PE",
        "-w", "\n%{http_code}", url, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE)
    out, err = await proc.communicate()
    body, _, code = out.decode("utf-8", "ignore").rpartition("\n")
    if proc.returncode or code != "200":
        raise StoreHttpError(int(code) if code.isdigit() else 0, err.decode()[:100])
    return body
