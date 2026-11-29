from app.features.summary_image.schemas import SummaryImageRequest
from app.features.summary_image.services.implements.summary_image_service_impl import SummaryImageServiceImpl
from app.features.summary_image.services.summary_image_service import SummaryImageService

service: SummaryImageService = SummaryImageServiceImpl()


async def render(req: SummaryImageRequest) -> bytes:
    return await service.render(req)
