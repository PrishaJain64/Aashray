"""Route registry.

``pages_router`` serves the HTML pages; ``api_router`` bundles every JSON
endpoint. Both are included by ``app.main``.
"""

from fastapi import APIRouter

from app.routes import (
    analysis,
    auth,
    cost,
    geometry,
    health,
    pages,
    pricing,
    repair,
    upload,
    history,
    translate
)

pages_router = pages.router

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(upload.router)
api_router.include_router(analysis.router)
api_router.include_router(repair.router)
api_router.include_router(pricing.router)
api_router.include_router(cost.router)
api_router.include_router(geometry.router)
api_router.include_router(history.router)
api_router.include_router(translate.router)


__all__ = ["api_router", "pages_router"]