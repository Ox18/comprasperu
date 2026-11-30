from fastapi import APIRouter

from app.features.categories.route import router as categories_router
from app.features.offers.route import router as offers_router
from app.features.photo.route import router as photo_router
from app.features.product.route import router as product_router
from app.features.search.route import router as search_router
from app.features.summary_image.route import router as summary_image_router

router = APIRouter()
router.include_router(offers_router)
router.include_router(product_router)
router.include_router(categories_router)
router.include_router(summary_image_router)
router.include_router(photo_router)
router.include_router(search_router)
