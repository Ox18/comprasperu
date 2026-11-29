from fastapi import APIRouter

from app.features.offers.route import router as offers_router
from app.features.product.route import router as product_router

router = APIRouter()
router.include_router(offers_router)
router.include_router(product_router)
