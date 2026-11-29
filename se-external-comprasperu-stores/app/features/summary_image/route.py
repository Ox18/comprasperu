from fastapi import APIRouter, Depends, Response

from app.features.summary_image import controller
from app.features.summary_image.schemas import SummaryImageRequest
from app.middlewares.auth import require_key

router = APIRouter(dependencies=[Depends(require_key)])


@router.post("/resumen/imagen", response_class=Response)
async def resumen_imagen(req: SummaryImageRequest) -> Response:
    """POST /resumen/imagen — jb-comprasperu-summary: el top en una sola imagen PNG."""
    return Response(content=await controller.render(req), media_type="image/png")
