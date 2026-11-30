from app.features.photo.services.implements.photo_service_impl import PhotoServiceImpl
from app.features.photo.services.photo_service import PhotoService

service: PhotoService = PhotoServiceImpl()


async def jpeg(url: str) -> bytes | None:
    return await service.jpeg(url)
